const express = require('express');
const db = require('../config/db');
const { exigirLogin, exigirAdmin } = require('../middleware/auth');
const { lerId, erroHttp } = require('../utils/validacao');

const router = express.Router();

// GET /api/pedidos — admin vê todos; usuário comum vê só os seus
router.get('/', exigirLogin, async (req, res, next) => {
  try {
    const { id, tipo } = req.session.usuario;
    let sql = `
      SELECT p.id, p.data_pedido, u.nome AS cliente,
             SUM(ip.quantidade) AS itens,
             SUM(ip.quantidade * ip.preco_unitario) AS total
      FROM pedidos p
      INNER JOIN usuarios u ON u.id = p.usuario_id
      INNER JOIN itens_pedido ip ON ip.pedido_id = p.id`;
    const parametros = [];
    if (tipo !== 'admin') { sql += ' WHERE p.usuario_id = ?'; parametros.push(id); }
    sql += ' GROUP BY p.id, p.data_pedido, u.nome ORDER BY p.data_pedido DESC';
    const [linhas] = await db.query(sql, parametros);
    res.json(linhas);
  } catch (erro) { next(erro); }
});

// GET /api/pedidos/:id — consulta cruzada (pedido + usuário + itens + instrumento + categoria)
router.get('/:id', exigirLogin, async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });

    const [pedidos] = await db.query(`
      SELECT p.id, p.data_pedido, p.usuario_id, u.nome AS cliente
      FROM pedidos p INNER JOIN usuarios u ON u.id = p.usuario_id
      WHERE p.id = ?`, [id]);
    if (!pedidos.length) return res.status(404).json({ erro: 'Pedido não encontrado.' });

    const pedido = pedidos[0];
    const usuario = req.session.usuario;
    if (usuario.tipo !== 'admin' && pedido.usuario_id !== usuario.id) {
      return res.status(403).json({ erro: 'Você só pode ver os seus próprios pedidos.' });
    }

    const [itens] = await db.query(`
      SELECT ip.instrumento_id, i.nome, c.nome AS categoria, ip.quantidade, ip.preco_unitario
      FROM itens_pedido ip
      INNER JOIN instrumentos i ON i.id = ip.instrumento_id
      INNER JOIN categorias c ON c.id = i.categoria_id
      WHERE ip.pedido_id = ?`, [id]);

    res.json({ ...pedido, itens });
  } catch (erro) { next(erro); }
});

// POST /api/pedidos — registrar compra e dar baixa no estoque (transação)
// Corpo: { "itens": [ { "instrumento_id": 1, "quantidade": 2 } ] }
router.post('/', exigirLogin, async (req, res, next) => {
  const itensRecebidos = Array.isArray(req.body.itens) ? req.body.itens : [];
  if (!itensRecebidos.length) return res.status(400).json({ erro: 'O pedido precisa ter pelo menos um item.' });

  // Valida e junta itens repetidos
  const itens = new Map();
  for (const item of itensRecebidos) {
    const instrumentoId = lerId(item.instrumento_id);
    const quantidade = Number(item.quantidade);
    if (!instrumentoId || !Number.isInteger(quantidade) || quantidade < 1) {
      return res.status(400).json({ erro: 'Cada item precisa de um instrumento válido e quantidade inteira maior que zero.' });
    }
    itens.set(instrumentoId, (itens.get(instrumentoId) || 0) + quantidade);
  }

  let conexao;
  try {
    conexao = await db.getConnection();
    await conexao.beginTransaction();
    const linhasPedido = [];

    for (const [instrumentoId, quantidade] of itens) {
      // FOR UPDATE trava a linha até o fim da transação (evita vender o mesmo item duas vezes)
      const [linhas] = await conexao.query(
        'SELECT id, nome, preco, estoque FROM instrumentos WHERE id = ? FOR UPDATE', [instrumentoId]);
      if (!linhas.length) throw erroHttp(404, `Instrumento #${instrumentoId} não encontrado.`);
      const instrumento = linhas[0];
      if (instrumento.estoque < quantidade) {
        throw erroHttp(400, `Estoque insuficiente para "${instrumento.nome}" (disponível: ${instrumento.estoque}).`);
      }
      linhasPedido.push({ instrumentoId, quantidade, preco: instrumento.preco });
    }

    const [resultado] = await conexao.query(
      'INSERT INTO pedidos (usuario_id) VALUES (?)', [req.session.usuario.id]);
    const pedidoId = resultado.insertId;

    for (const linha of linhasPedido) {
      await conexao.query(
        'INSERT INTO itens_pedido (pedido_id, instrumento_id, quantidade, preco_unitario) VALUES (?, ?, ?, ?)',
        [pedidoId, linha.instrumentoId, linha.quantidade, linha.preco]);
      await conexao.query(
        'UPDATE instrumentos SET estoque = estoque - ? WHERE id = ?', [linha.quantidade, linha.instrumentoId]);
    }

    await conexao.commit();
    res.status(201).json({ mensagem: `Pedido #${pedidoId} realizado com sucesso.`, id: pedidoId });
  } catch (erro) {
    if (conexao) await conexao.rollback(); // desfaz tudo se algo der errado
    next(erro);
  } finally {
    if (conexao) conexao.release();
  }
});

// DELETE /api/pedidos/:id — cancelar pedido e devolver ao estoque (somente admin)
router.delete('/:id', exigirAdmin, async (req, res, next) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  let conexao;
  try {
    conexao = await db.getConnection();
    await conexao.beginTransaction();
    const [linhas] = await conexao.query('SELECT id FROM pedidos WHERE id = ? FOR UPDATE', [id]);
    if (!linhas.length) throw erroHttp(404, 'Pedido não encontrado.');

    await conexao.query(`
      UPDATE instrumentos i
      INNER JOIN itens_pedido ip ON ip.instrumento_id = i.id
      SET i.estoque = i.estoque + ip.quantidade
      WHERE ip.pedido_id = ?`, [id]);
    await conexao.query('DELETE FROM pedidos WHERE id = ?', [id]); // itens saem por ON DELETE CASCADE

    await conexao.commit();
    res.json({ mensagem: `Pedido #${id} cancelado. Os itens voltaram para o estoque.` });
  } catch (erro) {
    if (conexao) await conexao.rollback();
    next(erro);
  } finally {
    if (conexao) conexao.release();
  }
});

module.exports = router;
