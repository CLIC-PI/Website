/* Sessão de demonstração e contas locais deste navegador. */
(function (global) {
  'use strict';
  const CHAVE = 'clic.sessao';
  const normalizar = email => String(email || '').trim().toLowerCase();
  function cadastro(email) {
    return global.CLIC.dados?.lerDados().usuarios.find(u => normalizar(u.email) === normalizar(email));
  }
  function ler() {
    try {
      const sessao = JSON.parse(sessionStorage.getItem(CHAVE) || localStorage.getItem(CHAVE));
      if (!sessao) return null;
      const registro = sessao.id ? global.CLIC.dados?.lerDados().usuarios.find(u => u.id === sessao.id) : cadastro(sessao.email);
      if (registro?.status === 'Inativo' || (sessao.id && !registro)) { limpar(); return null; }
      return registro ? publico(registro) : sessao;
    } catch { return null; }
  }
  function publico(u) { return { id: u.id, nome: u.nome, perfil: u.perfil, email: u.email }; }
  function gravar(usuario, manter) {
    limpar();
    (manter ? localStorage : sessionStorage).setItem(CHAVE, JSON.stringify(publico(usuario)));
  }
  function limpar() { sessionStorage.removeItem(CHAVE); localStorage.removeItem(CHAVE); }
  function iniciais(nome) {
    const partes = String(nome || '').trim().split(/\s+/);
    return (partes[0][0] + (partes.length > 1 ? partes.at(-1)[0] : '')).toUpperCase();
  }
  function aleatorio() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  }
  async function derivar(senha, sal) {
    const enc = new TextEncoder();
    const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(sal), iterations: 210000, hash: 'SHA-256' }, chave, 256);
    return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('');
  }
  async function definirSenha(usuario, senha) {
    usuario.sal = aleatorio();
    usuario.senhaHash = await derivar(senha, usuario.sal);
  }
  async function autenticar(email, senha) {
    const u = cadastro(email);
    if (!u || u.status === 'Inativo') return { erro: 'Conta indisponível. Confira o e-mail ou crie uma conta.' };
    if (u.senhaHash && await derivar(senha, u.sal) !== u.senhaHash) return { erro: 'E-mail ou senha incorretos.' };
    return { usuario: publico(u) };
  }
  function pode(tela, acao = 'ver') {
    const s = ler();
    if (!s) return false;
    const u = cadastro(s.email) || s;
    return !!global.CLIC.permissoes?.regra(u, tela)?.[acao];
  }
  function projetos(tela, dados) {
    const s = ler();
    if (!s) return [];
    const u = cadastro(s.email) || s;
    const regra = global.CLIC.permissoes?.regra(u, tela);
    if (!regra?.ver) return [];
    if (regra.escopo === 'Todos') return dados.projetos;
    const nomes = [u.nome];
    if (u.id === 1) nomes.push('Carlos Eduardo');
    return dados.projetos.filter(p => (u.id && p.criadorId === u.id) || nomes.includes(p.responsavel) || p.equipe?.includes(u.id) ||
      dados.registrosHoras.some(r => nomes.includes(r.colaborador) && r.projeto === p.nome && r.cc === p.cc));
  }
  const inicioPorPerfil = perfil => perfil === 'Funcionário' ? 'horas-funcionario.html' : 'dashboard-financeiro.html';
  function preencherSidebar() {
    const u = ler();
    if (!u) return;
    for (const [classe, valor] of [['nome', u.nome], ['cargo', u.perfil], ['avatar', iniciais(u.nome)]]) {
      const el = document.querySelector('.clic-sidebar__' + classe);
      if (el) el.textContent = valor;
    }
  }
  global.CLIC ||= {};
  global.CLIC.sessao = { CHAVE, ler, gravar, limpar, iniciais, autenticar, definirSenha, aleatorio, derivar, pode, projetos,
    cadastro, existeConta: email => !!cadastro(email), inicioPorPerfil, preencherSidebar,
    exigirSessao() { const s = ler(); if (!s) location.replace('entrar.html'); return s; }
  };
  document.addEventListener('DOMContentLoaded', preencherSidebar);
})(window);
