(() => {
  'use strict';
  const catalogo = document.querySelector('#catalogo').dataset.catalogo;
  const contas = catalogo === 'contas';
  const tela = contas ? 'Plano de contas' : 'Tomador / prestador';
  const campos = contas ? ['codigo', 'nome', 'tipo', 'natureza', 'status'] : ['nome', 'documento', 'tipo', 'status'];
  const form = document.querySelector('#editor');
  const busca = document.querySelector('#busca');
  const filtro = document.querySelector('#filtro-tipo');
  const novo = document.querySelector('#novo');
  const { ler } = CLIC.cadastrosFinanceiros;
  let idAtual = null;

  function pode(acao) { return CLIC.sessao.pode(tela, acao); }

  function editar(item, focar = true) {
    if (!pode(item ? 'editar' : 'incluir')) return;
    form.reset();
    for (const campo of form.elements) campo.setCustomValidity?.('');
    idAtual = item?.id ?? null;
    if (item) {
      for (const key of Object.keys(item)) {
        if (form.elements[key]) form.elements[key].value = item[key];
      }
    }
    document.querySelector('#titulo-editor').textContent = item
      ? (contas ? 'Editar conta · ' + item.codigo : 'Editar cadastro · ' + item.nome)
      : (contas ? 'Nova conta' : 'Novo cadastro');
    form.hidden = false;
    if (focar) form.querySelector('input').focus();
  }

  function render() {
    const termo = busca.value.trim().toLocaleLowerCase('pt-BR');
    const linhas = ler()[catalogo].filter(item => {
      const chave = contas ? item.codigo : item.documento;
      return (!filtro.value || item.tipo === filtro.value) &&
        (item.nome + ' ' + chave).toLocaleLowerCase('pt-BR').includes(termo);
    });
    const tbody = document.querySelector('#registros');
    tbody.replaceChildren();
    for (const item of linhas) {
      const linha = tbody.insertRow();
      for (const campo of campos) linha.insertCell().textContent = item[campo];
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'acao-editar';
      botao.textContent = 'Editar';
      botao.disabled = !pode('editar');
      botao.addEventListener('click', () => editar(item));
      linha.insertCell().append(botao);
    }
    if (!linhas.length) {
      const celula = tbody.insertRow().insertCell();
      celula.colSpan = campos.length + 1;
      celula.textContent = 'Nenhum resultado encontrado.';
    }
  }
  novo.hidden = !pode('incluir');
  novo.addEventListener('click', () => editar(null));
  busca.addEventListener('input', render);
  filtro.addEventListener('change', render);
  document.querySelector('#cancelar').addEventListener('click', () => { form.hidden = true; novo.focus(); });
  form.addEventListener('input', e => e.target.setCustomValidity?.(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!pode(idAtual === null ? 'incluir' : 'editar')) return;
    const dados = ler();
    const item = Object.fromEntries(Array.from(new FormData(form), ([key, value]) => [key, value.trim()]));
    const chave = contas ? 'codigo' : 'documento';
    const normalizar = valor => contas ? valor.toLowerCase() : valor.replace(/\D/g, '');
    const identificador = normalizar(item[chave]);
    if (!item.nome || !identificador || (!contas && ![11, 14].includes(identificador.length))) {
      const campo = form.elements[!item.nome ? 'nome' : chave];
      campo.setCustomValidity(!item.nome ? 'Informe um nome.' : 'Informe um código, CPF ou CNPJ válido.');
      campo.reportValidity();
      return;
    }
    if (dados[catalogo].some(outro => outro.id !== idAtual && normalizar(outro[chave]) === identificador)) {
      form.elements[chave].setCustomValidity('Este identificador já está cadastrado.');
      form.elements[chave].reportValidity();
      return;
    }
    item.id = idAtual ?? Date.now();
    const indice = dados[catalogo].findIndex(outro => outro.id === item.id);
    if (indice === -1) dados[catalogo].push(item);
    else dados[catalogo][indice] = item;
    CLIC.dados.salvarDados(dados);
    busca.value = '';
    filtro.value = '';
    render();
    editar(item, false);
    if (!pode('editar')) form.hidden = true;
    CLIC.toast(contas ? 'Conta salva.' : 'Cadastro salvo.', 'sucesso');
  });

  if (contas) {
    [...form.elements.pai.options].forEach(o => { o.value = o.text[0]; });
  }
  render();
  if (pode('editar')) editar(ler()[catalogo][2], false);
})();
