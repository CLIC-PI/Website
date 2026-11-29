/* =====================================================
   CLIC — financeiro.js
   KPIs calculados, filtros, ordenação, alternar "Pago"
   e modal de novo lançamento.
   ===================================================== */
(function (global) {
  'use strict';

  var tbody = document.querySelector('#tabela-financeiro tbody');
  if (!tbody) return;

  var fmt = global.CLIC.fmt;
  var dados = global.CLIC.dados;

  var escapar = CLIC.cadastrosFinanceiros.escapar;

  function lancamentosVisiveis(d) {
    const projetos = CLIC.sessao.projetos('Financeiro', d);
    if (projetos === d.projetos) return d.lancamentosFinanceiros;
    return d.lancamentosFinanceiros.filter(l => projetos.some(p =>
      l.projetoId ? p.id === l.projetoId : p.nome === l.projeto
    ));
  }

  var filtroPeriodo = document.getElementById('filtro-periodo');
  var filtroProjeto = document.getElementById('filtro-projeto');
  var filtroTipo = document.getElementById('filtro-tipo');
  var ordem = { campo: null, asc: true };

  function mesAno(iso) {
    var p = String(iso).split('-');
    return p[0] + '-' + p[1];
  }

  function rotuloPeriodo(iso) {
    var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    var p = String(iso).split('-');
    return MESES[Number(p[1]) - 1] + '/' + p[0];
  }

  /* ---------- Seleção dos filtros ---------- */
  function montarFiltros() {
    var d = dados.lerDados();
    if (filtroPeriodo) {
      var periodos = {};
      lancamentosVisiveis(d).forEach(function (l) { periodos[mesAno(l.data)] = true; });
      var chaves = Object.keys(periodos).sort();
      filtroPeriodo.innerHTML = '<option value="">Período: Todos</option>' + chaves.map(function (k) {
        return '<option value="' + k + '">Período: ' + rotuloPeriodo(k + '-01') + '</option>';
      }).join('');
      // out/2026 é o período do Figma
      if (periodos['2026-10']) filtroPeriodo.value = '2026-10';
      else if (chaves.length) filtroPeriodo.value = chaves[chaves.length - 1];
    }
    if (filtroProjeto) {
      var projetos = {};
      lancamentosVisiveis(d).forEach(function (l) { projetos[l.projeto] = true; });
      filtroProjeto.innerHTML = '<option value="">Projeto: Todos</option>' +
        Object.keys(projetos).sort().map(function (p) {
          return '<option value="' + escapar(p) + '">Projeto: ' + escapar(p.replace('Projeto ', '')) + '</option>';
        }).join('');
    }
    if (filtroTipo) {
      filtroTipo.innerHTML = '<option value="">Tipo: Todos</option>' +
        '<option value="Entrada">Tipo: Entrada</option>' +
        '<option value="Saída">Tipo: Saída</option>';
    }
  }

  /* ---------- Filtro + ordenação ---------- */
  function listar() {
    var d = dados.lerDados();
    var lista = lancamentosVisiveis(d).slice();

    var periodo = filtroPeriodo ? filtroPeriodo.value : '';
    var projeto = filtroProjeto ? filtroProjeto.value : '';
    var tipo = filtroTipo ? filtroTipo.value : '';

    if (periodo) lista = lista.filter(function (l) { return mesAno(l.data) === periodo; });
    if (projeto) lista = lista.filter(function (l) { return l.projeto === projeto; });
    if (tipo) lista = lista.filter(function (l) { return l.tipo === tipo; });

    if (ordem.campo) {
      lista.sort(function (a, b) {
        var x = a[ordem.campo], y = b[ordem.campo];
        if (typeof x === 'number' && typeof y === 'number') return ordem.asc ? x - y : y - x;
        return ordem.asc
          ? String(x).localeCompare(String(y), 'pt-BR')
          : String(y).localeCompare(String(x), 'pt-BR');
      });
    }
    return lista;
  }

  /* ---------- KPIs ---------- */
  function pintarKpis(lista) {
    var r = dados.resumoFinanceiro(lista);
    var els = document.querySelectorAll('#kpi-financeiro .clic-kpi__valor');
    if (els.length === 3) {
      els[0].textContent = fmt.moeda(r.entradas);
      els[1].textContent = fmt.moeda(r.saidas);
      els[2].textContent = fmt.moeda(r.saldo);
    }
  }

  /* ---------- Tabela ---------- */
  function celulaPago(l) {
    var sim = l.pago ?? (l.id === 1 || l.id === 2);
    return '<td><input class="gestao-pago" type="checkbox" data-pago="' + escapar(l.id) +
      '" aria-label="Pago: ' + escapar(l.descricao) + '"' + (sim ? ' checked' : '') +
      (CLIC.sessao.pode('Financeiro', 'editar') ? '' : ' disabled') + '></td>';
  }

  function pintarTabela(lista) {
    var linhas = lista.map(function (l) {
      return '<tr>' +
        '<td>' + fmt.dataCurta(l.data) + '</td>' +
        '<td>' + escapar(l.descricao) + '</td>' +
        '<td>' + escapar(l.cc) + '</td>' +
        '<td>' + escapar(l.projeto) + '</td>' +
        '<td>' + escapar(l.categoria) + '</td>' +
        '<td>' + (l.anexo ? '<button type="button" class="acao-editar" data-anexo="' + escapar(l.id) + '" title="' + escapar(l.anexo) + '">' + escapar(l.notaFiscal === '—' ? l.anexo : l.notaFiscal) + '</button>' : escapar(l.notaFiscal)) + '</td>' +
        '<td>' + escapar(l.custoProjeto) + '</td>' +
        '<td class="' + (l.tipo === 'Entrada' ? 'pos' : 'neg') + '">' + escapar(l.tipo) + '</td>' +
        '<td class="num">' + fmt.moeda(l.valor) + '</td>' +
        celulaPago(l) +
        '</tr>';
    });
    var temFiltro = !!((filtroPeriodo && filtroPeriodo.value) ||
      (filtroProjeto && filtroProjeto.value) || (filtroTipo && filtroTipo.value));
    global.CLIC.tabela.barraLimpar('filtros-financeiro', temFiltro, limparFiltros);
    global.CLIC.tabela.paginar({
      id: 'tabela-financeiro', linhas: linhas, colspan: 10, comLimpar: temFiltro, rerender: render
    });
  }

  function limparFiltros(campo) {
    // O clique do botão chega como evento; só um campo de filtro tem .value string
    var soCampo = campo && typeof campo.value === 'string';
    if (soCampo) {
      campo.value = '';
    } else {
      if (filtroPeriodo) filtroPeriodo.value = '';
      if (filtroProjeto) filtroProjeto.value = '';
      if (filtroTipo) filtroTipo.value = '';
    }
    global.CLIC.tabela.salvar('financeiro', {
      periodo: filtroPeriodo ? filtroPeriodo.value : '',
      projeto: filtroProjeto ? filtroProjeto.value : '',
      tipo: filtroTipo ? filtroTipo.value : ''
    });
    global.CLIC.tabela.reiniciarPagina('tabela-financeiro');
    render();
  }

  function restaurarFiltros() {
    var f = global.CLIC.tabela.salvos('financeiro');
    if (filtroPeriodo && f.periodo) filtroPeriodo.value = f.periodo;
    if (filtroProjeto && f.projeto) filtroProjeto.value = f.projeto;
    if (filtroTipo && f.tipo) filtroTipo.value = f.tipo;
  }

  function render() {
    var lista = listar();
    pintarTabela(lista);
    pintarKpis(lista);
    marcarOrdem();
  }

  /* ---------- Ordenação por cabeçalho ---------- */
  var CAMPOS = {
    'Data': 'data', 'Descrição': 'descricao', 'CC': 'cc', 'Projeto': 'projeto',
    'Categoria': 'categoria', 'Nota fiscal': 'notaFiscal', 'Custo de projeto': 'custoProjeto',
    'Tipo': 'tipo', 'Valor': 'valor', 'Pago': 'pago'
  };

  function marcarOrdem() {
    document.querySelectorAll('#tabela-financeiro thead th').forEach(function (th) {
      var nome = th.textContent.trim();
      th.classList.toggle('ordenada', CAMPOS[nome] === ordem.campo);
      var seta = th.querySelector('.th-seta');
      if (seta) seta.remove();
      if (CAMPOS[nome] === ordem.campo) {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'ic ic-12 th-seta');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        svg.innerHTML = ordem.asc
          ? '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>'
          : '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>';
        th.appendChild(svg);
      }
    });
  }

  document.querySelectorAll('#tabela-financeiro thead th').forEach(function (th) {
    var campo = CAMPOS[th.textContent.trim()];
    if (!campo) return;
    th.classList.add('ordenavel');
    th.setAttribute('tabindex', '0');
    th.setAttribute('role', 'button');
    var alternar = function () {
      if (ordem.campo === campo) ordem.asc = !ordem.asc;
      else { ordem.campo = campo; ordem.asc = true; }
      render();
    };
    th.addEventListener('click', alternar);
    th.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); }
    });
  });

  /* ---------- Alternar pago ---------- */
  tbody.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-pago]');
    if (!btn || !CLIC.sessao.pode('Financeiro', 'editar')) return;
    var id = Number(btn.getAttribute('data-pago'));
    var d = dados.lerDados();
    d.lancamentosFinanceiros.forEach(function (l) {
      if (l.id === id && lancamentosVisiveis(d).includes(l)) l.pago = btn.checked;
    });
    dados.salvarDados(d);
    render();
    if (global.CLIC.toast) CLIC.toast('Status de pagamento atualizado.', 'sucesso');
  });

  function mostrarLancamento(item) {
    montarFiltros();
    filtroPeriodo.value = mesAno(item.data);
    filtroProjeto.value = '';
    filtroTipo.value = '';
    CLIC.tabela.salvar('financeiro', { periodo: filtroPeriodo.value });
    CLIC.tabela.reiniciarPagina('tabela-financeiro');
    render();
  }

  /* ---------- Filtros ---------- */
  [filtroPeriodo, filtroProjeto, filtroTipo].forEach(function (sel) {
    if (sel) sel.addEventListener('change', function () {
      global.CLIC.tabela.reiniciarPagina('tabela-financeiro');
      render();
      global.CLIC.tabela.salvar('financeiro', {
        periodo: filtroPeriodo ? filtroPeriodo.value : '',
        projeto: filtroProjeto ? filtroProjeto.value : '',
        tipo: filtroTipo ? filtroTipo.value : ''
      });
    });
  });

  // D7: "/" foca o filtro principal; "Esc" limpa os filtros
  global.CLIC.tabela.atalhos({
    principal: filtroPeriodo,
    aoEsc: limparFiltros
  });

  montarFiltros();
  restaurarFiltros();
  global.CLIC.tabela.ligarLimparVazio('tabela-financeiro', limparFiltros);
  render();
  global.CLIC.financeiro = { render: render, mostrarLancamento: mostrarLancamento };
})(window);
