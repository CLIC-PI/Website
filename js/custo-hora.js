(function () {
  const form = document.querySelector('#form-custo');
  const tbody = document.querySelector('tbody');
  const busca = document.querySelector('#busca');
  const perfil = document.querySelector('#perfil');
  const fmt = CLIC.fmt;
  const podeEditar = !CLIC.sessao.pode || CLIC.sessao.pode('Usuários e perfis', 'editar');
  let selecionado = null;
  function listar() {
    const d = CLIC.dados.lerDados();
    tbody.replaceChildren();
    for (const u of d.usuarios.filter(u => u.nome.toLowerCase().includes(busca.value.trim().toLowerCase()) && (!perfil.value || perfil.value === u.perfil))) {
      const tr = tbody.insertRow();
      const hoje = fmt.isoDeHoje();
      const vigente = CLIC.custos.historico(u).find(v => v.data <= hoje);
      for (const texto of [u.nome, u.perfil, fmt.moeda(CLIC.custos.valor(d, u.id, hoje)), fmt.dataLonga(vigente?.data)]) {
        tr.insertCell().textContent = texto;
      }
      const b = document.createElement('button');
      b.textContent = podeEditar ? 'Config.' : 'Histórico';
      b.className = 'acao-editar';
      b.onclick = () => abrir(u);
      tr.insertCell().append(b);
    }
    if (!tbody.rows.length) {
      const td = tbody.insertRow().insertCell();
      td.colSpan = 5;
      td.textContent = 'Nenhum usuário encontrado.';
    }
  }
  function abrir(u) {
    selecionado = u.id;
    form.hidden = false;
    form.reset();
    document.querySelector('#titulo-custo').textContent = 'Configurar custo/hora · ' + u.nome;
    const lista = CLIC.custos.historico(u);
    const hoje = fmt.isoDeHoje();
    const atual = lista.find(v => v.data <= hoje);
    form.elements.valor.value = atual?.valor ?? CLIC.dados.VALOR_HORA;
    form.elements.data.value = atual?.data || hoje;
    for (const el of [form.elements.valor, form.elements.data, form.elements.observacao]) el.disabled = !podeEditar;
    form.querySelector('[type=submit]').hidden = !podeEditar;
    const ul = document.querySelector('#historico');
    ul.replaceChildren();
    for (const item of lista) {
      const li = document.createElement('li');
      li.textContent = [fmt.dataLonga(item.data), fmt.moeda(item.valor), item.autor, item.observacao].filter(Boolean).join(' · ');
      ul.append(li);
    }
    if (!lista.length) ul.textContent = 'Sem reajustes registrados.';
  }
  form.onsubmit = e => {
    e.preventDefault();
    if (!podeEditar) return;
    const d = CLIC.dados.lerDados();
    const u = d.usuarios.find(u => u.id === selecionado);
    if (!u) { form.hidden = true; listar(); return; }
    const item = { valor: form.elements.valor.valueAsNumber, data: form.elements.data.value, observacao: form.elements.observacao.value.trim(), autor: CLIC.sessao.ler().nome };
    u.custosHora = CLIC.custos.historico(u).filter(v => v.data !== item.data).concat(item);
    CLIC.dados.salvarDados(d);
    abrir(u);
    listar();
    CLIC.toast('Valor por hora salvo.', 'sucesso');
  };
  document.querySelector('#cancelar').onclick = () => { form.hidden = true; selecionado = null; };
  busca.oninput = listar;
  perfil.onchange = listar;
  listar();
  const d = CLIC.dados.lerDados();
  const inicial = d.usuarios.find(u => u.id === 4) || d.usuarios[0];
  if (inicial) abrir(inicial);
})();