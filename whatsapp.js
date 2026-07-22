const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} = require("@whiskeysockets/baileys");
const qrcode = require("qrcode-terminal");
const fs = require("fs");
const path = require("path");
const db = require("./database");
const config = require("./config");

const sockets = {};
const qrCodes = {};

async function iniciarInstancia(instanciaId, nome) {
  const sessionDir = path.join(__dirname, "sessions", instanciaId);
  if (!fs.existsSync(sessionDir)) {
    fs.mkdirSync(sessionDir, { recursive: true });
  }

  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: true,
    browser: ["Roma Chatbot", "Chrome", "1.0.0"],
  });

  sockets[instanciaId] = sock;

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      qrCodes[instanciaId] = qr;
      qrcode.generate(qr, { small: true });
      console.log(`[${nome}] QR Code gerado. Acesse o dashboard para escanear.`);
    }

    if (connection === "close") {
      const shouldReconnect =
        lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) {
        console.log(`[${nome}] Reconectando...`);
        iniciarInstancia(instanciaId, nome);
      } else {
        console.log(`[${nome}] Desconectado permanentemente.`);
        db.run("UPDATE instancias SET status = ? WHERE id = ?", ["desconectado", instanciaId]);
      }
    }

    if (connection === "open") {
      console.log(`[${nome}] Conectado!`);
      delete qrCodes[instanciaId];
      const numero = sock.user?.id?.split(":")[0] || "";
      db.run("UPDATE instancias SET status = ?, numero = ? WHERE id = ?", ["conectado", numero, instanciaId]);
    }
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      if (msg.key.fromMe) continue;

      const jid = msg.key.remoteJid;
      const texto = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
      if (!texto) continue;

      console.log(`[${nome}] Mensagem de ${jid}: ${texto}`);

      db.run("INSERT INTO mensagens (instancia_id, jid, texto, direcao) VALUES (?, ?, ?, ?)", [instanciaId, jid, texto, "recebida"]);
      db.run("INSERT OR IGNORE INTO contatos (instancia_id, jid, nome) VALUES (?, ?, ?)", [instanciaId, jid, msg.pushName || ""]);

      await processarMensagem(instanciaId, jid, texto, sock);
    }
  });
}

async function processarMensagem(instanciaId, jid, texto, sock) {
  const fluxo = await new Promise((resolve) => {
    db.get("SELECT * FROM fluxos WHERE instancia_id = ? AND jid = ?", [instanciaId, jid], (err, row) => resolve(row));
  });

  const estado = fluxo?.estado || "menu";
  let resposta = "";
  let novoEstado = "menu";

  if (estado === "menu") {
    const opcao = texto.trim();
    if (config.MENU_RESPONSES[opcao]) {
      resposta = config.MENU_RESPONSES[opcao];
      if (opcao === "2") novoEstado = "aguardando_documento";
    } else if (texto.toLowerCase().includes("menu") || texto.toLowerCase().includes("ola")) {
      resposta = config.WELCOME_MESSAGE;
    } else {
      resposta = config.WELCOME_MESSAGE;
    }
  } else if (estado === "aguardando_documento") {
    const doc = texto.replace(/\D/g, "");
    if (doc.length === 11 || doc.length === 14) {
      resposta = `✅ Documento recebido: ${doc.length === 11 ? "CPF" : "CNPJ"} válido.\n\nSeu pedido será processado. Um consultor entrará em contato.\n\nDigite "menu" para voltar ao início.`;
      novoEstado = "menu";
    } else {
      resposta = "❌ Documento inválido. Digite seu CPF (11 dígitos) ou CNPJ (14 dígitos):";
      novoEstado = "aguardando_documento";
    }
  }

  if (fluxo) {
    db.run("UPDATE fluxos SET estado = ? WHERE id = ?", [novoEstado, fluxo.id]);
  } else {
    db.run("INSERT INTO fluxos (instancia_id, jid, estado, dados) VALUES (?, ?, ?, ?)", [instanciaId, jid, novoEstado, "{}"]);
  }

  if (resposta) {
    await sock.sendMessage(jid, { text: resposta });
    db.run("INSERT INTO mensagens (instancia_id, jid, texto, direcao) VALUES (?, ?, ?, ?)", [instanciaId, jid, resposta, "enviada"]);
  }
}

async function criarInstancia(nome) {
  const instanciaId = `inst_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  db.run("INSERT INTO instancias (id, nome, status) VALUES (?, ?, ?)", [instanciaId, nome, "aguardando_qr"]);
  await iniciarInstancia(instanciaId, nome);
  return instanciaId;
}

function pararInstancia(instanciaId) {
  if (sockets[instanciaId]) {
    sockets[instanciaId].end();
    delete sockets[instanciaId];
  }
  db.run("UPDATE instancias SET status = ? WHERE id = ?", ["desconectado", instanciaId]);
}

async function enviarMensagem(instanciaId, jid, texto) {
  if (!sockets[instanciaId]) throw new Error("Instância não conectada");
  await sockets[instanciaId].sendMessage(jid, { text: texto });
  db.run("INSERT INTO mensagens (instancia_id, jid, texto, direcao) VALUES (?, ?, ?, ?)", [instanciaId, jid, texto, "enviada"]);
}

async function restaurarInstancias() {
  db.all("SELECT * FROM instancias WHERE status = 'conectado'", async (err, rows) => {
    if (err || !rows) return;
    for (const row of rows) {
      console.log(`Restaurando instância: ${row.nome}`);
      await iniciarInstancia(row.id, row.nome);
    }
  });
}

module.exports = { sockets, qrCodes, iniciarInstancia, criarInstancia, pararInstancia, enviarMensagem, restaurarInstancias };
