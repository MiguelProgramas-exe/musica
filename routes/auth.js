const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');

const router = express.Router();

// POST /api/auth/login — verifica as credenciais e cria a sessão
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const senha = String(req.body.senha || '');
    if (!email || !senha) {
      return res.status(400).json({ erro: 'Informe e-mail e senha.' });
    }

    const [linhas] = await db.query(
      'SELECT id, nome, email, senha_hash, tipo FROM usuarios WHERE email = ?', [email]);
    const usuario = linhas[0];

    // bcrypt.compare gera o hash da senha digitada e compara com o hash salvo
    if (!usuario || !(await bcrypt.compare(senha, usuario.senha_hash))) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    }

    // Gera um novo ID de sessão (evita "fixação de sessão") e guarda o usuário nela
    req.session.regenerate((erro) => {
      if (erro) return next(erro);
      req.session.usuario = { id: usuario.id, nome: usuario.nome, email: usuario.email, tipo: usuario.tipo };
      res.json({ mensagem: 'Login realizado com sucesso.', usuario: req.session.usuario });
    });
  } catch (erro) {
    next(erro);
  }
});

// POST /api/auth/logout — destrói a sessão
router.post('/logout', (req, res, next) => {
  req.session.destroy((erro) => {
    if (erro) return next(erro);
    res.clearCookie('connect.sid');
    res.json({ mensagem: 'Você saiu do sistema.' });
  });
});

// GET /api/auth/me — devolve o usuário logado (usado pelo front-end)
router.get('/me', (req, res) => {
  if (!req.session.usuario) return res.status(401).json({ erro: 'Não autenticado.' });
  res.json(req.session.usuario);
});

module.exports = router;
