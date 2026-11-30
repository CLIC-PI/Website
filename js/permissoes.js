(function () {
  const telas = ['Dashboard', 'Financeiro', 'Projetos', 'Horas', 'Reembolso', 'Usuários e perfis', 'Plano de contas', 'Tomador / prestador'];
  const acoes = ['ver', 'incluir', 'editar', 'excluir', 'aprovar'];
  const gestor = {
    Dashboard: ['ver'], Financeiro: ['ver', 'incluir'], Projetos: ['ver', 'incluir', 'editar'],
    Horas: ['ver', 'incluir', 'editar'], Reembolso: ['ver', 'incluir', 'editar', 'aprovar'],
    'Usuários e perfis': ['ver'],
    'Tomador / prestador': ['ver', 'incluir', 'editar']
  };
  const funcionario = { Projetos: ['ver'], Horas: ['ver', 'incluir', 'editar'], Reembolso: ['ver', 'incluir', 'editar'] };
  function padrao(perfil, tela) {
    let permitidas = [];
    let escopo = 'Sem acesso';
    if (perfil === 'Administrador' && telas.includes(tela)) {
      permitidas = tela === 'Dashboard' ? ['ver'] : acoes.filter(acao => acao !== 'aprovar' || tela === 'Reembolso');
      escopo = 'Todos';
    } else if (perfil === 'Gestor' && gestor[tela]) {
      permitidas = gestor[tela];
      escopo = ['Tomador / prestador', 'Usuários e perfis'].includes(tela) ? 'Todos' : 'Dos seus projetos';
    } else if (perfil === 'Funcionário' && funcionario[tela]) {
      permitidas = funcionario[tela];
      escopo = { Projetos: 'Só os que participa', Horas: 'Só as próprias', Reembolso: 'Só os próprios' }[tela];
    }
    return { ...Object.fromEntries(acoes.map(acao => [acao, permitidas.includes(acao)])), escopo };
  }
  function regra(usuario, tela) {
    return { ...padrao(usuario?.perfil, tela), ...usuario?.permissoes?.[tela] };
  }
  window.CLIC = window.CLIC || {};
  CLIC.permissoes = { telas, acoes, padrao, regra };
})();