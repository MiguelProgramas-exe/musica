let admin = false;
const detalhe = document.getElementById('detalhePedido');

async function carregarPedidos() {
  const pedidos = await api('/api/pedidos');
  document.getElementById('tabelaPedidos').innerHTML = pedidos.map((p) => `
    <tr>
      <td>${p.id}</td>
      <td>${formatarData(p.data_pedido)}</td>
      ${admin ? `<td>${escapar(p.cliente)}</td>` : ''}
      <td class="text-end">${p.itens}</td>
      <td class="text-end">${formatarPreco(p.total)}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-primary" data-ver="${p.id}">Ver itens</button>
        ${admin ? `<button class="btn btn-sm btn-outline-danger" data-cancelar="${p.id}">Cancelar</button>` : ''}
      </td>
    </tr>`).join('') || `<tr><td colspan="6" class="text-secondary">Nenhum pedido ainda. <a href="/instrumentos">Ver instrumentos</a></td></tr>`;
}

document.getElementById('tabelaPedidos').addEventListener('click', async (evento) => {
  const botao = evento.target.closest('button');
  if (!botao) return;
  try {
    if (botao.dataset.ver) {
      const p = await api(`/api/pedidos/${botao.dataset.ver}`);
      const total = p.itens.reduce((s, i) => s + i.quantidade * i.preco_unitario, 0);
      detalhe.innerHTML = `
        <h2 class="h5">Pedido ${p.id}</h2>
        <p class="text-secondary small">${escapar(p.cliente)} · ${formatarData(p.data_pedido)}</p>
        <ul class="list-unstyled">
          ${p.itens.map((i) => `
            <li class="d-flex justify-content-between border-bottom py-2">
              <span>${i.quantidade}× ${escapar(i.nome)}<br><small class="text-secondary">${escapar(i.categoria)}</small></span>
              <span>${formatarPreco(i.quantidade * i.preco_unitario)}</span>
            </li>`).join('')}
        </ul>
        <div class="d-flex justify-content-between fw-semibold"><span>Total</span><span>${formatarPreco(total)}</span></div>`;
    }
    if (botao.dataset.cancelar) {
      if (!confirm(`Cancelar o pedido ${botao.dataset.cancelar}? Os itens voltam para o estoque.`)) return;
      const resposta = await api(`/api/pedidos/${botao.dataset.cancelar}`, { method: 'DELETE' });
      mostrarMensagem(resposta.mensagem);
      detalhe.innerHTML = '<p class="text-secondary mb-0">Nenhum pedido selecionado.</p>';
      await carregarPedidos();
    }
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
});

(async () => {
  try {
    const usuario = await iniciarPagina('pedidos');
    admin = usuario.tipo === 'admin';
    document.getElementById('tituloPedidos').textContent = admin ? 'Pedidos' : 'Meus pedidos';
    await carregarPedidos();
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
})();
