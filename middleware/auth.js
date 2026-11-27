// AUTENTICAÇÃO = saber QUEM é o usuário (está logado?)
// AUTORIZAÇÃO  = saber o que ele PODE fazer (é admin?)
const path = require('path');

// ---- Para rotas da API (respondem JSON) ----
function exigirLogin(req, res, next) {
  if (!req.session.usuario) {
    return res.status(401).json({ erro: 'Faça login para continuar.' });
  }
  next();
}

function exigirAdmin(req, res, next) {
  if (!req.session.usuario) {
    return res.status(401).json({ erro: 'Faça login para continuar.' });
  }
  if (req.session.usuario.tipo !== 'admin') {
    return res.status(403).json({ erro: 'Acesso negado: apenas administradores podem fazer isso.' });
  }
  next();
}

// ---- Para páginas HTML (redirecionam) ----
function paginaLogin(req, res, next) {
  if (!req.session.usuario) return res.redirect('/login');
  next();
}

function paginaAdmin(req, res, next) {
  if (!req.session.usuario) return res.redirect('/login');
  if (req.session.usuario.tipo !== 'admin') {
    return res.status(403).sendFile(path.join(__dirname, '..', 'views', '403.html'));
  }
  next();
}

module.exports = { exigirLogin, exigirAdmin, paginaLogin, paginaAdmin };
