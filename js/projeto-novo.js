(() => {
  'use strict';
  const form = document.getElementById('form-projeto');
  const campos = form.elements;
  const { ler } = CLIC.cadastrosFinanceiros;
  const dados = ler();
  const parametro = new URLSearchParams(location.search).get('id');
  const projeto = CLIC.sessao.projetos('Projetos', dados).find(p => String(p.id) === parametro);
  if ((parametro && !projeto) || !CLIC.sessao.pode('Projetos', projeto ? 'editar' : 'incluir')) {
    location.replace('projetos.html');
    return;
  }
  const equipe = new Set(projeto?.equipe || []);
  const ativos = dados.usuarios.filter(u => u.status === 'Ativo' || equipe.has(u.id));
  campos.clienteId.add(new Option('Selecione', ''));
  dados.parceiros.filter(p => p.tipo === 'Tomador' && (p.status === 'Ativo' || p.id === projeto?.clienteId))
    .forEach(p => campos.clienteId.add(new Option(p.nome, p.id)));
  dados.usuarios.filter(u => (u.status === 'Ativo' && u.perfil !== 'Funcionário') || u.nome === projeto?.responsavel)
    .forEach(u => campos.responsavel.add(new Option(u.nome, u.nome)));
  if (projeto && ![...campos.responsavel.options].some(o => o.value === projeto.responsavel)) {
    campos.responsavel.add(new Option(projeto.responsavel, projeto.responsavel));
  }
  if (!projeto) campos.responsavel.value = CLIC.sessao.ler().nome;
  campos.inicio.value = CLIC.fmt.isoDeHoje();
  if (projeto) {
    document.title = 'Editar projeto — CLIC';
    document.querySelectorAll('[data-titulo]').forEach(el => { el.textContent = 'Editar projeto'; });
    Object.entries(projeto).forEach(([key, value]) => { if (campos[key]) campos[key].value = value ?? ''; });
  }

  const moeda = CLIC.fmt.moeda;
  const valorHora = usuario => CLIC.custos.valor(dados, usuario.id, campos.inicio.value || CLIC.fmt.isoDeHoje());
  const total = () => Number(campos.maoDeObra.value) + Number(campos.custosDiretos.value) + Number(campos.reembolsosPrevistos.value);
  function orcamento() {
    const media = equipe.size ? ativos.filter(u => equipe.has(u.id)).reduce((s, u) => s + valorHora(u), 0) / equipe.size : dados.valorHora;
    document.querySelector('#orcamento').textContent = moeda(total());
    document.querySelector('#horas-previstas').textContent = 'Horas previstas: ' +
      Math.round(media > 0 ? Number(campos.maoDeObra.value) / media : 0) + 'h · valor médio ' + moeda(media) + '/h';
  }

  function membros() {
    const lista = document.getElementById('membros');
    const escolhas = document.getElementById('participantes');
    lista.replaceChildren();
    escolhas.replaceChildren();
    for (const usuario of ativos) {
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = equipe.has(usuario.id);
      check.addEventListener('change', () => {
        if (check.checked) equipe.add(usuario.id);
        else equipe.delete(usuario.id);
        membros();
      });
      label.append(check, ' ' + usuario.nome);
      escolhas.append(label);
      if (!equipe.has(usuario.id)) continue;
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.title = 'Remover ' + usuario.nome;
      botao.setAttribute('aria-label', botao.title);
      const avatar = document.createElement('span');
      avatar.className = 'gestao-avatar';
      avatar.textContent = usuario.nome.split(/\s+/).filter(Boolean).map(n => n[0]).filter((_,i,a) => i === 0 || i === a.length - 1).join('');
      const texto = document.createElement('span');
      texto.textContent = usuario.nome;
      const custo = document.createElement('small');
      custo.textContent = usuario.perfil + ' · ' + moeda(valorHora(usuario)) + '/h';
      texto.append(custo);
      botao.append(avatar, texto);
      botao.addEventListener('click', () => { equipe.delete(usuario.id); membros(); });
      lista.append(botao);
    }
    orcamento();
  }
  membros();
  form.addEventListener('input', () => {
    campos.fim.min = campos.inicio.value;
    campos.nome.setCustomValidity('');
    orcamento();
  });
  campos.inicio.addEventListener('change', membros);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!CLIC.sessao.pode('Projetos', projeto ? 'editar' : 'incluir')) return;
    if (!campos.nome.value.trim()) {
      campos.nome.setCustomValidity('Informe o nome do projeto.');
      campos.nome.reportValidity();
      return;
    }
    campos.fim.min = campos.inicio.value;
    if (!form.reportValidity()) return;
    const atuais = ler();
    const item = {
      ...projeto, criadorId: projeto?.criadorId ?? CLIC.sessao.ler().id, id: projeto?.id ?? Date.now(), nome: campos.nome.value.trim(), cc: campos.cc.value,
      tipo: campos.tipo.value, responsavel: campos.responsavel.value, status: campos.status.value,
      clienteId: Number(campos.clienteId.value) || null, inicio: campos.inicio.value, fim: campos.fim.value || null,
      descricao: campos.descricao.value.trim(), maoDeObra: Number(campos.maoDeObra.value),
      custosDiretos: Number(campos.custosDiretos.value), reembolsosPrevistos: Number(campos.reembolsosPrevistos.value),
      orcamento: total(), equipe: [...equipe]
    };
    if (projeto) {
      const index = atuais.projetos.findIndex(p => p.id === projeto.id);
      if (index < 0) return;
      atuais.projetos[index] = item;
    } else atuais.projetos.unshift(item);
    CLIC.dados.salvarDados(atuais);
    CLIC.tabela.limparSalvos('projetos');
    sessionStorage.setItem('clic.aviso', 'Projeto salvo.');
    location.assign('projetos.html');
  });
})();
