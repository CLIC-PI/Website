(function () {
  const form = document.querySelector('#form-usuario-editar');
  const nome = form.querySelector('#edit-nome');
  const email = form.querySelector('#edit-email');
  const perfil = form.querySelector('#edit-perfil');
  const status = form.querySelector('#edit-status');
  const corpo = form.querySelector('tbody');
  const id = Number(new URLSearchParams(location.search).get('id'));
  const d = CLIC.dados.lerDados();
  const usuario = id ? d.usuarios.find(u => u.id === id) : d.usuarios[0];
  if (!usuario) { location.replace('usuarios.html'); return; }
  const { telas, acoes, regra, padrao } = CLIC.permissoes;
  function desenhar(pessoa) {
    corpo.replaceChildren();
    for (const tela of telas) {
      const r = regra(pessoa, tela);
      const tr = corpo.insertRow();
      tr.insertCell().textContent = tela;
      const checks = acoes.map(acao => {
        const c = document.createElement('input');
        c.className = 'perm-check';
        c.type = 'checkbox';
        c.name = acao;
        c.checked = r[acao];
        c.setAttribute('aria-label', tela + ' — ' + acao);
        tr.insertCell().append(c);
        return c;
      });
      const escopo = tr.insertCell();
      function sincronizar() {
        for (const c of checks.slice(1)) {
          c.disabled = !checks[0].checked;
          if (c.disabled) c.checked = false;
        }
        const pad = padrao(pessoa.perfil, tela).escopo;
        escopo.textContent = !checks[0].checked ? 'Sem acesso' : pad === 'Sem acesso' ? 'Todos' : pad;
      }
      sincronizar();
      checks[0].onchange = sincronizar;
    }
  }
  nome.value = usuario.nome;
  email.value = usuario.email;
  perfil.value = usuario.perfil;
  status.value = usuario.status;
  desenhar(usuario);
  perfil.onchange = () => desenhar({ perfil: perfil.value });
  form.onsubmit = e => {
    e.preventDefault();
    if (CLIC.sessao.pode && !CLIC.sessao.pode('Usuários e perfis', 'editar')) return;
    const dados = CLIC.dados.lerDados();
    const alvo = dados.usuarios.find(u => u.id === usuario.id);
    if (!alvo) { location.replace('usuarios.html'); return; }
    if (!nome.value.trim() || dados.usuarios.some(u => u.id !== alvo.id && u.email.toLowerCase() === email.value.trim().toLowerCase())) {
      CLIC.toast('Confira o nome e informe um e-mail exclusivo.', 'erro');
      return;
    }
    const nomeAnterior = alvo.nome;
    Object.assign(alvo, { nome: nome.value.trim(), email: email.value.trim().toLowerCase(), perfil: perfil.value, status: status.value, permissoes: {} });
    for (const tr of corpo.rows) {
      const valores = Object.fromEntries(Array.from(tr.querySelectorAll('input'), c => [c.name, c.checked]));
      alvo.permissoes[tr.cells[0].textContent] = { ...valores, escopo: tr.lastElementChild.textContent };
    }
    if (nomeAnterior !== alvo.nome) {
      for (const item of [...dados.registrosHoras, ...dados.reembolsos]) {
        if (item.colaborador === nomeAnterior) item.colaborador = alvo.nome;
      }
      for (const p of dados.projetos) if (p.responsavel === nomeAnterior) p.responsavel = alvo.nome;
    }
    CLIC.dados.salvarDados(dados);
    location.href = 'usuarios.html';
  };
})();