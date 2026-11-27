const form = document.getElementById('formLogin');

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  limparValidacao(form);

  const email = document.getElementById('email');
  const senha = document.getElementById('senha');
  let valido = true;

  if (!email.value.trim()) { marcarInvalido(email, 'Informe o e-mail.'); valido = false; }
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { marcarInvalido(email, 'E-mail em formato inválido.'); valido = false; }
  if (!senha.value) { marcarInvalido(senha, 'Informe a senha.'); valido = false; }
  if (!valido) return;

  const botao = document.getElementById('btnEntrar');
  botao.disabled = true;
  try {
    await api('/api/auth/login', { method: 'POST', body: { email: email.value.trim(), senha: senha.value } });
    location.href = '/';
  } catch (erro) {
    mostrarMensagem(erro.message, 'danger');
  } finally {
    botao.disabled = false;
  }
});
