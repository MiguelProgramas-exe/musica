const express = require('express');
const db = require('../config/db');
const { exigirLogin, exigirAdmin } = require('../middleware/auth');
const { lerId } = require('../utils/validacao');

const router = express.Router();

function vazio(valor) {
  return valor === undefined || valor === null || String(valor).trim() === '';
}

// Validação no BACK-END (não confia no que vem do navegador)
function validarInstrumento(body) {
  const erros = [];
  const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
  const preco = Number(body.preco);
  const estoque = Number(body.estoque);
  const categoria_id = Number(body.categoria_id);

  if (!nome) erros.push('O nome é obrigatório.');
  else if (nome.length > 100) erros.push('O nome deve ter no máximo 100 caracteres.');

  if (vazio(body.preco) || Number.isNaN(preco)) erros.push('Informe um preço válido.');
  else if (preco < 0) erros.push('O preço não pode ser negativo.');

  if (vazio(body.estoque) || !Number.isInteger(estoque)) erros.push('Informe o estoque como número inteiro.');
  else if (estoque < 0) erros.push('O estoque não pode ser negativo.');

  if (!Number.isInteger(categoria_id) || categoria_id < 1) erros.push('Selecione uma categoria.');

  return { erros, dados: { nome, preco, estoque, categoria_id } };
}

async function categoriaExiste(id) {
  const [linhas] = await db.query('SELECT id FROM categorias WHERE id = ?', [id]);
  return linhas.length > 0;
}

const SELECT_BASE = `
  SELECT i.id, i.nome, i.preco, i.estoque, i.categoria_id, c.nome AS categoria
  FROM instrumentos i
  INNER JOIN categorias c ON c.id = i.categoria_id`;

// GET /api/instrumentos — lista (aceita filtro ?categoria=ID)
router.get('/', exigirLogin, async (req, res, next) => {
  try {
    let sql = SELECT_BASE;
    const parametros = [];
    if (req.query.categoria) {
      const categoria = lerId(req.query.categoria);
      if (!categoria) return res.status(400).json({ erro: 'Categoria inválida.' });
      sql += ' WHERE i.categoria_id = ?';
      parametros.push(categoria);
    }
    sql += ' ORDER BY i.nome';
    const [linhas] = await db.query(sql, parametros);
    res.json(linhas);
  } catch (erro) { next(erro); }
});

// GET /api/instrumentos/:id — consulta individual (rota dinâmica)
router.get('/:id', exigirLogin, async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });
    const [linhas] = await db.query(`${SELECT_BASE} WHERE i.id = ?`, [id]);
    if (!linhas.length) return res.status(404).json({ erro: `Instrumento #${id} não encontrado.` });
    res.json(linhas[0]);
  } catch (erro) { next(erro); }
});

// POST /api/instrumentos — cadastrar (somente admin)
router.post('/', exigirAdmin, async (req, res, next) => {
  try {
    const { erros, dados } = validarInstrumento(req.body);
    if (erros.length) return res.status(400).json({ erro: erros.join(' ') });
    if (!(await categoriaExiste(dados.categoria_id))) {
      return res.status(400).json({ erro: 'A categoria selecionada não existe.' });
    }
    const [resultado] = await db.query(
      'INSERT INTO instrumentos (nome, preco, estoque, categoria_id) VALUES (?, ?, ?, ?)',
      [dados.nome, dados.preco, dados.estoque, dados.categoria_id]);
    res.status(201).json({ mensagem: 'Instrumento cadastrado com sucesso.', id: resultado.insertId });
  } catch (erro) { next(erro); }
});

// PUT /api/instrumentos/:id — alterar (somente admin)
router.put('/:id', exigirAdmin, async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });
    const { erros, dados } = validarInstrumento(req.body);
    if (erros.length) return res.status(400).json({ erro: erros.join(' ') });
    if (!(await categoriaExiste(dados.categoria_id))) {
      return res.status(400).json({ erro: 'A categoria selecionada não existe.' });
    }
    const [resultado] = await db.query(
      'UPDATE instrumentos SET nome = ?, preco = ?, estoque = ?, categoria_id = ? WHERE id = ?',
      [dados.nome, dados.preco, dados.estoque, dados.categoria_id, id]);
    if (resultado.affectedRows === 0) return res.status(404).json({ erro: `Instrumento #${id} não encontrado.` });
    res.json({ mensagem: 'Instrumento atualizado com sucesso.' });
  } catch (erro) { next(erro); }
});

// DELETE /api/instrumentos/:id — excluir (somente admin), verificando dependências
router.delete('/:id', exigirAdmin, async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const [linhas] = await db.query('SELECT id FROM instrumentos WHERE id = ?', [id]);
    if (!linhas.length) return res.status(404).json({ erro: `Instrumento #${id} não encontrado.` });

    const [[{ total }]] = await db.query(
      'SELECT COUNT(*) AS total FROM itens_pedido WHERE instrumento_id = ?', [id]);
    if (total > 0) {
      return res.status(409).json({
        erro: `Não é possível excluir: este instrumento aparece em ${total} pedido(s). Para tirá-lo da loja, zere o estoque.`
      });
    }

    await db.query('DELETE FROM instrumentos WHERE id = ?', [id]);
    res.json({ mensagem: 'Instrumento excluído com sucesso.' });
  } catch (erro) { next(erro); }
});

module.exports = router;
