(() => {
  'use strict';

  function contasIniciais() {
    return [
      ['1.1', 'Receitas de serviços', 'Receita', 'Direta', '1'],
      ['1.2', 'Receitas de consultoria', 'Receita', 'Direta', '1'],
      ['2.1', 'Licenças de software', 'Despesa', 'Direta', '2'],
      ['2.2', 'Hospedagem e infraestrutura', 'Despesa', 'Direta', '2'],
      ['2.3', 'Reembolsos de colaboradores', 'Reembolso', 'Direta', '2'],
      ['3.1', 'Aluguel do escritório', 'Despesa', 'Indireta', '3'],
      ['3.2', 'Energia e internet', 'Despesa', 'Indireta', '3']
    ].map(([codigo, nome, tipo, natureza, pai], index) => ({
      id: index + 1, codigo, nome, tipo, natureza, pai, status: 'Ativa'
    }));
  }

  function parceirosIniciais() {
    return [
      ['Indústria Delta Ltda.', '12.345.678/0001-90', 'Tomador'],
      ['Grupo Horizonte S.A.', '98.765.432/0001-10', 'Tomador'],
      ['Software House Nova', '45.678.912/0001-33', 'Prestador'],
      ['Cloud Hospedagem ME', '33.221.100/0001-55', 'Prestador'],
      ['Imobiliária Central', '11.222.333/0001-44', 'Prestador'],
      ['Comércio Aurora Ltda.', '77.888.999/0001-22', 'Tomador']
    ].map(([nome, documento, tipo], index) => ({
      id: index + 1, nome, documento, tipo, status: 'Ativo',
      email: index === 2 ? 'financeiro@softwarenova.com' : '',
      telefone: index === 2 ? '(11) 4002-8922' : ''
    }));
  }

  function ler() {
    const dados = CLIC.dados.lerDados();
    dados.contas ??= contasIniciais();
    dados.parceiros ??= parceirosIniciais();
    return dados;
  }

  function escapar(valor) {
    const span = document.createElement('span');
    span.textContent = String(valor ?? '');
    return span.innerHTML.replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  }

  CLIC.cadastrosFinanceiros = { ler, escapar };
})();
