const form = document.getElementById('formUsuario');
const c = {
  id: document.getElementById('usuId'),
  nome: document.getElementById('usuNome'),
  email: document.getElementById('usuEmail'),
  senha: document.getElementById('usuSenha'),
  tipo: document.getElementById('usuTipo')
};
let usuarioLogado;

async function carregarUsuarios() {
  const usuarios = await api('/api/usuarios');
  document.getElementById('tabelaUsuarios').innerHTML = usuarios.map((u) => `
    <tr>
      <td>${u.id}</td>
      <td>${escapar(u.nome)} ${u.id === usuarioLogado.id ? '<span class="badge text-bg-light">você</span>' : ''}</td>
      <td>${escapar(u.email)}</td>
      <td><span class="badge ${u.tipo === 'admin' ? 'text-bg-warning' : 'text-bg-secondary'}">${u.tipo === 'admin' ? 'Administrador' : 'Cliente'}</span></td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-primary" data-editar="${u.id}">Editar</button>
        <button class="btn btn-sm btn-outline-danger" data-excluir="${u.id}" data-nome="${escapar(u.nome)}"
          ${u.id === usuarioLogado.id ? 'disabled' : ''}>Excluir</button>
      </td>
    </tr>`).join('');
}

function limparForm() {
  form.reset();
  c.id.value = '';
  limparValidacao(form);
  document.getElementById('tituloFormUsuario').textContent = 'Novo usuário';
  document.getElementById('btnSalvarUsuario').textContent = 'Cadastrar usuário';
  document.getElementById('ajudaSenha').textContent = 'Mínimo de 6 caracteres.';
  document.getElementById('btnCancelarUsuario').classList.add('d-none');
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  limparValidacao(form);
  const editando = Boolean(c.id.value);
  let valido = true;

  if (!c.nome.value.trim()) { marcarInvalido(c.nome, 'O nome é obrigatório.'); valido = false; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.value.trim())) { marcarInvalido(c.email, 'Informe um e-mail válido.'); valido = false; }
  if ((!editando || c.senha.value) && c.senha.value.length < 6) {
    marcarInvalido(c.senha, 'A senha deve ter pelo menos 6 caracteres.'); valido = false;
  }
  if (!valido) return;

  const dados = { nome: c.nome.value.trim(), email: c.email.value.trim(), tipo: c.tipo.value };
  if (c.senha.value) dados.senha = c.senha.value;

  try {
    const resposta = editando
      ? await api(`/api/usuarios/${c.id.value}`, { method: 'PUT', body: dados })
      : await api('/api/usuarios', { method: 'POST', body: dados });
    mostrarMensagem(resposta.mensagem);
    limparForm();
    await carregarUsuarios();
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
});

document.getElementById('btnCancelarUsuario').addEventListener('click', limparForm);

document.getElementById('tabelaUsuarios').addEventListener('click', async (evento) => {
  const botao = evento.target.closest('button');
  if (!botao) return;
  try {
    if (botao.dataset.editar) {
      const u = await api(`/api/usuarios/${botao.dataset.editar}`);
      c.id.value = u.id;
      c.nome.value = u.nome;
      c.email.value = u.email;
      c.senha.value = '';
      c.tipo.value = u.tipo;
      document.getElementById('tituloFormUsuario').textContent = `Editar usuário ${u.id}`;
      document.getElementById('btnSalvarUsuario').textContent = 'Salvar alterações';
      document.getElementById('ajudaSenha').textContent = 'Deixe em branco para manter a senha atual.';
      document.getElementById('btnCancelarUsuario').classList.remove('d-none');
      c.nome.focus();
    }
    if (botao.dataset.excluir) {
      if (!confirm(`Excluir o usuário "${botao.dataset.nome}"?`)) return;
      const resposta = await api(`/api/usuarios/${botao.dataset.excluir}`, { method: 'DELETE' });
      mostrarMensagem(resposta.mensagem);
      await carregarUsuarios();
    }
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
});

(async () => {
  try {
    usuarioLogado = await iniciarPagina('usuarios');
    await carregarUsuarios();
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  }
})();
