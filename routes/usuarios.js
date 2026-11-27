// Gerenciamento de usuários — TODAS as rotas são exclusivas do administrador
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { exigirAdmin } = require('../middleware/auth');
const { lerId, emailValido } = require('../utils/validacao');

const router = express.Router();
router.use(exigirAdmin);

function validarUsuario(body, novo) {
  const erros = [];
  const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const senha = typeof body.senha === 'string' ? body.senha : '';
  const tipo = body.tipo;

  if (!nome) erros.push('O nome é obrigatório.');
  else if (nome.length > 100) erros.push('O nome deve ter no máximo 100 caracteres.');
  if (!emailValido(email)) erros.push('Informe um e-mail válido.');
  // Na edição a senha é opcional: só troca se for informada
  if ((novo || senha) && senha.length < 6) erros.push('A senha deve ter pelo menos 6 caracteres.');
  if (!['admin', 'comum'].includes(tipo)) erros.push('Tipo de usuário inválido.');

  return { erros, dados: { nome, email, senha, tipo } };
}

// GET /api/usuarios — lista (nunca devolve a senha)
router.get('/', async (req, res, next) => {
  try {
    const [linhas] = await db.query(
      'SELECT id, nome, email, tipo, criado_em FROM usuarios ORDER BY nome');
    res.json(linhas);
  } catch (erro) { next(erro); }
});

// GET /api/usuarios/:id
router.get('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });
    const [linhas] = await db.query(
      'SELECT id, nome, email, tipo, criado_em FROM usuarios WHERE id = ?', [id]);
    if (!linhas.length) return res.status(404).json({ erro: 'Usuário não encontrado.' });
    res.json(linhas[0]);
  } catch (erro) { next(erro); }
});

// POST /api/usuarios — cadastrar com senha em hash
router.post('/', async (req, res, next) => {
  try {
    const { erros, dados } = validarUsuario(req.body, true);
    if (erros.length) return res.status(400).json({ erro: erros.join(' ') });
    const hash = await bcrypt.hash(dados.senha, 10);
    const [resultado] = await db.query(
      'INSERT INTO usuarios (nome, email, senha_hash, tipo) VALUES (?, ?, ?, ?)',
      [dados.nome, dados.email, hash, dados.tipo]);
    res.status(201).json({ mensagem: 'Usuário cadastrado com sucesso.', id: resultado.insertId });
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
    next(erro);
  }
});

// PUT /api/usuarios/:id — alterar
router.put('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });
    const { erros, dados } = validarUsuario(req.body, false);
    if (erros.length) return res.status(400).json({ erro: erros.join(' ') });

    const proprio = id === req.session.usuario.id;
    if (proprio && dados.tipo !== 'admin') {
      return res.status(400).json({ erro: 'Você não pode remover o seu próprio acesso de administrador.' });
    }

    let resultado;
    if (dados.senha) {
      const hash = await bcrypt.hash(dados.senha, 10);
      [resultado] = await db.query(
        'UPDATE usuarios SET nome = ?, email = ?, tipo = ?, senha_hash = ? WHERE id = ?',
        [dados.nome, dados.email, dados.tipo, hash, id]);
    } else {
      [resultado] = await db.query(
        'UPDATE usuarios SET nome = ?, email = ?, tipo = ? WHERE id = ?',
        [dados.nome, dados.email, dados.tipo, id]);
    }
    if (resultado.affectedRows === 0) return res.status(404).json({ erro: 'Usuário não encontrado.' });

    if (proprio) { // mantém a sessão em dia com o novo nome/e-mail
      req.session.usuario.nome = dados.nome;
      req.session.usuario.email = dados.email;
    }
    res.json({ mensagem: 'Usuário atualizado com sucesso.' });
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
    next(erro);
  }
});

// DELETE /api/usuarios/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });
    if (id === req.session.usuario.id) {
      return res.status(400).json({ erro: 'Você não pode excluir o seu próprio usuário.' });
    }
    const [linhas] = await db.query('SELECT id FROM usuarios WHERE id = ?', [id]);
    if (!linhas.length) return res.status(404).json({ erro: 'Usuário não encontrado.' });

    const [[{ total }]] = await db.query(
      'SELECT COUNT(*) AS total FROM pedidos WHERE usuario_id = ?', [id]);
    if (total > 0) {
      return res.status(409).json({ erro: `Não é possível excluir: este usuário possui ${total} pedido(s).` });
    }

    await db.query('DELETE FROM usuarios WHERE id = ?', [id]);
    res.json({ mensagem: 'Usuário excluído com sucesso.' });
  } catch (erro) { next(erro); }
});

module.exports = router;
