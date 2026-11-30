/* Navegação dos módulos e suas telas auxiliares. */
(() => {
  'use strict';
  const sessao = CLIC.sessao;
  const usuario = sessao.ler();
  const pagina = location.pathname.split('/').pop();
  if (!usuario) {
    location.replace(pagina === 'usuarios.html' ? 'entrar.html?destino=usuarios' : 'entrar.html');
    return;
  }
  const funcionario = usuario.perfil === 'Funcionário';
  const grupos = [
    ['Dashboard', [
      ['Financeiro', 'dashboard-financeiro.html'], ['Projetos', 'dashboard-projetos.html'],
      ['Horas', 'dashboard-horas.html'], ['Reembolso', 'dashboard-reembolso.html']
    ]],
    ['Financeiro', [
      ['Controle financeiro', 'financeiro.html'], ['Plano de contas', 'plano-contas.html', 'Plano de contas'],
      ['Tomadores e prestadores', 'prestadores.html', 'Tomador / prestador']
    ]],
    ['Projetos', [['Projetos', 'projetos.html'], ['Novo projeto', 'projeto-novo.html', 'Projetos', 'incluir']]],
    ['Horas', [
      ['Registro de horas', funcionario ? 'horas-funcionario.html' : 'horas.html'],
      ...(!funcionario ? [['Calendário', 'horas-calendario.html'], ['Horas por usuário', 'horas-usuario.html']] : [])
    ]],
    ['Reembolso', [
      ['Reembolsos', 'reembolsos.html'], ['Aprovação', 'reembolso-aprovacao.html', 'Reembolso', 'aprovar']
    ]],
    ['Usuários', [
      ['Usuários e perfis', 'usuarios.html', 'Usuários e perfis'],
      ['Custo por hora', 'custo-hora.html', 'Usuários e perfis', 'editar']
    ]]
  ];
  const sidebar = document.querySelector('.clic-sidebar');
  const main = document.querySelector('.clic-app__main');
  if (!sidebar || !main) return;
  let permitida = false;
  let destino;
  grupos.forEach(([nome, rotas]) => {
    const links = rotas.filter(([, , tela = nome, acao = 'ver']) =>
      sessao.pode(tela, 'ver') && sessao.pode(tela, acao));
    destino ||= links[0]?.[1];
    const ativa = links.some(([, url]) => url === pagina) ||
      (nome === 'Projetos' && pagina === 'projeto-novo.html' && new URLSearchParams(location.search).has('id') && sessao.pode('Projetos','editar')) ||
      (nome === 'Usuários' && pagina === 'usuario-editar.html' && sessao.pode('Usuários e perfis', 'editar')) ||
      (nome === 'Horas' && !funcionario && pagina === 'horas-funcionario.html' && links.length > 0);
    permitida ||= ativa;
    let link = [...sidebar.querySelectorAll('.clic-menu-btn')].find(el => el.textContent.trim() === nome);
    if (!links.length) { link?.remove(); return; }
    if (!link) {
      link = document.createElement('a');
      link.className = 'clic-menu-btn';
      link.textContent = nome;
      sidebar.querySelector('nav').append(link);
    }
    link.href = links[0][1];
    link.classList.toggle('ativo', !!ativa);
    if (pagina === links[0][1]) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    if (links.length < 2) return;
    const grupo = document.createElement('div');
    grupo.className = 'modulo-nav';
    link.before(grupo);
    grupo.append(link);
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'modulo-expandir';
    botao.setAttribute('aria-label', 'Opções de ' + nome);
    botao.textContent = '⌄';
    const lista = document.createElement('div');
    lista.className = 'modulo-links';
    lista.id = 'submenu-' + grupos.findIndex(item => item[0] === nome);
    lista.hidden = true;
    botao.setAttribute('aria-expanded', 'false');
    botao.setAttribute('aria-controls', lista.id);
    botao.addEventListener('click', () => {
      lista.hidden = !lista.hidden;
      botao.setAttribute('aria-expanded', String(!lista.hidden));
    });
    links.forEach(([rotulo, url]) => {
      const a = document.createElement('a');
      a.href = url;
      a.textContent = rotulo;
      if (url === pagina) a.setAttribute('aria-current', 'page');
      lista.append(a);
    });
    grupo.append(botao, lista);
  });
  if (!permitida && pagina !== 'em-construcao.html') {
    if (destino) location.replace(destino);
    else {
      main.replaceChildren();
      const aviso = document.createElement('p');
      aviso.textContent = 'Seu perfil está sem acesso aos módulos. Entre em contato com o administrador.';
      main.append(aviso);
    }
  }
  const abrir = document.createElement('button');
  abrir.className = 'abrir-nav';
  abrir.type = 'button';
  abrir.textContent = '☰  Menu';
  abrir.setAttribute('aria-controls', sidebar.id || (sidebar.id = 'sidebar'));
  main.prepend(abrir);
  function alternar(aberta) {
    sidebar.classList.toggle('aberta', aberta);
    abrir.setAttribute('aria-expanded', String(aberta));
  }
  alternar(false);
  abrir.addEventListener('click', () => {
    alternar(!sidebar.classList.contains('aberta'));
    if (sidebar.classList.contains('aberta')) sidebar.querySelector('a')?.focus();
  });
  document.addEventListener('click', e => {
    if (!sidebar.contains(e.target) && !abrir.contains(e.target)) alternar(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sidebar.classList.contains('aberta')) {
      alternar(false);
      abrir.focus();
    }
  });
  document.querySelectorAll('[data-sair]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    sessao.limpar();
    sessionStorage.setItem('clic.aviso', 'Você saiu da sua conta.');
    location.href = 'entrar.html';
  }));
})();
