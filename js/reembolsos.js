/* Reembolsos compartilham a base local dos demais módulos. */
(() => {
  'use strict';

  const {dados, sessao, fmt} = CLIC;
  const usuario = sessao.exigirSessao();
  if (!usuario) return;
  const el = id => document.getElementById(id);
  const painel = !!el('barras-reembolso');
  const aprovacao = !!el('aprovar');
  const pode = acao => sessao.pode ? sessao.pode('Reembolso', acao) :
    acao === 'aprovar' ? ['Administrador', 'Gestor'].includes(usuario.perfil) : true;
  if (aprovacao && !pode('aprovar')) {
    location.replace('reembolsos.html');
    return;
  }

  const estados = ['Pendente', 'Aprovado', 'Recusado'];
  const cores = {Pendente: 'aviso', Aprovado: 'sucesso', Recusado: 'perigo'};
  const selecionados = new Set();
  const soma = lista => lista.reduce((total, item) => total + item.valor, 0);
  const dono = pedido => pedido.email ? pedido.email === usuario.email : pedido.colaborador === usuario.nome;
  const gravar = base => localStorage.setItem(dados.CHAVE, JSON.stringify(base));
  const totalTexto = (quantidade, singular, plural) => quantidade + ' ' + (quantidade === 1 ? singular : plural);
  const mes = data => data.slice(0, 7);
  const formatarMes = valor => new Intl.DateTimeFormat('pt-BR', {month:'short', year:'numeric'})
    .format(new Date(valor + '-15T12:00:00')).replace('. de ', '/').replace(' de ', '/');
  const elemento = (tag, texto, classe) => {
    const item = document.createElement(tag);
    if (texto != null) item.textContent = texto;
    if (classe) item.className = classe;
    return item;
  };

  function incluirExemplos() {
    const base = dados.lerDados();
    if (base.reembolsosOutubro) return;
    const itens = [
      ['08','Lucas Willian','Táxi até o cliente','26126',85,'Pendente'],
      ['14','Lucas Willian','Almoço com cliente','26131',142,'Aprovado'],
      ['16','Lucas Willian','Combustível - visita à obra','24014',255,'Aprovado'],
      ['20','Lucas Willian','Hospedagem em viagem','25102',255,'Pendente'],
      ['23','Lucas Willian','Material de escritório','26038',283,'Aprovado'],
      ['21','Matheus Prudente','Hospedagem em viagem','26038',220,'Pendente'],
      ['22','Matheus Prudente','Almoço com cliente','26038',200,'Pendente'],
      ['23','Luccas Matheus','Pedágio e combustível','24014',420,'Pendente'],
      ['14','Luiz Bueno','Material de escritório','26038',283,'Aprovado'],
      ['15','Luiz Bueno','Viagem ao cliente','25102',700,'Aprovado'],
      ['16','Nicolas Silva','Transporte para visita técnica','24014',327,'Aprovado'],
      ['18','Carlos Milan','Hospedagem em obra','24017',250,'Aprovado']
    ];
    itens.forEach(([dia,colaborador,descricao,cc,valor,status]) => {
      base.reembolsos.push({id:crypto.randomUUID(), data:'2026-10-'+dia, colaborador, descricao, cc, valor, status,
        projeto:cc === '25102' ? 'Projeto Beta' : 'Projeto Alfa', demonstrativo:true});
    });
    base.reembolsos.push({id:crypto.randomUUID(),data:'2026-09-30',decididoEm:'2026-10-01',
      colaborador:'Luiz Bueno',descricao:'Despesas de viagem',cc:'24017',projeto:'Projeto Alfa',
      valor:310,status:'Recusado',demonstrativo:true});
    base.reembolsosOutubro = true;
    gravar(base);
  }

  const projetoTexto = p => p.cc ? p.projeto + ' · ' + p.cc : p.projeto;

  function opcoes(select, itens, prefixo, todos, inicial) {
    const valor = inicial ?? select.value;
    select.replaceChildren();
    select.add(new Option(prefixo + todos, ''));
    for (const item of itens) {
      const [chave, nome] = Array.isArray(item) ? item : [item, item];
      select.add(new Option(prefixo + nome, chave));
    }
    select.value = [...select.options].some(opt => opt.value === valor) ? valor : '';
  }

  function visiveis(base, tela) {
    const cadastro = base.usuarios.find(u => u.email === usuario.email) || usuario;
    const regra = CLIC.permissoes.regra(cadastro,tela);
    if (!regra.ver) return [];
    if (regra.escopo === 'Todos') return base.reembolsos;
    if (regra.escopo === 'Só os próprios') return base.reembolsos.filter(dono);
    const projetos = sessao.projetos(tela,base);
    return base.reembolsos.filter(r => projetos.some(p => p.nome === r.projeto &&
      (!r.cc || String(p.cc) === String(({26126:'26038',26131:'26038'})[r.cc] || r.cc))));
  }

  function listar() {
    const base = dados.lerDados();
    const deUsuario = painel || aprovacao ? visiveis(base,painel ? 'Dashboard' : 'Reembolso') : base.reembolsos.filter(dono);
    const meses = [...new Set(deUsuario.flatMap(p => aprovacao && p.decididoEm ?
      [mes(p.data), mes(p.decididoEm)] : [mes(p.data)]))].sort().reverse();
    const periodo = el('periodo');
    const inicial = periodo.options.length ? periodo.value : (meses.includes('2026-10') ? '2026-10' : meses[0]);
    opcoes(periodo, meses.map(m => [m, formatarMes(m)]), 'Período: ', 'Todos', inicial);
    if (!painel) {
      const grupo = el('grupo');
      const rotulo = aprovacao ? 'Colaborador' : 'Projeto';
      grupo.setAttribute('aria-label', rotulo);
      opcoes(grupo, [...new Set(deUsuario.map(p => aprovacao ? p.colaborador : projetoTexto(p)))].sort(), rotulo + ': ', 'Todos');
    }
    const doPeriodo = deUsuario.filter(p => {
      const data = aprovacao && p.status !== 'Pendente' && p.decididoEm ? p.decididoEm : p.data;
      return (!periodo.value || mes(data) === periodo.value) &&
        (painel || !el('grupo').value || (aprovacao ? p.colaborador : projetoTexto(p)) === el('grupo').value);
    });
    const filtrados = doPeriodo.filter(p => painel || !el('status').value || p.status === el('status').value);
    indicadores(doPeriodo);
    if (painel) desenharPainel(doPeriodo);
    else mostrarPedidos(filtrados);
  }

  function indicadores(lista) {
    const grupos = aprovacao ? [['Pendentes','Pendente'],['Aprovados no mês','Aprovado'],['Recusados no mês','Recusado']] :
      [['Solicitados',null],['Pendentes','Pendente'],['Aprovados','Aprovado']];
    const area = el(painel ? 'kpi-dash-reemb' : 'indicadores');
    area.replaceChildren();
    grupos.forEach(([titulo,status]) => {
      const itens = status ? lista.filter(p => p.status === status) : lista;
      const card = elemento('div', null, 'clic-kpi clic-kpi--dash' + (status === 'Pendente' ? ' clic-kpi--escuro' : ''));
      const nota = status === 'Pendente' ? itens.length + ' aguardando aprovação' : totalTexto(itens.length, 'reembolso', 'reembolsos');
      card.append(elemento('p',titulo,'clic-kpi__rotulo'), elemento('p',fmt.moeda(soma(itens)),'clic-kpi__valor'), elemento('p',nota,'clic-kpi__nota'));
      area.append(card);
    });
  }

  function mostrarPedidos(lista) {
    const corpo = el('pedidos');
    corpo.replaceChildren();
    const ativos = new Set(lista.filter(p => p.status === 'Pendente').map(p => String(p.id)));
    for (const id of selecionados) if (!ativos.has(id)) selecionados.delete(id);
    for (const p of lista) {
      const row = corpo.insertRow();
      if (aprovacao) {
        const check = elemento('input');
        check.type = 'checkbox';
        check.checked = selecionados.has(String(p.id));
        check.disabled = p.status !== 'Pendente';
        check.setAttribute('aria-label', 'Selecionar ' + p.descricao + ' de ' + p.colaborador);
        check.addEventListener('change', () => {
          if (check.checked) selecionados.add(String(p.id));
          else selecionados.delete(String(p.id));
          atualizarSelecao(lista);
        });
        row.insertCell().append(check);
      }
      const colunas = [fmt.dataCurta(p.data)];
      if (aprovacao) colunas.push(p.colaborador);
      colunas.push(p.descricao, p.cc || '—', p.projeto, fmt.moeda(p.valor));
      colunas.forEach(v => row.insertCell().textContent = v);
      const recibo = row.insertCell();
      if (p.anexo || p.demonstrativo) recibo.append(botao('Ver', () => verComprovante(p)));
      else recibo.textContent = '—';
      const badge = elemento('span', p.status, 'clic-badge clic-badge--status clic-badge--' + cores[p.status]);
      row.insertCell().append(badge);
      if (!aprovacao) {
        const acao = row.insertCell();
        if (p.status === 'Pendente' && pode('editar')) acao.append(botao('Editar', () => editarPedido(p)));
        else acao.textContent = '—';
      }
    }
    if (!lista.length) vazio(corpo, aprovacao ? 9 : 8);
    if (aprovacao) atualizarSelecao(lista);
  }

  function vazio(corpo, colunas) {
    const row = corpo.insertRow();
    row.className = 'linha-vazia';
    const cel = row.insertCell();
    cel.colSpan = colunas;
    cel.textContent = 'Nenhum reembolso encontrado no período.';
  }

  function botao(texto, acao) {
    const b = elemento('button',texto,'acao-editar');
    b.type = 'button';
    b.addEventListener('click', acao);
    return b;
  }

  function atualizarSelecao(lista) {
    const pedidos = lista.filter(p => selecionados.has(String(p.id)));
    el('resumo-selecao').textContent = totalTexto(pedidos.length,'selecionado','selecionados') + ' · ' + fmt.moeda(soma(pedidos));
    el('aprovar').disabled = el('recusar').disabled = !pedidos.length || !pode('aprovar');
  }

  function decidir(status) {
    if (!pode('aprovar') || !selecionados.size) return;
    const base = dados.lerDados();
    let alterados = 0;
    for (const pedido of visiveis(base,'Reembolso')) {
      if (pedido.status !== 'Pendente' || !selecionados.has(String(pedido.id))) continue;
      pedido.status = status;
      pedido.decididoEm = fmt.isoDeHoje();
      pedido.decididoPor = usuario.email;
      alterados++;
    }
    try { gravar(base); } catch { CLIC.toast('Não foi possível salvar a decisão neste navegador.', 'erro'); return; }
    selecionados.clear();
    listar();
    CLIC.toast(totalTexto(alterados,'pedido atualizado','pedidos atualizados') + '.', 'sucesso');
  }

  function verComprovante(pedido) {
    const area = el('arquivo');
    area.replaceChildren();
    if (pedido.anexo && /^data:(image\/(png|jpeg|webp)|application\/pdf);base64,/i.test(pedido.anexo.url)) {
      const link = elemento('a', 'Baixar ' + pedido.anexo.nome);
      link.href = pedido.anexo.url;
      link.download = pedido.anexo.nome;
      area.append(link);
    } else if (pedido.demonstrativo) {
      area.append(elemento('p','Comprovante de exemplo'), elemento('p',pedido.descricao),
        elemento('p',pedido.colaborador + ' · ' + fmt.dataLonga(pedido.data)),
        elemento('p',projetoTexto(pedido)), elemento('strong',fmt.moeda(pedido.valor)));
    } else area.textContent = 'Sem comprovante anexado.';
    el('comprovante').showModal();
  }

  function editarPedido(pedido) {
    if (!pode(pedido ? 'editar' : 'incluir')) return;
    const form = el('form-pedido');
    const campos = form.elements;
    form.reset();
    form.dataset.id = pedido ? String(pedido.id) : '';
    el('editor-titulo').textContent = pedido ? 'Editar reembolso' : 'Solicitar reembolso';
    el('erro-pedido').textContent = '';
    el('anexo-nota').textContent = pedido?.anexo ? 'Arquivo atual: ' + pedido.anexo.nome : 'PDF, JPG, PNG ou WebP de até 1 MB.';
    campos.data.value = pedido?.data || fmt.isoDeHoje();
    campos.valor.value = pedido?.valor ?? '';
    campos.descricao.value = pedido?.descricao || '';
    const base = dados.lerDados();
    const projetos = sessao.projetos('Reembolso',base).filter(p => p.status === 'Ativo').map(p => [p.nome, p.cc]);
    if (pedido) projetos.push([pedido.projeto,pedido.cc || '']);
    campos.projeto.replaceChildren(new Option('Selecione o projeto',''));
    for (const key of new Set(projetos.map(p => JSON.stringify(p)))) {
      const [nome, cc] = JSON.parse(key);
      campos.projeto.add(new Option(nome + (cc ? ' · ' + cc : ''), key));
    }
    if (pedido) campos.projeto.value = JSON.stringify([pedido.projeto,pedido.cc || '']);
    el('editor-pedido').showModal();
  }

  async function salvarPedido(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const campos = form.elements;
    const erro = el('erro-pedido');
    const botaoSalvar = form.querySelector('[type="submit"]');
    const arquivo = campos.anexo.files[0];
    const descricao = campos.descricao.value.trim();
    if (!descricao) { erro.textContent = 'Informe a descrição da despesa.'; campos.descricao.focus(); return; }
    if (!pode(form.dataset.id ? 'editar' : 'incluir')) return;
    if (arquivo && (arquivo.size > 1048576 || !['image/png','image/jpeg','image/webp','application/pdf'].includes(arquivo.type))) {
      erro.textContent = 'Selecione um PDF, JPG, PNG ou WebP de até 1 MB.'; return;
    }
    botaoSalvar.disabled = true;
    try {
      let anexo;
      if (arquivo) {
        const url = await new Promise((resolve,reject) => {
          const leitor = new FileReader();
          leitor.onload = () => resolve(leitor.result);
          leitor.onerror = reject;
          leitor.readAsDataURL(arquivo);
        });
        anexo = {nome:arquivo.name, url};
      }
      const base = dados.lerDados();
      const id = form.dataset.id;
      let item = base.reembolsos.find(p => String(p.id) === id);
      if (id && (!item || item.status !== 'Pendente' || !dono(item))) {
        erro.textContent = 'Este pedido já foi atualizado. Feche o formulário e consulte a lista.'; return;
      }
      if (!item) {
        item = {id:crypto.randomUUID(), email:usuario.email, colaborador:usuario.nome, status:'Pendente'};
        base.reembolsos.push(item);
      }
      const [projeto,cc] = JSON.parse(campos.projeto.value);
      Object.assign(item,{projeto,cc,data:campos.data.value,valor:campos.valor.valueAsNumber,descricao});
      if (anexo) item.anexo = anexo;
      gravar(base);
      el('editor-pedido').close();
      el('grupo').value = el('status').value = '';
      const mesPedido = mes(item.data);
      el('periodo').add(new Option('',mesPedido));
      el('periodo').value = mesPedido;
      listar();
      CLIC.toast('Solicitação salva.', 'sucesso');
    } catch { erro.textContent = 'Não foi possível salvar. Verifique o espaço disponível ou tente um arquivo menor.'; }
    finally { botaoSalvar.disabled = false; }
  }

  function desenharPainel(lista) {
    const barras = el('barras-reembolso');
    const grupos = new Map();
    for (const p of lista) grupos.set(projetoTexto(p), (grupos.get(projetoTexto(p)) || 0) + p.valor);
    barras.replaceChildren();
    const maximo = Math.max(...grupos.values(),1);
    for (const [nome,valor] of [...grupos].sort((a,b) => b[1]-a[1])) {
      const bloco = elemento('dl',null,'reemb-grafico');
      const titulo = elemento('dt', nome);
      titulo.append(elemento('span', fmt.moeda(valor)));
      const faixa = elemento('dd');
      const preenchido = elemento('span');
      preenchido.style.width = (valor/maximo*100) + '%';
      faixa.append(preenchido);
      bloco.append(titulo,faixa);
      barras.append(bloco);
    }
    if (!lista.length) barras.textContent = 'Nenhum reembolso no período.';
    const ordem = ['Aprovado','Pendente','Recusado'];
    const paleta = ['#0C3C67','#4F76A0','#FFB703'];
    const legenda = document.querySelector('.dash-legenda');
    legenda.replaceChildren();
    const fatias = [];
    for (const [i,status] of ordem.entries()) {
      const valor = soma(lista.filter(p => p.status === status));
      if (!valor) continue;
      const pct = Math.round(100*valor/soma(lista));
      const rotulo = status + 's';
      fatias.push({rotulo, pct, cor:paleta[i]});
      const linha = elemento('div',null,'dash-legenda__item');
      const cor = elemento('span',null,'dash-legenda__cor');
      cor.style.background = paleta[i];
      const textos = elemento('div');
      textos.append(elemento('p',rotulo,'dash-legenda__nome'),elemento('p',fmt.moeda(valor) + ' · ' + pct + '%','dash-legenda__valor'));
      linha.append(cor,textos);
      legenda.append(linha);
    }
    const donut = el('donut-reembolso');
    donut.replaceChildren();
    if (fatias.length === 1) {
      const circulo = elemento('div');
      circulo.setAttribute('aria-label',fatias[0].rotulo + ' 100%');
      circulo.style.cssText = 'width:154px;height:154px;margin:11px;border-radius:50%;border:22px solid ' + fatias[0].cor;
      donut.append(circulo);
    } else if (fatias.length) CLIC.charts.donut(donut,fatias);
    const corpo = document.querySelector('.clic-tabela tbody');
    corpo.replaceChildren();
    const pendentes = lista.filter(p => p.status === 'Pendente');
    for (const p of pendentes) {
      const row = corpo.insertRow();
      [p.colaborador,p.descricao,p.projeto,fmt.moeda(p.valor)].forEach(v => row.insertCell().textContent = v);
      row.lastElementChild.className = 'num';
    }
    if (!pendentes.length) vazio(corpo,4);
  }

  incluirExemplos();
  if (!painel) {
    const colunas = aprovacao ? ['Seleção','Data','Colaborador','Descrição','CC','Projeto','Valor','Comprovante','Status'] :
      ['Data','Descrição','CC','Projeto','Valor','Comprovante','Status','Ações'];
    el('colunas').append(...colunas.map(t => elemento('th',t)));
    opcoes(el('status'), estados.map(s => [s,s+'s']), 'Status: ', 'Todos', aprovacao ? 'Pendente' : '');
    el('grupo').addEventListener('change',listar);
    el('status').addEventListener('change',listar);
    el('limpar').addEventListener('click', () => {
      for (const id of ['periodo','grupo','status']) el(id).value = '';
      listar();
    });
    if (aprovacao) {
      el('aprovar').addEventListener('click', () => decidir('Aprovado'));
      el('recusar').addEventListener('click', () => decidir('Recusado'));
    } else {
      el('solicitar').hidden = !pode('incluir');
      el('solicitar').addEventListener('click', () => editarPedido(null));
      el('cancelar').addEventListener('click', () => el('editor-pedido').close());
      el('form-pedido').addEventListener('submit',salvarPedido);
    }
  }
  el('periodo').addEventListener('change',listar);
  window.addEventListener('storage', evento => { if (evento.key === dados.CHAVE) listar(); });
  listar();
})();
