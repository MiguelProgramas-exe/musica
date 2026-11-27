// Cria o banco (schema.sql) e insere dados iniciais com senhas em hash.
// Uso: npm run db
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

(async () => {
  const conexao = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });

  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await conexao.query(sql);
  console.log('✔ Tabelas criadas');

  const hashAdmin = await bcrypt.hash('admin123', 10);
  const hashCliente = await bcrypt.hash('cliente123', 10);
  await conexao.query(
    'INSERT INTO usuarios (nome, email, senha_hash, tipo) VALUES ?',
    [[
      ['Administrador', 'admin@loja.com', hashAdmin, 'admin'],
      ['Cliente Teste', 'cliente@loja.com', hashCliente, 'comum']
    ]]
  );

  await conexao.query('INSERT INTO categorias (nome) VALUES ?',
    [[['Cordas'], ['Teclas'], ['Percussão'], ['Sopro'], ['Acessórios']]]);

  await conexao.query(
    'INSERT INTO instrumentos (nome, preco, estoque, categoria_id) VALUES ?',
    [[
      ['Violão Folk Tagima', 899.90, 8, 1],
      ['Guitarra Strinberg Stratocaster', 1249.00, 5, 1],
      ['Contrabaixo 4 cordas Giannini', 1590.00, 2, 1],
      ['Ukulele Soprano Kalani', 289.90, 12, 1],
      ['Teclado Yamaha PSR-E373', 1899.00, 4, 2],
      ['Piano Digital Casio CDP-S110', 3290.00, 1, 2],
      ['Bateria Acústica Michael 5 peças', 2790.00, 2, 3],
      ['Cajón Inclinado FSA', 399.00, 10, 3],
      ['Flauta Doce Yamaha Soprano', 69.90, 30, 4],
      ['Saxofone Alto Eagle', 3490.00, 1, 4],
      ['Encordoamento para Violão Aço', 39.90, 50, 5],
      ['Afinador Digital Clip', 49.90, 25, 5]
    ]]
  );

  console.log('✔ Dados iniciais inseridos');
  console.log('  Admin:   admin@loja.com   / admin123');
  console.log('  Comum:   cliente@loja.com / cliente123');
  await conexao.end();
})().catch((erro) => {
  console.error('✖ Erro ao criar o banco:', erro.message);
  process.exit(1);
});
