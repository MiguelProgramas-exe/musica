// Funções usadas por todas as páginas

// Evita que textos vindos do banco virem HTML (proteção contra XSS)
function escapar(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatarPreco(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarData(valor) {
  return new Date(valor).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

// Mostra um alerta do Bootstrap no topo da página
function mostrarMensagem(texto, tipo = 'success') {
  const area = document.getElementById('mensagens');
  const div = document.createElement('div');
  div.className = `alert alert-${tipo} alert-dismissible fade show`;
  div.setAttribute('role', 'alert');
  div.innerHTML = `${escapar(texto)}<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fechar"></button>`;
  area.prepend(div);
  setTimeout(() => div.remove(), 7000);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Faz requisições para o back-end e trata os erros de forma padronizada
async function api(url, { method = 'GET', body } = {}) {
  let resposta;
  try {
    resposta = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('Não foi possível conectar ao servidor. Verifique se ele está rodando.');
  }

  let dados = null;
  try { dados = await resposta.json(); } catch { /* resposta sem JSON */ }

  if (resposta.status === 401 && !url.startsWith('/api/auth/login')) {
    location.href = '/login'; // sessão expirou
    throw new Error('Sua sessão expirou. Faça login novamente.');
  }
  if (!resposta.ok) throw new Error(dados?.erro || `Erro ${resposta.status}`);
  return dados;
}

// Monta o menu de acordo com o perfil e devolve o usuário logado
async function iniciarPagina(paginaAtiva) {
  const usuario = await api('/api/auth/me');
  const admin = usuario.tipo === 'admin';

  const links = [
    ['/', 'Início', 'inicio'],
    ['/instrumentos', 'Instrumentos', 'instrumentos'],
    ['/categorias', 'Categorias', 'categorias'],
    ['/pedidos', admin ? 'Pedidos' : 'Meus pedidos', 'pedidos']
  ];
  if (admin) {
    links.push(['/admin/produtos', 'Gerenciar produtos', 'produtos'], ['/admin/usuarios', 'Usuários', 'usuarios']);
  }

  document.getElementById('navbar').innerHTML = `
    <nav class="navbar navbar-expand-lg navbar-dark navbar-loja">
      <div class="container">
        <a class="navbar-brand" href="/">Harmonia Instrumentos</a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#menu" aria-label="Abrir menu">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="menu">
          <ul class="navbar-nav me-auto">
            ${links.map(([href, texto, chave]) =>
              `<li class="nav-item"><a class="nav-link ${chave === paginaAtiva ? 'active' : ''}" href="${href}">${texto}</a></li>`).join('')}
          </ul>
          <span class="navbar-text text-white me-3">${escapar(usuario.nome)}
            <span class="badge ${admin ? 'text-bg-warning' : 'text-bg-light'} ms-1">${admin ? 'Administrador' : 'Cliente'}</span>
          </span>
          <button id="btnSair" class="btn btn-outline-light btn-sm">Sair</button>
        </div>
      </div>
    </nav>`;

  document.getElementById('btnSair').addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } finally { location.href = '/login'; }
  });

  // Elementos com a classe "so-admin" só aparecem para o administrador
  document.querySelectorAll('.so-admin').forEach((el) => el.classList.toggle('d-none', !admin));
  return usuario;
}

// Ajudantes de validação visual dos formulários (Bootstrap)
function marcarInvalido(campo, mensagem) {
  campo.classList.add('is-invalid');
  const feedback = campo.parentElement.querySelector('.invalid-feedback');
  if (feedback) feedback.textContent = mensagem;
}

function limparValidacao(form) {
  form.querySelectorAll('.is-invalid').forEach((c) => c.classList.remove('is-invalid'));
}
