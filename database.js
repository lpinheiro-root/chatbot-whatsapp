const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

// Garantir que a pasta data existe
const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(__dirname, "data", "chatbot.db");
const db = new sqlite3.Database(dbPath);

// Criar tabelas
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS instancias (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    numero TEXT,
    status TEXT DEFAULT 'desconectado',
    criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS contatos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    instancia_id TEXT NOT NULL,
    jid TEXT NOT NULL,
    nome TEXT,
    UNIQUE(instancia_id, jid)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS mensagens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    instancia_id TEXT NOT NULL,
    jid TEXT NOT NULL,
    texto TEXT,
    direcao TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS fluxos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    instancia_id TEXT NOT NULL,
    jid TEXT NOT NULL,
    estado TEXT DEFAULT 'menu',
    dados TEXT DEFAULT '{}'
  )`);
});

module.exports = db;
