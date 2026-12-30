/* Crenvo — idioma da interface (cookie crenvo_lang; sem preferência, inglês), textos, datas e números. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const LOCALES = { en: "en", pt: "pt-BR", es: "es" };
  const salvo = /(?:^|;\s*)crenvo_lang=(en|pt|es)(?:;|$)/.exec(document.cookie);
  Crenvo.lingua = salvo ? salvo[1] : "en";
  Crenvo.locale = LOCALES[Crenvo.lingua];
  Crenvo.NOMES_DE_IDIOMA = { en: "English", pt: "Português", es: "Español" };
  document.documentElement.lang = Crenvo.locale;

  const plural = new Intl.PluralRules(Crenvo.locale);

  /** Texto da chave com `{variáveis}`. Com `n` numérico, usa `chave.one` / `chave.other` quando existirem. */
  Crenvo.t = (chave, vars = {}) => {
    const dic = Crenvo.IDIOMAS[Crenvo.lingua];
    const forma = typeof vars.n === "number" ? dic[`${chave}.${plural.select(vars.n) === "one" ? "one" : "other"}`] : undefined;
    const texto = forma ?? dic[chave] ?? chave;
    return texto.replace(/\{(\w+)\}/g, (achado, nome) => vars[nome] ?? achado);
  };

  /** Aplica `data-t` (conteúdo) e `data-t-attr="atributo:chave;..."` no HTML estático. */
  Crenvo.traduzir = (raiz) => {
    raiz.querySelectorAll("[data-t]").forEach((el) => { el.textContent = Crenvo.t(el.dataset.t); });
    raiz.querySelectorAll("[data-t-attr]").forEach((el) => {
      el.dataset.tAttr.split(";").forEach((par) => {
        const [atributo, chave] = par.split(":");
        el.setAttribute(atributo, Crenvo.t(chave));
      });
    });
  };

  Crenvo.definirLingua = (lingua) => {
    if (lingua === Crenvo.lingua) return;
    document.cookie = `crenvo_lang=${lingua}; Path=/; Max-Age=31536000; SameSite=Lax`;
    location.reload();
  };

  /* O servidor grava atividade e motivos de falha em português; aqui eles voltam no idioma da tela. */
  const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const PADROES = Object.entries(Crenvo.IDIOMAS.pt)
    .filter(([chave]) => chave.startsWith("srv."))
    .map(([chave, pt]) => ({ chave, re: new RegExp(`^${pt.split("{v}").map(escapar).join("([\\s\\S]*)")}$`) }));
  Crenvo.textoDoServidor = (texto) => {
    for (const { chave, re } of PADROES) {
      const achado = re.exec(texto);
      if (!achado) continue;
      /* só o motivo da Meta é outra mensagem; nos demais, {v} é título ou nome digitado pelo usuário */
      return Crenvo.t(chave, { v: chave === "srv.metaRecusou" ? Crenvo.textoDoServidor(achado[1]) : achado[1] });
    }
    return texto;
  };

  const UTC = { timeZone: "UTC" };
  const instante = (id) => new Date(`${id}T00:00:00Z`);
  const formatar = (id, opcoes) => new Intl.DateTimeFormat(Crenvo.locale, { ...UTC, ...opcoes }).format(instante(id));
  const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  Crenvo.data = {
    semana: (id) => maiuscula(formatar(id, { weekday: "short" }).replace(".", "")),
    curta: (id) => formatar(id, { day: "numeric", month: "short" }),
    longa: (id) => maiuscula(formatar(id, { weekday: "long", day: "numeric", month: "long" })),
    mes: (id) => maiuscula(formatar(id, { month: "long", year: "numeric" })),
    diaMes: (id) => formatar(id, { day: "2-digit", month: "2-digit" }),
    inicial: (id) => formatar(id, { weekday: "narrow" }),
  };
  Crenvo.numero = (v, opcoes) => new Intl.NumberFormat(Crenvo.locale, opcoes).format(v);
  Crenvo.dolar = (v, casas) => Crenvo.numero(v, { style: "currency", currency: "USD", minimumFractionDigits: casas, maximumFractionDigits: casas });

  if (typeof document.querySelectorAll === "function") Crenvo.traduzir(document);
})(window.Crenvo);
