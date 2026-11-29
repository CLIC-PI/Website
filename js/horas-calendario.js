(function () {
  const $ = s => document.querySelector(s);
  const fmt = CLIC.fmt;
  const d = CLIC.dados.lerDados();
  const sessao = CLIC.sessao.ler();
  const usuario = d.usuarios.find(u => u.email === sessao?.email) || sessao;
  const regra = CLIC.permissoes.regra(usuario, 'Horas');
  const permitidos = CLIC.sessao.projetos ? CLIC.sessao.projetos('Horas', d) : d.projetos;
  const registros = d.registrosHoras.filter(r => {
    if (!regra.ver) return false;
    if (regra.escopo === 'Só as próprias') return r.colaborador === usuario.nome;
    return regra.escopo === 'Todos' || permitidos.some(p => p.cc === r.cc && p.nome === r.projeto);
  });
  const individual = !!$('#individuo');
  const params = new URLSearchParams(location.search);
  const pessoa = $('#pessoa'), mes = $('#mes'), projeto = $('#projeto');
  const hoje = fmt.isoDeHoje();
  const vistas = individual ? ['tabela','semana'] : ['dia','semana'];
  let vista = vistas.includes(params.get('vista')) ? params.get('vista') : vistas[0];
  function iso(s) { return /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(+new Date(s + 'T12:00:00')); }
  let data = iso(params.get('data')) ? params.get('data') : registros.find(r => r.data === '2026-10-15')?.data || registros.at(-1)?.data || hoje;
  const dataLocal = dia => new Date(dia + 'T12:00:00');
  function deslocar(dia, n) {
    const dt = dataLocal(dia);
    dt.setDate(dt.getDate() + n);
    return [dt.getFullYear(), String(dt.getMonth()+1).padStart(2,'0'), String(dt.getDate()).padStart(2,'0')].join('-');
  }
  function semana(dia) { return deslocar(dia, -((dataLocal(dia).getDay()+6)%7)); }
  function minutos(hora) { const [h,m] = hora.split(':').map(Number); return h*60+m; }
  function somar(lista) { return lista.reduce((s,r) => s + fmt.duracaoEntre(r.inicio,r.fim), 0); }
  function no(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto != null) el.textContent = texto;
    return el;
  }
  function filtrados() {
    return individual ? registros.filter(r => r.colaborador === pessoa.value && r.data.startsWith(mes.value) && (!projeto.value || r.projeto === projeto.value)) : registros;
  }
  function tabela(lista) {
    const corpo = $('#lista-individual tbody');
    corpo.replaceChildren();
    let custo = 0;
    for (const r of lista.slice().sort((a,b)=> a.data.localeCompare(b.data) || a.inicio.localeCompare(b.inicio))) {
      const h = fmt.duracaoEntre(r.inicio,r.fim);
      const valor = h * CLIC.custos.valor(d,r.colaborador,r.data);
      custo += valor;
      const tr = corpo.insertRow();
      for (const v of [fmt.dataCurta(r.data),r.projeto,r.cc,r.descricao,r.inicio,r.fim,fmt.horas(h),fmt.moeda(valor)]) tr.insertCell().textContent = v;
    }
    if (!lista.length) {
      const td = corpo.insertRow().insertCell();
      td.colSpan = 8;
      td.textContent = 'Nenhum lançamento neste período.';
    }
    const faltas = [];
    const dias = new Set(lista.map(r => r.data));
    for (let dia = mes.value + '-01'; dia.startsWith(mes.value) && dia <= hoje; dia = deslocar(dia,1)) {
      const dow = dataLocal(dia).getDay();
      if (dow > 0 && dow < 6 && !dias.has(dia)) faltas.push(fmt.dataCurta(dia));
    }
    const resumo = $('#resumo');
    resumo.replaceChildren();
    for (const [nome,valor,nota] of [
      ['Horas no período',fmt.horas(somar(lista)),lista.length+' lançamentos'],
      ['Custo de mão de obra',fmt.moeda(custo),fmt.moeda(CLIC.custos.valor(d,pessoa.value,mes.value+'-31'))+'/hora no fim do período'],
      ['Dias sem lançamento',faltas.length,faltas.slice(0,3).join(', ')+(faltas.length>3?'…':'')]
    ]) {
      const card = no('article');
      card.append(no('span','',nome),no('strong','',valor),no('small','',nota));
      resumo.append(card);
    }
  }
  function grade(lista) {
    const inicio = vista === 'semana' ? semana(data) : data;
    const dias = Array.from({length:vista === 'semana'?7:1},(_,i)=>deslocar(inicio,i));
    if (dias.length === 7 && !lista.some(r=>dias.slice(5).includes(r.data))) dias.splice(5);
    const visiveis = lista.filter(r => dias.includes(r.data));
    $('#intervalo').textContent = dias.length === 1 ? dataLocal(data).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}) : 'Semana de '+fmt.dataCurta(inicio)+' a '+fmt.dataLonga(dias.at(-1));
    $('#soma').textContent = (dias.length===1?'Total do dia: ':'Total da semana: ')+fmt.horas(somar(visiveis));
    const grade = no('div','hu-grid' + (dias.length===1?' hu-single':''));
    const primeira = Math.min(dias.length===1?7:8,...visiveis.map(r=>Math.floor(minutos(r.inicio)/60)));
    const ultima = Math.max(dias.length===1?19:18,...visiveis.map(r=>Math.ceil(minutos(r.fim)/60)));
    grade.style.setProperty('--dias',dias.length);
    grade.style.setProperty('--faixas',ultima-primeira);
    grade.append(no('div'));
    for (const dia of dias) {
      const cab = no('div','hu-dia',dataLocal(dia).toLocaleDateString('pt-BR',{weekday:'short'})+' · '+fmt.dataCurta(dia));
      const total = somar(visiveis.filter(r=>r.data===dia));
      cab.append(no('small','',total?fmt.horas(total):'Sem lançamentos'));
      grade.append(cab);
    }
    const eixo = no('div','hu-eixo');
    for (let h=primeira; h<=ultima; h++) {
      const span = no('span','',String(h).padStart(2,'0')+':00');
      span.style.top = (h-primeira)*100/(ultima-primeira)+'%';
      eixo.append(span);
    }
    grade.append(eixo);
    for (const dia of dias) {
      const coluna = no('div','hu-col');
      const eventos = visiveis.filter(r=>r.data===dia).sort((a,b)=>a.inicio.localeCompare(b.inicio));
      // Distribui lançamentos simultâneos em colunas dentro do grupo sobreposto.
      let grupo = [], fins = [];
      function posicionar() {
        for (const [r,indice] of grupo) {
          const bloco = no('div','hu-evento');
          bloco.style.left = 'calc('+indice*100/fins.length+'% + 3px)';
          bloco.style.width = 'calc('+100/fins.length+'% - 6px)';
          bloco.style.top = ((minutos(r.inicio)/60-primeira)/(ultima-primeira))*100+'%';
          bloco.style.height = 'max(1rem, calc('+fmt.duracaoEntre(r.inicio,r.fim)*100/(ultima-primeira)+'% - 2px))';
          bloco.title = r.descricao+' · '+r.inicio+' – '+r.fim;
          bloco.append(no('strong','',r.projeto+' · '+r.cc),no('small','',bloco.title));
          coluna.append(bloco);
        }
        grupo=[]; fins=[];
      }
      for (const r of eventos) {
        if (fins.length && fins.every(f=>f<=r.inicio)) posicionar();
        let indice = fins.findIndex(f=>f<=r.inicio);
        if (indice===-1) indice=fins.length;
        fins[indice]=r.fim;
        grupo.push([r,indice]);
      }
      posicionar(); grade.append(coluna);
    }
    $('#grade').replaceChildren(grade);
  }
  function render() {
    const lista = filtrados();
    document.querySelectorAll('[data-vista]').forEach(el=>el.setAttribute('aria-pressed', String(el.dataset.vista===vista)));
    $('#agenda').hidden = vista==='tabela';
    if (individual) $('#lista-individual').hidden = vista!=='tabela';
    if (vista==='tabela') tabela(lista); else grade(lista);
    if ($('#novo')) {
      $('#novo').hidden = !regra.incluir;
      $('#novo').href = 'horas.html?data='+encodeURIComponent(data)+'#form-registro';
    }
  }
  if (individual) {
    const nomes = new Set(registros.map(r=>r.colaborador));
    if (regra.escopo==='Todos') d.usuarios.forEach(u=>nomes.add(u.nome));
    for (const n of [...nomes].sort()) pessoa.add(new Option(n,n));
    if (nomes.has('Lucas Willian')) pessoa.value = 'Lucas Willian';
    mes.value = data.slice(0,7);
    projeto.add(new Option('Todos',''));
    for (const nome of new Set(permitidos.map(p=>p.nome))) projeto.add(new Option(nome,nome));
    mes.onchange = () => { if (!mes.value) mes.value=data.slice(0,7); data=mes.value+'-01'; render(); };
    pessoa.onchange = projeto.onchange = render;
  }
  document.querySelectorAll('[data-vista]').forEach(el=>el.onclick=e=>{e.preventDefault();vista=el.dataset.vista;render();});
  function mover(delta) {
    data = deslocar(data,delta*(vista==='semana'?7:1));
    if (mes) mes.value=data.slice(0,7);
    render();
  }
  $('#voltar').onclick = ()=>mover(-1);
  $('#avancar').onclick = ()=>mover(1);
  $('#hoje').onclick = ()=>{data=hoje;if(mes)mes.value=data.slice(0,7);render();};
  render();
})();