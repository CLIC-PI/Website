/* =====================================================
   CLIC — horas.js
   Tabela de horas, filtros, persistência, paginação e total.
   ===================================================== */
(function (global) {
  'use strict';

  var tabela = document.getElementById('tabela-horas');
  if (!tabela) return;

  var fmt = global.CLIC.fmt;
  var dados = global.CLIC.dados;
  var ehFuncionario = tabela.getAttribute('data-escopo') === 'proprio';
  var sessao = global.CLIC.sessao ? CLIC.sessao.ler() : null;
  var meuNome = sessao ? sessao.nome : null;

  var fPeriodo = document.getElementById('f-periodo');
  var fColaborador = document.getElementById('f-colaborador');
  var fProjeto = document.getElementById('f-projeto');
  var fCentro = document.getElementById('f-centro');
  var totalEl = document.getElementById('horas-total');
  var chavePagina = ehFuncionario ? 'horas-funcionario' : 'horas';
  var idFiltros = ehFuncionario ? 'filtros-horas-funcionario' : 'filtros-horas';

  function escapar(valor) {
    var el = document.createElement('span');
    el.textContent = valor == null ? '' : String(valor);
    return el.innerHTML.replace(/"/g, '&quot;');
  }

  function registros(d) {
    var regra = CLIC.permissoes.regra(d.usuarios.find(u => u.email === sessao?.email) || sessao, 'Horas');
    var projetos = CLIC.sessao.projetos ? CLIC.sessao.projetos('Horas', d) : d.projetos;
    if (ehFuncionario || regra.escopo === 'Só as próprias') return d.registrosHoras.filter(r => r.colaborador === meuNome);
    if (regra.escopo === 'Todos') return d.registrosHoras;
    return d.registrosHoras.filter(r => projetos.some(p => p.cc === r.cc && p.nome === r.projeto));
  }

  function referencia(listaBase) {
    var maior = null;
    (listaBase || []).forEach(function (r) {
      if (!maior || r.data > maior) maior = r.data;
    });
    return maior ? new Date(maior + 'T00:00:00') : new Date();
  }

  function dentroDoPeriodo(iso, periodo, ref) {
    if (!periodo || periodo === 'todos') return true;
    var data = new Date(iso + 'T00:00:00');
    if (periodo === 'semana') {
      var ini = new Date(ref);
      var dia = ini.getDay();
      ini.setDate(ini.getDate() - (dia === 0 ? 6 : dia - 1));
      ini.setHours(0, 0, 0, 0);
      var fim = new Date(ini);
      fim.setDate(fim.getDate() + 7);
      return data >= ini && data < fim;
    }
    if (periodo === 'mes') {
      return data.getMonth() === ref.getMonth() && data.getFullYear() === ref.getFullYear();
    }
    return true;
  }

  function listar() {
    var lista = registros(dados.lerDados()).slice();
    var ref = referencia(lista);
    if (fPeriodo) lista = lista.filter(function (r) { return dentroDoPeriodo(r.data, fPeriodo.value, ref); });
    if (fColaborador && fColaborador.value) lista = lista.filter(function (r) { return r.colaborador === fColaborador.value; });
    if (fProjeto && fProjeto.value) lista = lista.filter(function (r) { return r.projeto === fProjeto.value; });
    if (fCentro && fCentro.value) lista = lista.filter(function (r) { return r.cc === fCentro.value; });
    lista.sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); });
    return lista;
  }

  function montarFiltros() {
    var d = dados.lerDados();
    if (fColaborador) {
      var nomes = {};
      registros(d).forEach(function (r) { nomes[r.colaborador] = true; });
      fColaborador.innerHTML = '<option value="">Colaborador: Todos</option>' +
        Object.keys(nomes).sort().map(function (n) {
          return '<option value="' + escapar(n) + '">Colaborador: ' + escapar(n.split(' ')[0]) + '</option>';
        }).join('');
    }
    if (fProjeto) {
      fProjeto.replaceChildren(new Option('Projeto: Todos',''));
      for (const nome of new Set(registros(d).map(r => r.projeto))) fProjeto.add(new Option('Projeto: '+nome,nome));
    }
    if (fCentro) {
      var ccs = {};
      registros(d).forEach(function (r) { if (r.cc && r.cc !== '—') ccs[r.cc] = true; });
      fCentro.innerHTML = '<option value="">Centro de custo: Todos</option>' +
        Object.keys(ccs).sort().map(function (c) {
          return '<option value="' + escapar(c) + '">Centro de custo: ' + escapar(c) + '</option>';
        }).join('');
    }
  }

  function colunas() {
    return ehFuncionario
      ? ['data', 'projeto', 'cc', 'descricao', 'inicio', 'fim', 'horas']
      : ['data', 'projeto', 'cc', 'colaborador', 'descricao', 'inicio', 'fim', 'horas', 'custo'];
  }

  function render() {
    var lista = listar();
    var cols = colunas();
    var d = dados.lerDados();
    var podeEditar = !CLIC.sessao.pode || CLIC.sessao.pode("Horas", "editar");
    var linhas = lista.map(function (r) {
      var h = fmt.duracaoEntre(r.inicio, r.fim);
      var celulas = {
        data: '<td>' + fmt.dataCurta(r.data) + '</td>',
        projeto: '<td>' + escapar(r.projeto) + '</td>',
        cc: '<td>' + escapar(r.cc) + '</td>',
        colaborador: '<td>' + escapar(r.colaborador) + '</td>',
        descricao: '<td>' + escapar(r.descricao) + '</td>',
        inicio: '<td>' + escapar(r.inicio) + '</td>',
        fim: '<td>' + escapar(r.fim) + '</td>',
        horas: '<td>' + fmt.horas(h) + '</td>',
        custo: '<td class="num">' + fmt.moeda(h * CLIC.custos.valor(d, r.colaborador, r.data)) + '</td>'
      };
      return '<tr>' + cols.map(function (c) { return celulas[c]; }).join('') +
        (podeEditar ? '<td><button class="acao-editar" type="button" data-editar="' + escapar(r.id) + '">Editar</button></td>' : '<td>—</td>') + '</tr>';
    });
    var temFiltro = !!((fPeriodo && fPeriodo.value && fPeriodo.value !== 'todos') ||
      (fColaborador && fColaborador.value) || (fProjeto && fProjeto.value) || (fCentro && fCentro.value));
    global.CLIC.tabela.barraLimpar(idFiltros, temFiltro, limparFiltros);
    global.CLIC.tabela.paginar({
      id: 'tabela-horas', linhas: linhas, colspan: cols.length + 1, comLimpar: temFiltro, rerender: render
    });
    var totalHoras = lista.reduce(function (s, r) { return s + fmt.duracaoEntre(r.inicio, r.fim); }, 0);
    if (totalEl) totalEl.textContent = 'Total no período: ' + fmt.horas(totalHoras);
  }

  function limparFiltros(campo) {
    var soCampo = campo && typeof campo.value === 'string';
    if (soCampo) {
      // o período usa "todos" como valor neutro
      var temTodos = campo.tagName === 'SELECT' &&
        [].some.call(campo.options, function (o) { return o.value === 'todos'; });
      campo.value = temTodos ? 'todos' : '';
    } else {
      if (fPeriodo) fPeriodo.value = 'todos';
      if (fColaborador) fColaborador.value = '';
      if (fProjeto) fProjeto.value = '';
      if (fCentro) fCentro.value = '';
    }
    salvarFiltros();
    global.CLIC.tabela.reiniciarPagina('tabela-horas');
    render();
  }

  function restaurarFiltros() {
    var f = global.CLIC.tabela.salvos(chavePagina);
    if (fPeriodo && f.periodo) fPeriodo.value = f.periodo;
    if (fColaborador && f.colaborador) fColaborador.value = f.colaborador;
    if (fProjeto && f.projeto) fProjeto.value = f.projeto;
    if (fCentro && f.centro) fCentro.value = f.centro;
  }

  function salvarFiltros() {
    global.CLIC.tabela.salvar(chavePagina, {
      periodo: fPeriodo ? fPeriodo.value : '',
      colaborador: fColaborador ? fColaborador.value : '',
      projeto: fProjeto ? fProjeto.value : '',
      centro: fCentro ? fCentro.value : ''
    });
  }

  [fPeriodo, fColaborador, fProjeto, fCentro].forEach(function (sel) {
    if (sel) sel.addEventListener('change', function () {
      global.CLIC.tabela.reiniciarPagina('tabela-horas');
      render();
      salvarFiltros();
    });
  });

  global.CLIC.tabela.atalhos({ principal: fProjeto || fPeriodo, aoEsc: limparFiltros });

  montarFiltros();
  restaurarFiltros();
  global.CLIC.tabela.ligarLimparVazio('tabela-horas', limparFiltros);
  render();
  global.CLIC.horas = {
    render: render,
    mostrarTodos: function () {
      if (fPeriodo) fPeriodo.value = 'todos';
      global.CLIC.tabela.reiniciarPagina('tabela-horas');
      render();
      salvarFiltros();
    }
  };
})(window);
