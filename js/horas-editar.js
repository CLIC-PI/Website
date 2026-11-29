(function () {
  const tabela = document.getElementById('tabela-horas');
  if (!tabela) return;
  const proprio = tabela.dataset.escopo === 'proprio';
  const pode = acao => !CLIC.sessao.pode || CLIC.sessao.pode('Horas', acao);
  const dialog = document.createElement('dialog');
  dialog.className = 'hu-dialog';
  dialog.setAttribute('aria-labelledby', 'editar-hora-titulo');
  dialog.innerHTML = `<h2 id="editar-hora-titulo">Editar registro de horas</h2><p id="origem-hora"></p>
    <form><label class="hu-wide">Colaborador<input class="clic-input" name="colaborador" readonly></label>
    <label>Projeto<select class="clic-input" name="projeto" required></select></label>
    <label>Centro de custo<select class="clic-input" name="cc" required></select></label>
    <label>Data<input class="clic-input" type="date" name="data" required></label>
    <label>Duração<output class="clic-input" name="duracao"></output></label>
    <label>Início<input class="clic-input" type="time" name="inicio" required></label>
    <label>Fim<input class="clic-input" type="time" name="fim" required></label>
    <label class="hu-wide">Descrição<textarea class="clic-input" name="descricao" required></textarea></label>
    <div class="hu-bar hu-wide"><button type="button" class="acao-excluir" data-remover>Excluir registro</button>
    <button class="clic-btn-app" type="submit">Salvar alterações</button><button class="clic-btn-app clic-btn-app--contorno" type="button" data-fechar>Cancelar</button></div></form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form'), campos = form.elements;
  let registro;
  function projetos(d) { return CLIC.sessao.projetos ? CLIC.sessao.projetos('Horas',d) : d.projetos; }
  function permitido(r,d) {
    if (!r) return false;
    const s = CLIC.sessao.ler();
    const u = d.usuarios.find(u=>u.email===s?.email) || s;
    const escopo = CLIC.permissoes.regra(u,'Horas').escopo;
    if (proprio || escopo === 'Só as próprias') return r.colaborador === s?.nome;
    return escopo === 'Todos' || projetos(d).some(p=>p.nome===r.projeto && p.cc===r.cc);
  }
  function atualizarCentros() {
    const d = CLIC.dados.lerDados();
    const ccs = projetos(d).filter(p => p.nome === campos.projeto.value).map(p=>p.cc);
    if (campos.projeto.value === registro.projeto) ccs.push(registro.cc);
    campos.cc.replaceChildren(...Array.from(new Set(ccs), n=>new Option(n,n)));
  }
  function duracao() {
    const h = CLIC.fmt.duracaoEntre(campos.inicio.value,campos.fim.value);
    campos.duracao.value = CLIC.fmt.horas(h);
    campos.fim.setCustomValidity(h > 0 ? '' : 'Informe um fim posterior ao início.');
  }
  campos.inicio.oninput = campos.fim.oninput = duracao;
  campos.projeto.onchange = atualizarCentros;
  tabela.addEventListener('click', e => {
    const botao = e.target.closest('[data-editar]');
    if (!botao || !pode('editar')) return;
    const d = CLIC.dados.lerDados();
    registro = d.registrosHoras.find(r=>String(r.id)===botao.dataset.editar);
    if (!permitido(registro,d)) return;
    campos.projeto.replaceChildren(...Array.from(new Set([registro.projeto,...projetos(d).map(p=>p.nome)]),n=>new Option(n,n)));
    campos.projeto.value = registro.projeto;
    atualizarCentros();
    for (const chave of ['colaborador','projeto','cc','data','inicio','fim','descricao']) campos[chave].value = registro[chave];
    dialog.querySelector('#origem-hora').textContent = 'Registro de '+CLIC.fmt.dataCurta(registro.data)+' · '+registro.colaborador;
    dialog.querySelector('[data-remover]').hidden = !pode('excluir');
    duracao();
    dialog.showModal();
  });
  dialog.querySelector('[data-fechar]').onclick = ()=>dialog.close();
  dialog.querySelector('[data-remover]').onclick = ()=>{
    if (!pode('excluir') || !confirm('Excluir este registro de horas?')) return;
    const d=CLIC.dados.lerDados();
    if (!permitido(d.registrosHoras.find(r=>r.id===registro.id),d)) return;
    d.registrosHoras=d.registrosHoras.filter(r=>r.id!==registro.id);
    CLIC.dados.salvarDados(d);
    dialog.close();
    CLIC.horas.render();
    CLIC.toast('Registro excluído.', 'sucesso');
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const d=CLIC.dados.lerDados();
    const atual=d.registrosHoras.find(r=>r.id===registro.id);
    if (!pode('editar') || !permitido(atual,d)) return;
    if (!campos.descricao.value.trim()) { campos.descricao.focus(); return; }
    for (const chave of ['projeto','cc','data','inicio','fim','descricao']) atual[chave]=campos[chave].value.trim();
    CLIC.dados.salvarDados(d);
    dialog.close();
    CLIC.horas.render();
    CLIC.toast('Registro atualizado.', 'sucesso');
  };
})();