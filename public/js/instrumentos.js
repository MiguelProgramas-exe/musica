const selectCategoria = document.getElementById('filtroCategoria');
const lista = document.getElementById('listaInstrumentos');

function cartao(i) {
  const temEstoque = i.estoque > 0;
  return `
    <div class="col-sm-6 col-lg-4">
      <div class="instrumento p-3 h-100 d-flex flex-column">
        <div class="small text-secondary">${escapar(i.categoria)} · código ${i.id}</div>
        <h3 class="h5 mt-1">${escapar(i.nome)}</h3>
        <div class="preco">${formatarPreco(i.preco)}</div>
        <div class="small mb-3 ${temEstoque ? 'text-success' : 'text-danger'}">
          ${temEstoque ? `${i.estoque} em estoque` : 'Esgotado'}
        </div>
        <div class="input-group input-group-sm mt-auto">
          <input type="number" class="form-control" id="qtd-${i.id}" min="1" max="${i.estoque}" value="1"
                 aria-label="Quantidade" ${temEstoque ? '' : 'disabled'}>
          <button class="btn btn-latao" data-comprar="${i.id}" ${temEstoque ? '' : 'disabled'}>Comprar</button>
        </div>
      </div>
    </div>`;
}

async function carregarCategorias() {
  const categorias = await api('/api/categorias');
  selectCategoria.innerHTML = '<option value="">Todas as categorias</option>' +
    categorias.map((c) => `<option value="${c.id}">${escapar(c.nome)} (${c.total_instrumentos})</option>`).join('');
  const daUrl = new URLSearchParams(location.search).get('categoria');
  if (daUrl) selectCategoria.value = daUrl;
}

// Consulta cruzada: GET /api/instrumentos?categoria=ID
async function carregarInstrumentos() {
  const categoria = selectCategoria.value;
  const url = categoria ? `/api/instrumentos?categoria=${encodeURIComponent(categoria)}` : '/api/instrumentos';
  const instrumentos = await api(url);
  lista.innerHTML = instrumentos.length
    ? instrumentos.map(cartao).join('')
    : '<p class="text-secondary">Nenhum instrumento nesta categoria.</p>';
}

selectCategoria.addEventListener('change', () =>
  carregarInstrumentos().catch((e) => mostrarMensagem(e.message, 'danger')));

// Consulta individual: GET /api/instrumentos/:id
document.getElementById('formBuscaId').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const campo = document.getElementById('buscaId');
  campo.classList.remove('is-invalid');
  const id = Number(campo.value);
  if (!Number.isInteger(id) || id < 1) {
    marcarInvalido(campo, 'Digite um código inteiro maior que zero.');
    return;
  }
  const detalhe = document.getElementById('detalhe');
  try {
    const i = await api(`/api/instrumentos/${id}`);
    detalhe.innerHTML = `
      <div class="painel">
        <div class="d-flex justify-content-between align-items-start">
          <h2 class="h5 mb-3">Resultado da busca</h2>
          <button class="btn-close" aria-label="Fechar" onclick="document.getElementById('detalhe').innerHTML=''"></button>
        </div>
        <div class="row">${cartao(i)}</div>
      </div>`;
  } catch (erro) {
    detalhe.innerHTML = '';
    mostrarMensagem(erro.message, 'warning');
  }
});

// Compra: POST /api/pedidos (funciona tanto na lista quanto no resultado da busca)
document.addEventListener('click', async (evento) => {
  const botao = evento.target.closest('[data-comprar]');
  if (!botao) return;
  const id = Number(botao.dataset.comprar);
  const campo = document.getElementById(`qtd-${id}`);
  const quantidade = Number(campo.value);
  const maximo = Number(campo.max);

  if (!Number.isInteger(quantidade) || quantidade < 1) {
    mostrarMensagem('A quantidade deve ser um número inteiro maior que zero.', 'warning'); return;
  }
  if (quantidade > maximo) {
    mostrarMensagem(`Só há ${maximo} unidade(s) em estoque.`, 'warning'); return;
  }

  botao.disabled = true;
  try {
    const resposta = await api('/api/pedidos', { method: 'POST', body: { itens: [{ instrumento_id: id, quantidade }] } });
    mostrarMensagem(resposta.mensagem);
    document.getElementById('detalhe').innerHTML = '';
    await carregarInstrumentos();
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
    botao.disabled = false;
  }
});

(async () => {
  try {
    await iniciarPagina('instrumentos');
    await carregarCategorias();
    await carregarInstrumentos();
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
})();
