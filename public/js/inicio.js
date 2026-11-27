(async () => {
  try {
    const usuario = await iniciarPagina('inicio');
    document.getElementById('boasVindas').textContent = `Olá, ${usuario.nome}!`;

    const [instrumentos, categorias] = await Promise.all([api('/api/instrumentos'), api('/api/categorias')]);
    document.getElementById('totalInstrumentos').textContent = instrumentos.length;
    document.getElementById('totalCategorias').textContent = categorias.length;
    document.getElementById('totalEstoque').textContent = instrumentos.reduce((soma, i) => soma + i.estoque, 0);

    const novidades = [...instrumentos].sort((a, b) => b.id - a.id).slice(0, 4);
    document.getElementById('destaques').innerHTML = novidades.map((i) => `
      <div class="col-sm-6">
        <div class="instrumento p-3 h-100">
          <div class="small text-secondary">${escapar(i.categoria)}</div>
          <div class="fw-semibold">${escapar(i.nome)}</div>
          <div class="preco">${formatarPreco(i.preco)}</div>
        </div>
      </div>`).join('') || '<p class="text-secondary">Nenhum instrumento cadastrado ainda.</p>';

    if (usuario.tipo === 'admin') {
      const baixo = instrumentos.filter((i) => i.estoque <= 2);
      document.getElementById('estoqueBaixo').innerHTML = baixo.map((i) => `
        <li class="d-flex justify-content-between py-1 border-bottom">
          <span>${escapar(i.nome)}</span>
          <span class="badge ${i.estoque === 0 ? 'text-bg-danger' : 'text-bg-warning'}">${i.estoque}</span>
        </li>`).join('') || '<li class="text-secondary">Tudo com estoque confortável.</li>';
    }
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
})();
