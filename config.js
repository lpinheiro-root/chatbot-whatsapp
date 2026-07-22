module.exports = {
  PORT_API: 3000,
  PORT_DASHBOARD: 8080,
  DATABASE_PATH: "./data/chatbot.db",
  SESSIONS_DIR: "./sessions",
  // Mensagem de bo% boas-vindas padrão
  WELCOME_MESSAGE: "Olá! Sou o assistente virtual da Roma Distribuidora. Como posso ajudar?\n\n1️⃣ Ver catálogo\n2️⃣ Fazer pedido\n3️⃣ Falar com consultor\n\nDigite o número da opção:",
  // Menu de opções
  MENU_RESPONSES: {
    "1": "📦 Catálogo: acesse https://roma.catalogo.com\n\nQuer ver alguma categoria específica?\n1. Cabelos\n2. Barbear\n3. Estética\n\nDigite o número:",
    "2": "🛒 Para fazer um pedido, preciso do seu CNPJ ou CPF. Por favor, informe:",
    "3": "👤 Um consultor entrará em contato em breve. Por favor, aguarde.",
  },
};
