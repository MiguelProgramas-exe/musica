require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const db = require('./config/db');
const { paginaLogin, paginaAdmin } = require('./middleware/auth');

const app = express();
const PORTA = process.env.PORT || 3000;
const VIEWS = path.join(__dirname, 'views');

// ---------- Middlewares gerais ----------
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'segredo-de-desenvolvimento',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 2 * 60 * 60 * 1000 } // 2 horas
}));

// Arquivos públicos (CSS e JS). As páginas HTML ficam em /views e são protegidas.
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Rotas da API ----------
app.use('/api/auth', require('./routes/auth'));
app.use('/api/categorias', require('./routes/categorias'));
app.use('/api/instrumentos', require('./routes/instrumentos'));
app.use('/api/usuarios', require('./routes/usuarios'));
app.use('/api/pedidos', require('./routes/pedidos'));
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

// ---------- Páginas (protegidas por login/perfil) ----------
const pagina = (arquivo) => (req, res) => res.sendFile(path.join(VIEWS, arquivo));

app.get('/login', (req, res) => {
  if (req.session.usuario) return res.redirect('/');
  res.sendFile(path.join(VIEWS, 'login.html'));
});
app.get('/', paginaLogin, pagina('index.html'));
app.get('/instrumentos', paginaLogin, pagina('instrumentos.html'));
app.get('/categorias', paginaLogin, pagina('categorias.html'));
app.get('/pedidos', paginaLogin, pagina('pedidos.html'));
app.get('/admin/produtos', paginaAdmin, pagina('admin-produtos.html'));
app.get('/admin/usuarios', paginaAdmin, pagina('admin-usuarios.html'));

app.use((req, res) => res.redirect('/'));

// ---------- Tratamento central de erros ----------
app.use((erro, req, res, next) => {
  if (erro.status) return res.status(erro.status).json({ erro: erro.message });
  if (erro.type === 'entity.parse.failed') return res.status(400).json({ erro: 'Dados enviados em formato inválido.' });

  const errosDoBanco = {
    ER_DUP_ENTRY: [409, 'Já existe um registro com esses dados.'],
    ER_ROW_IS_REFERENCED_2: [409, 'Este registro possui dependências e não pode ser excluído.'],
    ER_NO_REFERENCED_ROW_2: [400, 'O registro relacionado informado não existe.'],
    ER_CHECK_CONSTRAINT_VIOLATED: [400, 'Os dados violam uma regra do banco (ex.: valor negativo).'],
    ECONNREFUSED: [503, 'Falha de comunicação com o banco de dados. Verifique se o MySQL está ligado.'],
    ER_ACCESS_DENIED_ERROR: [503, 'Falha de comunicação com o banco de dados (usuário/senha do MySQL).'],
    ER_BAD_DB_ERROR: [503, 'Banco de dados não encontrado. Rode "npm run db".']
  };
  const conhecido = errosDoBanco[erro.code];
  if (conhecido) return res.status(conhecido[0]).json({ erro: conhecido[1] });

  console.error(erro);
  res.status(500).json({ erro: 'Erro interno no servidor.' });
});

// ---------- Inicialização ----------
db.query('SELECT 1')
  .then(() => console.log('✔ Conectado ao MySQL'))
  .catch((erro) => console.error('✖ Não foi possível conectar ao MySQL:', erro.message));

app.listen(PORTA, () => console.log(`Servidor rodando em http://localhost:${PORTA}`));
