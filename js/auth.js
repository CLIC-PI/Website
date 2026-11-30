/* =====================================================
   CLIC — auth.js
   Login, criação de conta e recuperação de senha.
   A sessão é simulada em js/sessao.js.
   ===================================================== */
(function (global) {
  'use strict';

  var sessao = global.CLIC.sessao;
  function destinoAposLogin(usuario) {
    const destino = new URLSearchParams(location.search).get('destino');
    if (destino === 'usuarios' && sessao.pode('Usuários e perfis')) return 'usuarios.html';
    return sessao.inicioPorPerfil(usuario.perfil);
  }

  /* ---------- Já logado não vê login/criar conta ---------- */
  var ehEntrada = /entrar\.html$/.test(location.pathname) || /criar-conta\.html$/.test(location.pathname);
  var atual = sessao.ler();
  if (ehEntrada && atual) {
    location.replace(destinoAposLogin(atual));
    return;
  }

  /* ---------- Mostrar/ocultar senha ---------- */
  document.querySelectorAll('[data-olho]').forEach(function (btn) {
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', function () {
      var input = btn.parentElement.querySelector('input');
      if (!input) return;
      var visivel = input.type === 'text';
      input.type = visivel ? 'password' : 'text';
      btn.setAttribute('aria-pressed', visivel ? 'false' : 'true');
      btn.setAttribute('aria-label', visivel ? 'Mostrar senha' : 'Ocultar senha');
      btn.innerHTML = visivel
        ? '<svg class="ic ic-20" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>'
        : '<svg class="ic ic-20" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';
    });
  });

  /* ---------- Força da senha ---------- */
  document.querySelectorAll('[data-forca]').forEach(function (grupo) {
    var input = document.getElementById(grupo.getAttribute('data-forca'));
    if (!input) return;
    var segs = grupo.querySelectorAll('span');
    input.addEventListener('input', function () {
      var v = input.value;
      var pontos = 0;
      if (v.length >= 6) pontos++;
      if (v.length >= 10) pontos++;
      if (/[A-Z]/.test(v) && /[a-z]/.test(v)) pontos++;
      if (/[0-9]/.test(v) && /[^A-Za-z0-9]/.test(v)) pontos++;
      segs.forEach(function (s, i) { s.classList.toggle('on', i < pontos); });
    });
  });

  /* ---------- Validação ---------- */
  function marcarErro(campo, msg) {
    if (!campo) return;
    var wrap = campo.closest('.clic-campo');
    if (!wrap) return;
    wrap.classList.add('clic-campo--erro');
    var erro = wrap.querySelector('.clic-campo__erro');
    if (erro && msg) erro.textContent = msg;
    campo.setAttribute('aria-invalid', 'true');
  }
  function limparErro(campo) {
    var wrap = campo && campo.closest('.clic-campo');
    if (!wrap) return;
    wrap.classList.remove('clic-campo--erro');
    campo.removeAttribute('aria-invalid');
  }
  document.querySelectorAll('.clic-campo__input').forEach(function (c) {
    c.addEventListener('input', function () { limparErro(c); });
  });

  function emailValido(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  }

  function carregar(btn, texto) {
    btn.disabled = true;
    btn.classList.add('carregando');
    btn.dataset.original = btn.innerHTML;
    btn.innerHTML = '<svg class="ic ic-20" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>' + (texto || 'Carregando...');
  }
  function parar(btn) {
    btn.disabled = false;
    btn.classList.remove('carregando');
    if (btn.dataset.original) btn.innerHTML = btn.dataset.original;
  }

  /* ---------- Entrar ---------- */
  var formEntrar = document.getElementById('form-entrar');
  if (formEntrar) {
    formEntrar.addEventListener('submit', async function (e) {
      e.preventDefault();
      var email = document.getElementById('entrar-email');
      var senha = document.getElementById('entrar-senha');
      var manter = document.getElementById('entrar-manter');
      var ok = true;

      if (!emailValido(email.value.trim())) {
        marcarErro(email, 'Informe um e-mail válido.'); ok = false;
      }
      if (senha.value.length < 6) {
        marcarErro(senha, 'Use pelo menos 6 caracteres.'); ok = false;
      }
      if (!ok) {
        (email.closest('.clic-campo--erro') ? email : senha).focus();
        return;
      }

      var r = await sessao.autenticar(email.value, senha.value);
      if (r.erro) { marcarErro(senha, r.erro); return; }
      sessao.gravar(r.usuario, manter && manter.checked);

      var btn = formEntrar.querySelector('.clic-btn-auth');
      carregar(btn);
      setTimeout(function () {
        location.href = destinoAposLogin(r.usuario);
      }, 600);
    });
  }

  /* ---------- Criar conta ---------- */
  var formCriar = document.getElementById('form-criar');
  if (formCriar) {
    formCriar.addEventListener('submit', async function (e) {
      e.preventDefault();
      var nome = document.getElementById('criar-nome');
      var email = document.getElementById('criar-email');
      var senha = document.getElementById('criar-senha');
      var conf = document.getElementById('criar-confirmar');
      var termos = document.getElementById('criar-termos');
      var ok = true;

      if (!nome.value.trim()) { marcarErro(nome, 'Informe seu nome completo.'); ok = false; }
      if (!emailValido(email.value.trim())) { marcarErro(email, 'Informe um e-mail válido.'); ok = false; }
      if (senha.value.length < 8) { marcarErro(senha, 'Use pelo menos 8 caracteres.'); ok = false; }
      if (conf.value !== senha.value || !conf.value) { marcarErro(conf, 'As senhas não coincidem.'); ok = false; }
      if (!termos.checked) { termos.focus(); termos.setAttribute('aria-invalid', 'true'); ok = false; }

      if (!ok) {
        var primeiro = formCriar.querySelector('.clic-campo--erro .clic-campo__input');
        if (primeiro) primeiro.focus();
        return;
      }

      if (sessao.existeConta(email.value)) { marcarErro(email, 'Este e-mail já está cadastrado.'); return; }
      const btn = formCriar.querySelector('.clic-btn-auth');
      carregar(btn);
      const u = { id: Date.now(), email: email.value.trim().toLowerCase(), nome: nome.value.trim(), empresa: document.getElementById('criar-empresa').value.trim(), perfil: 'Gestor', status: 'Ativo', ultimoAcesso: '—' };
      const codigo = sessao.aleatorio().slice(0, 12);
      await sessao.definirSenha(u, senha.value);
      u.recuperacao = await sessao.derivar(codigo, u.sal);
      const dados = CLIC.dados.lerDados();
      dados.usuarios.push(u);
      CLIC.dados.salvarDados(dados);
      sessao.gravar(u, true);
      formCriar.replaceChildren();
      const aviso = document.createElement('p');
      aviso.textContent = 'Guarde seu código de recuperação em um lugar seguro. Ele permite redefinir sua senha neste navegador.';
      const chave = document.createElement('strong');
      chave.textContent = codigo;
      const continuar = document.createElement('a');
      continuar.className = 'clic-btn-auth';
      continuar.href = 'dashboard-financeiro.html';
      continuar.textContent = 'Acessar meus projetos';
      formCriar.append(aviso, chave, continuar);
    });
  }

  /* ---------- Esqueci senha (4 etapas) ---------- */
  let contaRecuperar, codigoLocal;
  var etapas = document.querySelectorAll('.auth-etapa');
  if (etapas.length) {
    var irPara = function (n) {
      etapas.forEach(function (et, i) { et.classList.toggle('ativa', i === n); });
      var foco = etapas[n].querySelector('input');
      if (foco) foco.focus();
    };

    var formEmail = document.getElementById('form-recuperar');
    if (formEmail) {
      formEmail.addEventListener('submit', async function (e) {
        e.preventDefault();
        var email = document.getElementById('rec-email');
        var valor = email.value.trim();

        if (!emailValido(valor)) {
          marcarErro(email, 'Informe um e-mail válido.');
          email.focus();
          return;
        }
        // B4: e-mail bem formado mas fora das contas do protótipo
        if (!sessao.existeConta(valor)) {
          marcarErro(email, 'Endereço de e-mail não cadastrado. Informe um e-mail válido.');
          email.focus();
          return;
        }

        contaRecuperar = sessao.cadastro(valor);
        codigoLocal = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
        document.getElementById('instrucao-codigo').textContent = contaRecuperar.recuperacao
          ? 'Informe o código de recuperação que você guardou ao criar a conta.'
          : 'Código de demonstração para esta conta local: ' + codigoLocal;
        document.querySelector('[data-reenviar]').hidden = !!contaRecuperar.recuperacao;
        var btn = formEmail.querySelector('.clic-btn-auth');
        carregar(btn);
        setTimeout(function () { parar(btn); irPara(1); }, 600);
      });
    }

    var formCodigo = document.getElementById('form-codigo');
    if (formCodigo) {
      formCodigo.addEventListener('submit', async function (e) {
        e.preventDefault();
        var cod = document.getElementById('rec-codigo');
        const valido = contaRecuperar?.recuperacao ? await sessao.derivar(cod.value.trim(), contaRecuperar.sal) === contaRecuperar.recuperacao : cod.value.trim() === codigoLocal;
        if (!valido) {
          marcarErro(cod, 'O código informado é inválido.');
          cod.focus();
          return;
        }
        var btn = formCodigo.querySelector('.clic-btn-auth');
        carregar(btn);
        setTimeout(function () { parar(btn); irPara(2); }, 600);
      });
    }

    var formNova = document.getElementById('form-nova-senha');
    if (formNova) {
      formNova.addEventListener('submit', async function (e) {
        e.preventDefault();
        var s1 = document.getElementById('nova-senha');
        var s2 = document.getElementById('nova-confirmar');
        var ok = true;
        if (s1.value.length < 6 || s1.value.length > 14) {
          marcarErro(s1, 'Digite uma senha entre 6 e 14 dígitos.'); ok = false;
        }
        if (s2.value !== s1.value || !s2.value) {
          marcarErro(s2, 'As senhas não coincidem.'); ok = false;
        }
        if (!ok) return;
        const conta = sessao.cadastro(contaRecuperar.email);
        if (!conta || conta.sal !== contaRecuperar.sal) { irPara(0); return; }
        const codigo = document.getElementById('rec-codigo').value.trim();
        await sessao.definirSenha(conta, s1.value);
        conta.recuperacao = await sessao.derivar(codigo, conta.sal);
        const dados = CLIC.dados.lerDados();
        dados.usuarios = dados.usuarios.map(u => u.id === conta.id ? conta : u);
        CLIC.dados.salvarDados(dados);
        var btn = formNova.querySelector('.clic-btn-auth');
        carregar(btn);
        setTimeout(function () { location.href = 'entrar.html?redefinida=1'; }, 600);
      });
    }

    document.querySelectorAll('[data-voltar]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        irPara(0);
      });
    });

    // Reenviar código
    document.querySelectorAll('[data-reenviar]').forEach(function (b) {
      b.addEventListener('click', function () {
        codigoLocal = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
        document.getElementById('instrucao-codigo').textContent = 'Novo código de demonstração: ' + codigoLocal;
      });
    });
  }

  /* ---------- Avisos vindos de outra tela ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    if (location.search.indexOf('redefinida=1') !== -1) {
      var titulo = document.getElementById('entrar-titulo');
      var sub = document.getElementById('entrar-sub');
      if (titulo) titulo.textContent = 'Senha redefinida com sucesso!';
      if (sub) sub.textContent = 'Entre para acessar seus projetos.';
      if (global.CLIC.toast) CLIC.toast('Senha redefinida com sucesso.', 'sucesso');
    }
    try {
      var aviso = sessionStorage.getItem('clic.aviso');
      if (aviso) {
        sessionStorage.removeItem('clic.aviso');
        if (global.CLIC.toast) CLIC.toast(aviso, 'info');
      }
    } catch (e) {}
  });
})(window);
