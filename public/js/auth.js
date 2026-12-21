/* Crenvo — entrada, cadastro, recuperação e nova senha. O servidor valida de novo; aqui é para avisar sem esperar. */
(function (Crenvo) {
  Crenvo.publica = true;
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const form = $("#form");
  const fluxo = form.dataset.fluxo;
  const banner = $("#banner");
  Crenvo.marcar();

  function mostrarBanner(texto, ok) {
    banner.className = `banner ${ok ? "banner--ok" : ""}`;
    banner.setAttribute("role", ok ? "status" : "alert");
    banner.innerHTML = `${Crenvo.icone(ok ? "check" : "alerta")}<span>${texto}</span>`;
    banner.hidden = false;
  }
  function erro(id, texto) { Crenvo.erroCampo(document.getElementById(`${id}-erro`), document.getElementById(id), texto); }
  const regras = {
    negocio: (v) => (v.trim().length < 2 ? "Diga o nome do negócio." : ""),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Confira o e-mail: algo como nome@dominio.com."),
    senha: (v) => (fluxo === "login" ? (v ? "" : "Digite a senha.") : v.length < 8 ? "Use pelo menos 8 caracteres." : ""),
    repetir: (v) => (v && v === $("#senha").value ? "" : "As duas senhas precisam ser iguais."),
    termos: () => ($("#termos").getAttribute("aria-checked") === "true" ? "" : "Marque o aceite para criar a conta."),
  };
  function validar() {
    let primeiro = null;
    Object.keys(regras).forEach((id) => {
      const campo = document.getElementById(id);
      if (!campo) return;
      const texto = regras[id](campo.value);
      erro(id, texto);
      if (texto && !primeiro) primeiro = campo;
    });
    if (primeiro) primeiro.focus();
    return !primeiro;
  }
  form.addEventListener("input", (e) => { if (regras[e.target.id]) erro(e.target.id, ""); });
  const termos = $("#termos");
  if (termos) termos.addEventListener("click", () => {
    termos.setAttribute("aria-checked", String(termos.getAttribute("aria-checked") !== "true"));
    erro("termos", "");
  });
  document.querySelectorAll("[data-ver]").forEach((b) => b.addEventListener("click", () => {
    const campo = document.getElementById(b.dataset.ver);
    const ver = campo.type === "password";
    campo.type = ver ? "text" : "password";
    b.setAttribute("aria-pressed", String(ver));
    b.setAttribute("aria-label", ver ? "Ocultar senha" : "Mostrar senha");
    b.innerHTML = Crenvo.icone(ver ? "olhoFechado" : "olho");
  }));
  const forca = $("#forca");
  if (forca) $("#senha").addEventListener("input", (e) => {
    const v = e.target.value;
    forca.dataset.n = [v.length >= 8, v.length >= 12, /\d/.test(v), /[^A-Za-z0-9]/.test(v)].filter(Boolean).length;
  });

  /** Só caminhos do próprio site: nunca leva a pessoa para fora depois do login. */
  const proximo = () => { const p = params.get("proximo"); return p && /^\/[A-Za-z0-9_\-./?=&%]*$/.test(p) && !p.startsWith("//") ? p : "agenda.html"; };
  const valor = (id) => document.getElementById(id).value;
  const ENVIO = {
    login: async () => { await Crenvo.api("/api/auth/entrar", { metodo: "POST", corpo: { email: valor("email"), senha: valor("senha") } }); location.href = proximo(); },
    registro: async () => { await Crenvo.api("/api/auth/registrar", { metodo: "POST", corpo: { negocio: valor("negocio"), email: valor("email"), senha: valor("senha") } }); location.href = "agenda.html"; },
    recuperar: async () => {
      await Crenvo.api("/api/auth/esqueci", { metodo: "POST", corpo: { email: valor("email") } });
      form.reset();
      mostrarBanner("Se houver uma conta com esse e-mail, o link chega em instantes. Ele vale por 1 hora e só pode ser usado uma vez.", true);
    },
    nova: async () => {
      await Crenvo.api("/api/auth/redefinir", { metodo: "POST", corpo: { token: params.get("token") || "", senha: valor("senha") } });
      form.reset();
      if (forca) forca.dataset.n = 0;
      mostrarBanner('Senha atualizada. <a class="link" href="login.html">Entrar agora</a>', true);
    },
  };
  function falha(e) {
    if (fluxo === "nova" && e.codigo === "token_invalido") { linkExpirado(); return; }
    if (fluxo === "registro" && e.codigo === "email_em_uso") { erro("email", Crenvo.mensagemDe(e)); $("#email").focus(); return; }
    mostrarBanner(Crenvo.esc(Crenvo.mensagemDe(e)));
  }
  function linkExpirado() {
    mostrarBanner('Este link expirou ou já foi usado. <a class="link" href="recuperar.html">Pedir um novo</a>');
    form.querySelectorAll("input, button").forEach((el) => { el.disabled = true; });
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    banner.hidden = true;
    if (!validar()) return;
    const botao = form.querySelector("[type=submit]");
    botao.setAttribute("aria-busy", "true");
    botao.disabled = true;
    try { await ENVIO[fluxo](); } catch (err) { falha(err); } finally { botao.removeAttribute("aria-busy"); botao.disabled = false; }
  });

  if (fluxo === "nova" && !params.get("token")) linkExpirado();
  if (fluxo !== "nova" && fluxo !== "recuperar") Crenvo.api("/api/auth/sessao").then((s) => { if (s.logado) location.replace("agenda.html"); }).catch(() => {});
})(window.Crenvo);
