const express = require('express');
const db = require('../config/db');
const { exigirLogin, exigirAdmin } = require('../middleware/auth');
const { lerId } = require('../utils/validacao');

const router = express.Router();

function validarCategoria(body) {
  const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
  const erros = [];
  if (!nome) erros.push('O nome da categoria é obrigatório.');
  else if (nome.length > 50) erros.push('O nome deve ter no máximo 50 caracteres.');
  return { erros, nome };
}

// GET /api/categorias — lista com a quantidade de instrumentos de cada uma
router.get('/', exigirLogin, async (req, res, next) => {
  try {
    const [linhas] = await db.query(`
      SELECT c.id, c.nome, COUNT(i.id) AS total_instrumentos
      FROM categorias c
      LEFT JOIN instrumentos i ON i.categoria_id = c.id
      GROUP BY c.id, c.nome
      ORDER BY c.nome`);
    res.json(linhas);
  } catch (erro) { next(erro); }
});

// GET /api/categorias/:id — consulta individual (rota dinâmica)
router.get('/:id', exigirLogin, async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });
    const [linhas] = await db.query('SELECT id, nome FROM categorias WHERE id = ?', [id]);
    if (!linhas.length) return res.status(404).json({ erro: 'Categoria não encontrada.' });
    res.json(linhas[0]);
  } catch (erro) { next(erro); }
});

// GET /api/categorias/:id/instrumentos — CONSULTA CRUZADA (categorias + instrumentos)
router.get('/:id/instrumentos', exigirLogin, async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });
    const [cat] = await db.query('SELECT id, nome FROM categorias WHERE id = ?', [id]);
    if (!cat.length) return res.status(404).json({ erro: 'Categoria não encontrada.' });

    const [instrumentos] = await db.query(`
      SELECT i.id, i.nome, i.preco, i.estoque, c.nome AS categoria
      FROM instrumentos i
      INNER JOIN categorias c ON c.id = i.categoria_id
      WHERE c.id = ?
      ORDER BY i.nome`, [id]);
    res.json({ categoria: cat[0], instrumentos });
  } catch (erro) { next(erro); }
});

// POST /api/categorias — cadastrar (somente admin)
router.post('/', exigirAdmin, async (req, res, next) => {
  try {
    const { erros, nome } = validarCategoria(req.body);
    if (erros.length) return res.status(400).json({ erro: erros.join(' ') });
    const [resultado] = await db.query('INSERT INTO categorias (nome) VALUES (?)', [nome]);
    res.status(201).json({ mensagem: 'Categoria cadastrada com sucesso.', id: resultado.insertId });
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Já existe uma categoria com esse nome.' });
    next(erro);
  }
});

// PUT /api/categorias/:id — alterar (somente admin)
router.put('/:id', exigirAdmin, async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });
    const { erros, nome } = validarCategoria(req.body);
    if (erros.length) return res.status(400).json({ erro: erros.join(' ') });

    const [resultado] = await db.query('UPDATE categorias SET nome = ? WHERE id = ?', [nome, id]);
    if (resultado.affectedRows === 0) return res.status(404).json({ erro: 'Categoria não encontrada.' });
    res.json({ mensagem: 'Categoria atualizada com sucesso.' });
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Já existe uma categoria com esse nome.' });
    next(erro);
  }
});

// DELETE /api/categorias/:id — excluir (somente admin), verificando dependências
router.delete('/:id', exigirAdmin, async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const [cat] = await db.query('SELECT id FROM categorias WHERE id = ?', [id]);
    if (!cat.length) return res.status(404).json({ erro: 'Categoria não encontrada.' });

    const [[{ total }]] = await db.query(
      'SELECT COUNT(*) AS total FROM instrumentos WHERE categoria_id = ?', [id]);
    if (total > 0) {
      return res.status(409).json({
        erro: `Não é possível excluir: existem ${total} instrumento(s) nesta categoria. Mova ou exclua os instrumentos primeiro.`
      });
    }

    await db.query('DELETE FROM categorias WHERE id = ?', [id]);
    res.json({ mensagem: 'Categoria excluída com sucesso.' });
  } catch (erro) { next(erro); }
});

module.exports = router;
