/* Indicadores mensais dos módulos financeiro, projetos e horas. */
(() => {
  'use strict';
  const seletor = document.getElementById('periodo-dashboard');
  if (!seletor) return;
  const { dados, fmt, charts, sessao } = CLIC;
  const base = dados.lerDados();
  const projetosVisiveis = sessao.projetos('Dashboard', base);
  const usuario = sessao.ler();
  const escopo = CLIC.permissoes.regra(base.usuarios.find(u => u.email === usuario.email) || usuario, 'Dashboard').escopo;
  function visivel(l) {
    return escopo === 'Todos' || projetosVisiveis.some(p => l.projetoId ? p.id === l.projetoId :
      (p.nome === l.projeto && (l.cc === p.cc || !base.projetos.some(pr => pr.cc === l.cc))));
  }
  const financeiros = base.lancamentosFinanceiros.filter(visivel);
  const horas = base.registrosHoras.filter(visivel);
  const calendario = new Set(['2026-10', new Date().toLocaleDateString('sv-SE').slice(0, 7)]);
  [...financeiros, ...horas, ...projetosVisiveis].forEach(x => {
    const data = x.data || x.inicio;
    if (data) calendario.add(data.slice(0, 7));
  });
  for (const mes of [...calendario].sort().reverse()) {
    const [ano, num] = mes.split('-');
    const nome = new Date(+ano, +num - 1, 15).toLocaleString('pt-BR', {month:'short'}).replace('.', '');
    seletor.add(new Option('Período: ' + nome + '/' + ano, mes));
  }
  seletor.value = '2026-10';
  const porId = id => document.getElementById(id);
  const soma = (lista, campo) => lista.reduce((s, x) => s + Number(x[campo] || 0), 0);
  const cores = ['#0C3C67', '#4F76A0', '#FFB703', '#8ECAE6'];
  function agrupar(lista, chave, valor) {
    const mapa = new Map();
    lista.forEach(x => { const k = chave(x); mapa.set(k, (mapa.get(k) || 0) + valor(x)); });
    return [...mapa].map(([rotulo, valor]) => ({rotulo, valor})).sort((a,b) => b.valor - a.valor);
  }
  function indicadores(id, valores, notas) {
    const cartoes = porId(id).querySelectorAll('.clic-kpi');
    cartoes.forEach((c,i) => {
      c.querySelector('.clic-kpi__valor').textContent = valores[i];
      c.querySelector('.clic-kpi__nota').textContent = notas[i];
    });
  }
  function rosquinha(id, grupos, titulo) {
    const el = porId(id), legenda = el.nextElementSibling;
    const total = soma(grupos, 'valor');
    el.replaceChildren(); legenda.replaceChildren();
    if (!total) { el.textContent = 'Sem lançamentos no período.'; return; }
    const fatias = grupos.filter(g => g.valor > 0).map((g,i) => {
      const item = document.createElement('div');
      item.className = 'dash-legenda__item';
      item.innerHTML = '<i class="dash-legenda__cor"></i><div><p class="dash-legenda__nome"></p><p class="dash-legenda__valor"></p></div>';
      const cor = cores[i % cores.length], pct = Math.round(g.valor / total * 100);
      item.firstChild.style.background = cor;
      item.querySelector('.dash-legenda__nome').textContent = g.rotulo;
      item.querySelector('.dash-legenda__valor').textContent = fmt.moeda(g.valor) + ' · ' + pct + '%';
      legenda.append(item);
      return {rotulo:g.rotulo, pct, cor};
    });
    charts.donut(el, fatias, new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL',notation:'compact'}).format(total), titulo);
  }
  function financeiro(mes) {
    const registros = financeiros.filter(l => l.data.startsWith(mes));
    const entradas = registros.filter(l => l.tipo === 'Entrada');
    const saidas = registros.filter(l => l.tipo === 'Saída');
    const hoje = new Date().toLocaleDateString('sv-SE');
    const atraso = l => l.data < hoje && (l.tipo === 'Entrada' ? (l.recebido ?? l.pago) === false : l.pago === false);
    const receber = entradas.filter(atraso), pagar = saidas.filter(atraso);
    function nota(lista) {
      if (!lista.length) return 'Nenhum lançamento em atraso';
      const dia = lista.map(l=>l.data).sort()[0].split('-');
      return lista.length + (lista.length === 1 ? ' lançamento' : ' lançamentos') + ' · desde ' + dia[2] + '/' + dia[1];
    }
    indicadores('kpi-dash-fin', [fmt.moeda(soma(receber,'valor')), fmt.moeda(soma(pagar,'valor')), fmt.moeda(dados.resumoFinanceiro(registros).saldo)],
      [nota(receber), nota(pagar), 'Entradas − saídas']);
    rosquinha('donut-receitas', agrupar(entradas, l=>l.categoria, l=>l.valor), 'receitas');
    rosquinha('donut-despesas', agrupar(saidas, l=>l.categoria, l=>l.valor), 'despesas');
    const barras = Array.from({length:6}, (_,i) => {
      const [ano, num] = mes.split('-').map(Number);
      const dt = new Date(ano,num-6+i,15);
      const chave = dt.toLocaleDateString('sv-SE').slice(0,7);
      const resumo = dados.resumoFinanceiro(financeiros.filter(l=>l.data.startsWith(chave)));
      return { rotulo:dt.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}).replace('. de ','/'), receitas:resumo.entradas, despesas:resumo.saidas };
    });
    charts.barrasAgrupadas(porId('barras-periodo'), barras);
  }
  function dashboardHoras(mes) {
    const lista = horas.filter(l=>l.data.startsWith(mes));
    const duracao = l => fmt.duracaoEntre(l.inicio,l.fim);
    const grupos = agrupar(lista, l=>l.projeto + ' · ' + l.cc, duracao);
    const custo = lista.reduce((s,l)=>s+duracao(l)*CLIC.custos.valor(base,l.colaborador,l.data),0);
    const painel = document.querySelector('.dash-pendencias');
    const pendencias = (mes === '2026-10' ? [['Lucas Willian',4.5],['Matheus Prudente',6],['Luccas Matheus',2]] : [])
      .filter(([nome])=>escopo === 'Todos' || horas.some(l=>l.colaborador === nome));
    painel.replaceChildren();
    for (const [nome,h] of pendencias) {
      const linha = document.createElement('div'); linha.className='dash-pendencia';
      const rotulo = document.createElement('span'), valor=document.createElement('b');
      rotulo.textContent=nome; valor.textContent=fmt.horas(h); linha.append(rotulo,valor); painel.append(linha);
    }
    if (!pendencias.length) painel.textContent='Sem pendências no período.';
    indicadores('kpi-dash-horas',[fmt.horas(soma(grupos,'valor')),fmt.horas(pendencias.reduce((s,p)=>s+p[1],0)),fmt.moeda(custo)],
      [new Set(lista.map(l=>l.cc)).size+' centros de custo',pendencias.length+' colaboradores com pendência','horas × valor/hora']);
    const el=porId('barras-projetos-horas'); el.replaceChildren();
    if (grupos.length) charts.barrasHorizontais(el,grupos);
    else el.textContent='Sem registros de horas no período.';
  }
  // Saldos de abertura do relatório demonstrativo de outubro no Figma.
  const abertura = [
    [30000,18400,30000], [22000,23300,25000], [60000,31250,45000],
    [25000,19500,12000], [10000,6700,0], [23000,14100,0]
  ];
  function projetos(mes) {
    const lista = projetosVisiveis.filter(p => p.id >= 1 && p.id <= 6 ? mes >= '2026-10' : !p.inicio || p.inicio.slice(0,7) <= mes);
    const linhas = lista.map(p => {
      const [orcamento, custo, receita] = abertura[p.id-1] || [0,0,0];
      const lancamentos = financeiros.filter(l=>l.projetoId === p.id && l.data.slice(0,7) <= mes);
      const movimentos = dados.resumoFinanceiro(lancamentos);
      return {p, orcamento:p.orcamento ?? orcamento, custo:custo+movimentos.saidas, receita: (mes === '2026-10' ? receita : 0) + soma(lancamentos.filter(l=>l.tipo==='Entrada' && l.data.startsWith(mes)),'valor')};
    });
    const ativos=lista.filter(p=>p.status==='Ativo'), inativos=lista.length-ativos.length;
    indicadores('kpi-projetos',[ativos.length,inativos,lista.length],['de '+lista.length+' projetos','projetos encerrados',new Set(ativos.map(p=>p.cc)).size+' centros de custo ativos']);
    rosquinha('receitas-projetos',agrupar(linhas,x=>x.p.tipo,x=>x.receita),'faturado');
    const orcamento=soma(linhas,'orcamento'), custo=soma(linhas,'custo'), perc=orcamento ? Math.round(100*custo/orcamento) : 0;
    porId('orcado').textContent=fmt.moeda(orcamento);porId('realizado').textContent=fmt.moeda(custo);
    porId('barra-orcado').value=orcamento?100:0;porId('barra-realizado').value=Math.min(100,perc);
    porId('saldo-projetos').textContent='Saldo disponível: '+fmt.moeda(orcamento-custo)+' · '+perc+'% do orçamento consumido';
    const tabela=porId('situacao-projetos'); tabela.replaceChildren();
    linhas.forEach(({p,orcamento,custo})=>{
      const tr=tabela.insertRow();
      [p.cc,p.nome,p.tipo,p.responsavel,p.status,fmt.moeda(orcamento-custo)].forEach(v=>tr.insertCell().textContent=v);
    });
    if (!linhas.length) {const td=tabela.insertRow().insertCell();td.colSpan=6;td.textContent='Nenhum projeto no período.';}
  }
  function atualizar() {
    if (porId('kpi-projetos')) projetos(seletor.value);
    if (porId('kpi-dash-horas')) dashboardHoras(seletor.value);
    if (porId('kpi-dash-fin')) financeiro(seletor.value);
  }
  seletor.addEventListener('change',atualizar);
  atualizar();
})();
