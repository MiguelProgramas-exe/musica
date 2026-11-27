// ================= INSTRUMENTOS =================
const formInst = document.getElementById('formInstrumento');
const campos = {
  id: document.getElementById('instId'),
  nome: document.getElementById('instNome'),
  preco: document.getElementById('instPreco'),
  estoque: document.getElementById('instEstoque'),
  categoria: document.getElementById('instCategoria')
};

async function carregarInstrumentos() {
  const instrumentos = await api('/api/instrumentos');
  document.getElementById('tabelaInstrumentos').innerHTML = instrumentos.map((i) => `
    <tr>
      <td>${i.id}</td>
      <td>${escapar(i.nome)}</td>
      <td>${escapar(i.categoria)}</td>
      <td class="text-end">${formatarPreco(i.preco)}</td>
      <td class="text-end">${i.estoque}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-primary" data-editar-inst="${i.id}">Editar</button>
        <button class="btn btn-sm btn-outline-danger" data-excluir-inst="${i.id}" data-nome="${escapar(i.nome)}">Excluir</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="6" class="text-secondary">Nenhum instrumento cadastrado.</td></tr>';
}

// Validação no FRONT-END (o back-end valida de novo)
function validarFormInstrumento() {
  limparValidacao(formInst);
  let valido = true;
  const nome = campos.nome.value.trim();
  if (!nome) { marcarInvalido(campos.nome, 'O nome é obrigatório.'); valido = false; }

  if (campos.preco.value === '') { marcarInvalido(campos.preco, 'Informe o preço.'); valido = false; }
  else if (Number(campos.preco.value) < 0) { marcarInvalido(campos.preco, 'O preço não pode ser negativo.'); valido = false; }

  const estoque = Number(campos.estoque.value);
  if (campos.estoque.value === '') { marcarInvalido(campos.estoque, 'Informe o estoque.'); valido = false; }
  else if (!Number.isInteger(estoque)) { marcarInvalido(campos.estoque, 'Use um número inteiro.'); valido = false; }
  else if (estoque < 0) { marcarInvalido(campos.estoque, 'O estoque não pode ser negativo.'); valido = false; }

  if (!campos.categoria.value) { marcarInvalido(campos.categoria, 'Selecione uma categoria.'); valido = false; }
  return valido;
}

function limparFormInstrumento() {
  formInst.reset();
  campos.id.value = '';
  limparValidacao(formInst);
  document.getElementById('tituloFormInstrumento').textContent = 'Novo instrumento';
  document.getElementById('btnSalvarInstrumento').textContent = 'Cadastrar instrumento';
  document.getElementById('btnCancelarInstrumento').classList.add('d-none');
}

formInst.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (!validarFormInstrumento()) return;

  const dados = {
    nome: campos.nome.value.trim(),
    preco: Number(campos.preco.value),
    estoque: Number(campos.estoque.value),
    categoria_id: Number(campos.categoria.value)
  };
  const id = campos.id.value;
  try {
    const resposta = id
      ? await api(`/api/instrumentos/${id}`, { method: 'PUT', body: dados })   // alterar
      : await api('/api/instrumentos', { method: 'POST', body: dados });       // cadastrar
    mostrarMensagem(resposta.mensagem);
    limparFormInstrumento();
    await Promise.all([carregarInstrumentos(), carregarCategorias()]);
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
});

document.getElementById('btnCancelarInstrumento').addEventListener('click', limparFormInstrumento);

// ================= CATEGORIAS =================
const formCat = document.getElementById('formCategoria');
const catId = document.getElementById('catId');
const catNome = document.getElementById('catNome');

async function carregarCategorias() {
  const categorias = await api('/api/categorias');
  document.getElementById('tabelaCategorias').innerHTML = categorias.map((c) => `
    <tr>
      <td>${c.id}</td>
      <td>${escapar(c.nome)}</td>
      <td class="text-end">${c.total_instrumentos}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-primary" data-editar-cat="${c.id}">Editar</button>
        <button class="btn btn-sm btn-outline-danger" data-excluir-cat="${c.id}" data-nome="${escapar(c.nome)}">Excluir</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="4" class="text-secondary">Nenhuma categoria cadastrada.</td></tr>';

  const selecionada = campos.categoria.value;
  campos.categoria.innerHTML = '<option value="">Selecione...</option>' +
    categorias.map((c) => `<option value="${c.id}">${escapar(c.nome)}</option>`).join('');
  campos.categoria.value = selecionada;
}

function limparFormCategoria() {
  formCat.reset();
  catId.value = '';
  limparValidacao(formCat);
  document.getElementById('tituloFormCategoria').textContent = 'Nova categoria';
  document.getElementById('btnSalvarCategoria').textContent = 'Cadastrar categoria';
  document.getElementById('btnCancelarCategoria').classList.add('d-none');
}

formCat.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  limparValidacao(formCat);
  const nome = catNome.value.trim();
  if (!nome) { marcarInvalido(catNome, 'O nome é obrigatório.'); return; }
  if (nome.length > 50) { marcarInvalido(catNome, 'Máximo de 50 caracteres.'); return; }

  const id = catId.value;
  try {
    const resposta = id
      ? await api(`/api/categorias/${id}`, { method: 'PUT', body: { nome } })
      : await api('/api/categorias', { method: 'POST', body: { nome } });
    mostrarMensagem(resposta.mensagem);
    limparFormCategoria();
    await Promise.all([carregarCategorias(), carregarInstrumentos()]);
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
});

document.getElementById('btnCancelarCategoria').addEventListener('click', limparFormCategoria);

// ================= BOTÕES DAS TABELAS =================
document.addEventListener('click', async (evento) => {
  const alvo = evento.target.closest('button');
  if (!alvo) return;
  const d = alvo.dataset;

  try {
    if (d.editarInst) {
      // Busca os dados ATUAIS no banco: GET /api/instrumentos/:id
      const i = await api(`/api/instrumentos/${d.editarInst}`);
      campos.id.value = i.id;
      campos.nome.value = i.nome;
      campos.preco.value = i.preco;
      campos.estoque.value = i.estoque;
      campos.categoria.value = i.categoria_id;
      document.getElementById('tituloFormInstrumento').textContent = `Editar instrumento ${i.id}`;
      document.getElementById('btnSalvarInstrumento').textContent = 'Salvar alterações';
      document.getElementById('btnCancelarInstrumento').classList.remove('d-none');
      campos.nome.focus();
    }

    if (d.excluirInst) {
      if (!confirm(`Excluir o instrumento "${d.nome}"? Essa ação não pode ser desfeita.`)) return;
      const resposta = await api(`/api/instrumentos/${d.excluirInst}`, { method: 'DELETE' });
      mostrarMensagem(resposta.mensagem);
      if (campos.id.value === d.excluirInst) limparFormInstrumento();
      await Promise.all([carregarInstrumentos(), carregarCategorias()]);
    }

    if (d.editarCat) {
      const c = await api(`/api/categorias/${d.editarCat}`);
      catId.value = c.id;
      catNome.value = c.nome;
      document.getElementById('tituloFormCategoria').textContent = `Editar categoria ${c.id}`;
      document.getElementById('btnSalvarCategoria').textContent = 'Salvar alterações';
      document.getElementById('btnCancelarCategoria').classList.remove('d-none');
      catNome.focus();
    }

    if (d.excluirCat) {
      if (!confirm(`Excluir a categoria "${d.nome}"?`)) return;
      const resposta = await api(`/api/categorias/${d.excluirCat}`, { method: 'DELETE' });
      mostrarMensagem(resposta.mensagem);
      if (catId.value === d.excluirCat) limparFormCategoria();
      await carregarCategorias();
    }
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
});

(async () => {
  try {
    await iniciarPagina('produtos');
    await carregarCategorias();
    await carregarInstrumentos();
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
})();
