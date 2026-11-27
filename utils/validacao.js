// Funções de validação reaproveitadas pelas rotas

// Converte o :id da rota em número inteiro positivo. Retorna null se for inválido.
function lerId(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Cria um erro com status HTTP, tratado pelo middleware de erros do server.js
function erroHttp(status, mensagem) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

module.exports = { lerId, emailValido, erroHttp };
