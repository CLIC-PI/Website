(() => {
  'use strict';
  const form = document.querySelector('#form-lancamento');
  const abrir = document.querySelector('[data-novo-lancamento]');
  const modal = bootstrap.Modal.getOrCreateInstance('#modal-lancamento');
  const campo = nome => document.getElementById('novo-' + nome);
  const arquivo = campo('arquivo');
  const { ler } = CLIC.cadastrosFinanceiros;
  let banco;
  let salvando = false;

  function abrirBanco() {
    if (banco) return banco;
    banco = new Promise((resolve, reject) => {
      const req = indexedDB.open('clic.comprovantes.financeiro', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('arquivos');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { banco = null; reject(req.error); };
    });
    return banco;
  }
  async function anexo(metodo, id, file) {
    const db = await abrirBanco();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('arquivos', metodo === 'get' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('arquivos');
      const req = metodo === 'put' ? store.put(file, id) : store[metodo](id);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  }

  document.querySelector('#tabela-financeiro').addEventListener('click', async event => {
    const botao = event.target.closest('[data-anexo]');
    if (!botao) return;
    try {
      const file = await anexo('get', Number(botao.dataset.anexo));
      if (!file) throw Error('Arquivo ausente');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    } catch { CLIC.toast('Não foi possível abrir o comprovante neste navegador.', 'erro'); }
  });

  function opcoes(select, itens, texto, opcional = false) {
    select.replaceChildren();
    if (opcional) select.add(new Option('Selecione', ''));
    for (const item of itens) select.add(new Option(texto(item), item.id));
  }
  function atualizarTipo() {
    const entrada = campo('tipo').value === 'Entrada';
    const d = ler();
    const categorias = entrada ? ['Receita'] : ['Custo direto', 'Custo indireto', 'Reembolso'];
    campo('categoria').replaceChildren(...categorias.map(c => new Option(c, c)));
    campo('custo').disabled = entrada;
    opcoes(campo('plano'), d.contas.filter(c => c.status === 'Ativa' && (c.tipo === 'Receita') === entrada), c => c.codigo + ' ' + c.nome, true);
    opcoes(campo('prestador'), d.parceiros.filter(p => p.status === 'Ativo'), p => p.nome, true);
  }
  function mostrar() {
    if (!CLIC.sessao.pode('Financeiro', 'incluir')) return;
    form.reset();
    campo('valor').setCustomValidity('');
    const d = ler();
    const projetos = CLIC.sessao.projetos('Financeiro', d).filter(p => p.status === 'Ativo');
    opcoes(campo('projeto'), projetos, p => p.nome + ' · ' + p.cc + ' · ' + p.tipo);
    campo('tipo').value = 'Saída';
    atualizarTipo();
    const periodo = document.getElementById('filtro-periodo').value;
    const hoje = CLIC.fmt.isoDeHoje();
    campo('data').value = !periodo || hoje.startsWith(periodo) ? hoje : periodo + '-01';
    document.querySelector('#nome-arquivo').textContent = 'Arraste um arquivo ou clique para anexar';
    modal.show();
  }
  abrir.hidden = !CLIC.sessao.pode('Financeiro', 'incluir');
  abrir.addEventListener('click', mostrar);
  campo('tipo').addEventListener('change', atualizarTipo);
  arquivo.addEventListener('change', () => {
    document.querySelector('#nome-arquivo').textContent = arquivo.files[0]?.name || 'Arraste um arquivo ou clique para anexar';
  });
  campo('valor').addEventListener('input', () => campo('valor').setCustomValidity(''));
  campo('descricao').addEventListener('input', () => campo('descricao').setCustomValidity(''));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (salvando || !CLIC.sessao.pode('Financeiro', 'incluir')) return;
    const texto = campo('valor').value.trim();
    const numero = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(texto)
      ? Number(texto.replaceAll('.', '').replace(',', '.'))
      : /^\d+\.\d{1,2}$/.test(texto) ? Number(texto) : NaN;
    campo('valor').setCustomValidity(Number.isFinite(numero) && numero > 0 ? '' : 'Informe um valor positivo, com até duas casas decimais.');
    campo('descricao').setCustomValidity(campo('descricao').value.trim() ? '' : 'Informe a descrição.');
    if (!form.reportValidity()) return;
    const d = ler();
    const projeto = CLIC.sessao.projetos('Financeiro', d).find(p => p.id === Number(campo('projeto').value));
    if (!projeto) return;
    const id = Date.now();
    const file = arquivo.files[0];
    const item = {
      id, data: campo('data').value, descricao: campo('descricao').value.trim(), valor: numero,
      tipo: campo('tipo').value, projetoId: projeto.id, projeto: projeto.nome, cc: projeto.cc,
      categoria: campo('categoria').value, notaFiscal: campo('nota').value.trim() || '—',
      planoContaId: Number(campo('plano').value) || null, prestadorId: Number(campo('prestador').value) || null,
      custoProjeto: campo('tipo').value === 'Entrada' ? '—' : campo('custo').value,
      pago: campo('pago').checked, anexo: file?.name || null
    };
    const salvar = form.querySelector('button[type=submit]');
    salvando = salvar.disabled = true;
    try {
      if (file) await anexo('put', id, file);
      const atual = ler();
      atual.lancamentosFinanceiros.unshift(item);
      CLIC.dados.salvarDados(atual);
      if (!ler().lancamentosFinanceiros.some(l => l.id === id)) {
        if (file) await anexo('delete', id);
        throw Error('Armazenamento indisponível');
      }
      modal.hide();
      CLIC.financeiro.mostrarLancamento(item);
      CLIC.toast('Lançamento salvo.', 'sucesso');
    } catch {
      CLIC.toast('Não foi possível salvar o lançamento no navegador. Tente novamente.', 'erro');
    } finally {
      salvando = salvar.disabled = false;
    }
  });
  if (location.hash === '#novo-lancamento') mostrar();
  window.addEventListener('hashchange', () => { if (location.hash === '#novo-lancamento') mostrar(); });
  document.querySelector('#modal-lancamento').addEventListener('hidden.bs.modal', () => {
    if (location.hash === '#novo-lancamento') history.replaceState(null, '', location.pathname + location.search);
  });
})();
