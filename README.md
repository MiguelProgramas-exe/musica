# Harmonia Instrumentos: Loja de Instrumentos Musicais

Projeto Final de Desenvolvimento Web. Usa **HTML, CSS, JavaScript e Bootstrap** no front-end, **Node.js + Express** no back-end e **MySQL** como banco de dados.

## Como rodar

1. Instale o **Node.js** (18 ou mais novo) e o **MySQL 8** (ou use o do XAMPP/MySQL Workbench).
2. Abra a pasta no VS Code e rode no terminal: `npm install`
3. Copie `.env.example` para `.env` e coloque o usuário e a senha do seu MySQL.
4. Crie o banco com os dados de exemplo: `npm run db`
5. Inicie o servidor: `npm start` (ou `npm run dev` para reiniciar sozinho a cada alteração)
6. Acesse **http://localhost:3000**

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | admin@loja.com | admin123 |
| Usuário comum | cliente@loja.com | cliente123 |

> `npm run db` apaga e recria o banco. Use para "resetar" antes da apresentação.

## Estrutura

```
server.js              → inicia o Express, sessões, rotas, páginas e tratamento de erros
config/db.js           → conexão com o MySQL (pool)
middleware/auth.js     → exigirLogin / exigirAdmin (API) e paginaLogin / paginaAdmin (páginas)
utils/validacao.js     → lerId, emailValido, erroHttp
routes/                → auth, categorias, instrumentos, usuarios, pedidos
database/schema.sql    → criação das tabelas (PK, FK, UNIQUE, CHECK)
database/setup.js      → roda o schema e insere dados com senha em hash
views/                 → páginas HTML (protegidas: só são entregues após o login)
public/css, public/js  → estilo e scripts de cada página
```

## Modelagem (5 tabelas)

```
usuarios 1 ──── N pedidos 1 ──── N itens_pedido N ──── 1 instrumentos N ──── 1 categorias
```

- **categorias → instrumentos (1:N)**: `instrumentos.categoria_id` é FK com `ON DELETE RESTRICT`.
- **usuarios → pedidos (1:N)**: `pedidos.usuario_id` é FK com `ON DELETE RESTRICT`.
- **pedidos ↔ instrumentos (N:N)**: resolvido pela tabela `itens_pedido`, com chave primária composta `(pedido_id, instrumento_id)`.

**Por que está na 3FN:**
- 1FN: todos os campos são atômicos, sem listas dentro de uma coluna (os itens do pedido ficam em outra tabela).
- 2FN: em `itens_pedido` (única tabela com chave composta), `quantidade` e `preco_unitario` dependem da chave inteira, ou seja, do instrumento *naquele* pedido.
- 3FN: não há dependência transitiva. O nome da categoria fica só em `categorias`, não repetido em `instrumentos`. O total do pedido **não é guardado**, é calculado com `SUM(quantidade * preco_unitario)`.
- `preco_unitario` não é redundância: é o preço **no momento da compra**. Se o preço do instrumento mudar depois, o pedido antigo continua certo.

**Restrições de integridade:** PK em todas as tabelas, FKs, `UNIQUE` em e-mail e nome de categoria, `NOT NULL` nos obrigatórios, `CHECK` para preço/estoque não negativos e quantidade > 0.

## Rotas da API

| Método | Rota | Quem pode | O que faz |
|---|---|---|---|
| POST | /api/auth/login | todos | login (cria a sessão) |
| POST | /api/auth/logout | todos | logout (destrói a sessão) |
| GET | /api/auth/me | logado | dados do usuário logado |
| GET | /api/instrumentos | logado | lista (filtro `?categoria=ID`) |
| GET | /api/instrumentos/:id | logado | consulta por ID (rota dinâmica) |
| POST | /api/instrumentos | admin | cadastrar |
| PUT | /api/instrumentos/:id | admin | alterar |
| DELETE | /api/instrumentos/:id | admin | excluir (bloqueia se já foi vendido) |
| GET | /api/categorias | logado | lista com total de instrumentos |
| GET | /api/categorias/:id | logado | consulta por ID |
| GET | /api/categorias/:id/instrumentos | logado | **consulta cruzada** |
| POST / PUT / DELETE | /api/categorias(/:id) | admin | CRUD (exclusão bloqueada se tiver instrumentos) |
| GET / POST / PUT / DELETE | /api/usuarios(/:id) | admin | gerenciamento de usuários |
| GET | /api/pedidos | logado | admin vê todos; cliente vê só os seus |
| GET | /api/pedidos/:id | dono ou admin | pedido + itens (JOIN de 5 tabelas) |
| POST | /api/pedidos | logado | compra (transação + baixa no estoque) |
| DELETE | /api/pedidos/:id | admin | cancela e devolve ao estoque |

Códigos usados: 200 OK, 201 criado, 400 dado inválido, 401 não logado, 403 sem permissão, 404 não existe, 409 conflito (duplicado ou com dependências), 500/503 erro do servidor ou do banco.

## Permissões

| Funcionalidade | Admin | Comum |
|---|---|---|
| Ver instrumentos e categorias, comprar | ✔ | ✔ |
| Ver pedidos | todos | só os seus |
| Cadastrar/editar/excluir instrumentos e categorias | ✔ | ✘ (403) |
| Gerenciar usuários | ✔ | ✘ (403) |
| Cancelar pedidos | ✔ | ✘ (403) |

A proteção é feita **no back-end**, não só escondendo botões. Mesmo que um usuário comum chame a rota direto (pelo Postman, por exemplo), o middleware `exigirAdmin` responde 403. As páginas `/admin/*` também são bloqueadas no servidor.

## Conceitos para a arguição

- **Autenticação × autorização**: autenticação verifica *quem* você é (login, `exigirLogin`). Autorização verifica *o que* você pode fazer (perfil, `exigirAdmin`).
- **Sessão**: no login, o `express-session` guarda `{id, nome, tipo}` no servidor e manda ao navegador só um cookie com o ID da sessão (`httpOnly`, não acessível via JavaScript). O `regenerate()` cria um novo ID a cada login. O logout chama `destroy()`.
- **Hash de senha**: o `bcrypt` gera um hash com *salt* aleatório e é lento de propósito. Não dá para "desfazer" o hash: no login, o `bcrypt.compare` gera o hash da senha digitada e compara com o salvo.
- **Validação dupla**: o front-end valida para dar resposta rápida ao usuário. O back-end valida de novo porque qualquer um pode mandar requisições sem passar pela tela.
- **SQL Injection**: todas as consultas usam `?` (consultas parametrizadas). Os dados nunca são concatenados no SQL.
- **Transação no pedido**: `beginTransaction` → `SELECT ... FOR UPDATE` (trava a linha) → insere pedido e itens → baixa no estoque → `commit`. Se algo falhar, `rollback` desfaz tudo.
- **Rota dinâmica**: `/:id` vira `req.params.id`, que é validado por `lerId()` antes de chegar ao banco.

## Roteiro de demonstração

1. Tentar abrir `/admin/produtos` sem login → vai para o login.
2. Entrar como **cliente** → menu sem "Gerenciar produtos"/"Usuários". Abrir `/admin/produtos` na mão → "Acesso negado".
3. Filtrar instrumentos por categoria e buscar pelo código → consulta cruzada e consulta por ID.
4. Comprar um item → estoque diminui. Tentar comprar mais do que tem → erro.
5. Sair e entrar como **admin**. Cadastrar instrumento com preço negativo → erro (front). Cadastrar certo → sucesso.
6. Editar o instrumento. Criar, editar e excluir uma categoria.
7. Tentar excluir "Cordas" → bloqueado (tem instrumentos). Tentar excluir instrumento já vendido → bloqueado.
8. Cancelar o pedido → estoque volta. Mostrar as tabelas no MySQL Workbench (senhas em hash).

## Onde mexer nas modificações mais comuns

- **Novo campo em instrumento** (ex.: `marca`): `ALTER TABLE instrumentos ADD marca VARCHAR(50);` → `validarInstrumento`, `SELECT_BASE`, `INSERT` e `UPDATE` em `routes/instrumentos.js` → campo no formulário de `views/admin-produtos.html` → `public/js/admin-produtos.js` (objeto `dados` e preenchimento na edição) → exibição em `public/js/instrumentos.js`.
- **Nova validação**: no back-end em `validarInstrumento` e no front-end em `validarFormInstrumento`.
- **Mudar permissão**: trocar `exigirAdmin` por `exigirLogin` (ou o contrário) na rota.
- **Mudar filtro**: o `WHERE` dentro do `router.get('/')` correspondente.
