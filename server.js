const express = require("express");
const db = require("./database");
const whatsapp = require("./whatsapp");
const config = require("./config");
const path = require("path");
const QRCode = require("qrcode");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Listar instâncias
app.get("/api/instancias", (req, res) => {
  db.all("SELECT * FROM instancias ORDER BY criado_em DESC", (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ instancias: rows });
  });
});

// Criar nova instância
app.post("/api/instancias", async (req, res) => {
  const { nome } = req.body;
  if (!nome) return res.status(400).json({ error: "Nome é obrigatório" });
  try {
    const id = await whatsapp.criarInstancia(nome);
    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Parar instância
app.delete("/api/instancias/:id", (req, res) => {
  whatsapp.pararInstancia(req.params.id);
  res.json({ success: true });
});

// Obter QR Code
app.get("/api/instancias/:id/qr", async (req, res) => {
  const qr = whatsapp.qrCodes[req.params.id];
  if (!qr) return res.json({ qr: null });
  try {
    const url = await QRCode.toDataURL(qr);
    res.json({ qr: url });
  } catch {
    res.json({ qr: null });
  }
});

// Listar contatos
app.get("/api/instancias/:id/contatos", (req, res) => {
  db.all(
    "SELECT * FROM contatos WHERE instancia_id = ? ORDER BY nome",
    [req.params.id],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ contatos: rows });
    }
  );
});

// Listar mensagens
app.get("/api/instancias/:id/mensagens/:jid", (req, res) => {
  db.all(
    "SELECT * FROM mensagens WHERE instancia_id = ? AND jid = ? ORDER BY timestamp DESC LIMIT 100",
    [req.params.id, req.params.jid],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ mensagens: rows.reverse() });
    }
  );
});

// Enviar mensagem manual
app.post("/api/instancias/:id/enviar", async (req, res) => {
  const { jid, texto } = req.body;
  try {
    await whatsapp.enviarMensagem(req.params.id, jid, texto);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dashboard
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Iniciar
app.listen(config.PORT_API,"0.0.0.0", () => {
  console.log(`\n🚀 Servidor rodando em http://localhost:${config.PORT_API}`);
  console.log(`📊 Dashboard: http://localhost:${config.PORT_API}\n`);
  whatsapp.restaurarInstancias();
});
