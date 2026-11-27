const listaCategorias = document.getElementById('listaCategorias');
const resultado = document.getElementById('resultadoCruzado');

// Imagem representativa já existente para cada uma das cinco categorias.
const imagensCategoria = {
  acessorio: '/imagens/instrumentos/Acessorios/afinador.webp',
  acessorios: '/imagens/instrumentos/Acessorios/afinador.webp',
  cordas: '/imagens/instrumentos/Cordas/violao%20F400.jpg',
  percussao: '/imagens/instrumentos/Percussao/PHX.jpg',
  sopro: '/imagens/instrumentos/Sopro/YAS-875EX.jpg',
  teclas: '/imagens/instrumentos/Teclas/piano%20de%20cauda.png'
};

function chaveCategoria(nome) {
  return nome.trim().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}

function imagemDaCategoria(nome) {
  return imagensCategoria[chaveCategoria(nome)] || '';
}

async function carregarCategorias() {
  const categorias = await api('/api/categorias');

  listaCategorias.innerHTML = categorias.map((categoria) => {
    const imagem = imagemDaCategoria(categoria.nome);
    return `
      <button type="button"
        class="list-group-item list-group-item-action categoria-item d-flex align-items-center gap-3"
        data-categoria="${categoria.id}">
        ${imagem ? `<img class="categoria-miniatura" src="${imagem}" alt="">` : ''}
        <span class="flex-grow-1">${escapar(categoria.nome)}</span>
        <span class="badge text-bg-secondary rounded-pill">${categoria.total_instrumentos}</span>
      </button>`;
  }).join('') || '<p class="text-secondary">Nenhuma categoria cadastrada.</p>';
}

function mostrarInstrumentos(categoria, instrumentos) {
  const imagem = imagemDaCategoria(categoria.nome);
  const imagemCategoria = imagem
    ? `<img class="categoria-destaque-imagem" src="${imagem}" alt="Imagem representativa da categoria ${escapar(categoria.nome)}">`
    : '';

  resultado.innerHTML = `
    <div class="categoria-destaque mb-4">
      ${imagemCategoria}
      <div>
        <div class="small text-secondary">Categoria selecionada</div>
        <h2 class="h4 mb-0">${escapar(categoria.nome)}</h2>
      </div>
    </div>
    ${instrumentos.length ? `
      <div class="table-responsive">
        <table class="table align-middle mb-0">
          <thead>
            <tr><th>Instrumento</th><th class="text-end">Preço</th><th class="text-end">Estoque</th></tr>
          </thead>
          <tbody>
            ${instrumentos.map((instrumento) => `
              <tr>
                <td>${escapar(instrumento.nome)}</td>
                <td class="text-end">${formatarPreco(instrumento.preco)}</td>
                <td class="text-end">${instrumento.estoque}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <a class="btn btn-latao btn-sm mt-3" href="/instrumentos?categoria=${categoria.id}">Comprar desta categoria</a>`
      : '<p class="text-secondary mb-0">Ainda não há instrumentos nesta categoria.</p>'}`;
}

listaCategorias.addEventListener('click', async (evento) => {
  const botao = evento.target.closest('[data-categoria]');
  if (!botao) return;

  listaCategorias.querySelectorAll('.active').forEach((item) => item.classList.remove('active'));
  botao.classList.add('active');

  try {
    const dados = await api(`/api/categorias/${botao.dataset.categoria}/instrumentos`);
    mostrarInstrumentos(dados.categoria, dados.instrumentos);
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
