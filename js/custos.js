/* Histórico de valores em reais, com vigência inclusiva. */
(function () {
  const exemplos = {
    1: [['2026-01-01', 150]],
    2: [['2026-06-01', 130]],
    3: [['2026-08-01', 85]],
    4: [['2026-11-01', 90], ['2026-05-01', 80], ['2026-01-01', 70]],
    5: [['2026-09-01', 100]],
    6: [['2026-10-01', 120]]
  };
  function historico(usuario) {
    if (!usuario) return [];
    const valores = usuario.custosHora || (exemplos[usuario.id] || []).map(([data, valor]) => ({
      data, valor, autor: 'Carlos Milan', observacao: ''
    }));
    return valores.slice().sort((a, b) => b.data.localeCompare(a.data));
  }
  function valor(dados, nomeOuId, data) {
    const usuario = dados.usuarios.find(u => u.id === nomeOuId || u.nome === nomeOuId);
    const vigente = historico(usuario).find(item => item.data <= data);
    return vigente ? vigente.valor : (dados.valorHora ?? 90);
  }
  CLIC.custos = { historico, valor };
})();