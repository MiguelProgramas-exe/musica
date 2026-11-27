const listaCategorias = document.getElementById('listaCategorias');
const resultado = document.getElementById('resultadoCruzado');

async function carregarCategorias() {
  const categorias = await api('/api/categorias');
  listaCategorias.innerHTML = categorias.map((c) => `
    <button type="button" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center" data-categoria="${c.id}">
      ${escapar(c.nome)}
      <span class="badge text-bg-secondary rounded-pill">${c.total_instrumentos}</span>
    </button>`).join('') || '<p class="text-secondary">Nenhuma categoria cadastrada.</p>';
}

// Consulta cruzada: GET /api/categorias/:id/instrumentos
listaCategorias.addEventListener('click', async (evento) => {
  const botao = evento.target.closest('[data-categoria]');
  if (!botao) return;
  listaCategorias.querySelectorAll('.active').forEach((b) => b.classList.remove('active'));
  botao.classList.add('active');

  try {
    const { categoria, instrumentos } = await api(`/api/categorias/${botao.dataset.categoria}/instrumentos`);
    resultado.innerHTML = `
      <h2 class="h4">${escapar(categoria.nome)}</h2>
      ${instrumentos.length ? `
        <div class="table-responsive">
          <table class="table align-middle mb-0">
            <thead><tr><th>Código</th><th>Instrumento</th><th>Categoria</th><th class="text-end">Preço</th><th class="text-end">Estoque</th></tr></thead>
            <tbody>
              ${instrumentos.map((i) => `
                <tr>
                  <td>${i.id}</td><td>${escapar(i.nome)}</td><td>${escapar(i.categoria)}</td>
                  <td class="text-end">${formatarPreco(i.preco)}</td><td class="text-end">${i.estoque}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <a class="btn btn-latao btn-sm mt-3" href="/instrumentos?categoria=${categoria.id}">Comprar desta categoria</a>`
      : '<p class="text-secondary mb-0">Ainda não há instrumentos nesta categoria.</p>'}`;
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
});

(async () => {
  try {
    await iniciarPagina('categorias');
    await carregarCategorias();
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
})();
