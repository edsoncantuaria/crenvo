/* Crenvo — publicados: histórico de posts publicados, agrupados por dia. */
(function (Crenvo) {
  const $ = (s) => document.querySelector(s);
  const t = Crenvo.t;
  let busca = "";

  const nomeDoDia = (id) => {
    const { hoje } = Crenvo.store.estado;
    const data = Crenvo.diaInfo(id).longo;
    if (id === hoje) return t("data.hojeTitulo", { data });
    if (id === Crenvo.somarDias(hoje, -1)) return t("data.ontemTitulo", { data });
    return data;
  };
  function cartao(p) {
    const imagem = p.imagem ? `<img class="pub-img" src="${p.imagem.url}" alt="${Crenvo.esc(t("pub.imagemAlt", { nome: p.imagem.nome }))}" width="96" height="96" loading="lazy" decoding="async">` : "";
    return `<article class="folha-post">${imagem}<div class="folha-post__corpo"><div class="cab-post"><span class="status status--publicado">${t("status.publicado")}</span><span class="num small mute">${p.hora}</span><span class="etiqueta">${Crenvo.icone(Crenvo.redeDe(p.canal))}${Crenvo.canalDe(p.canal)}</span></div><p>${Crenvo.esc(p.texto)}</p><p class="tags">${p.tags.map((tag) => `#${Crenvo.esc(tag)}`).join(" ")}</p>${p.link ? `<a class="link link--acao" href="${Crenvo.esc(p.link)}" target="_blank" rel="noopener noreferrer">${t("comum.verPublicacao")}</a>` : ""}</div><button class="icon-btn" type="button" data-menu="${p.id}" aria-label="${Crenvo.esc(t("pub.maisPara", { titulo: p.titulo }))}">${Crenvo.icone("pontos")}</button></article>`;
  }
  async function duplicar(p) {
    try { await Crenvo.store.duplicar(p.id); Crenvo.aviso(t("pub.duplicado"), { href: "agenda.html", rotulo: t("comum.abrirAgenda") }); } catch (erro) { Crenvo.avisarErro(erro); }
  }
  async function tirar(p) {
    const sim = await Crenvo.confirmar({ titulo: t("pub.tirarTitulo"), texto: t("pub.tirarTexto", { titulo: p.titulo }), confirmar: t("pub.tirarBotao"), perigo: true });
    if (!sim) return;
    try { await Crenvo.store.excluir(p.id); pintar(); Crenvo.aviso(t("pub.tirado")); } catch (erro) { Crenvo.avisarErro(erro); }
  }
  function pintar() {
    const { hoje, posts } = Crenvo.store.estado;
    const todos = posts.filter((p) => p.status === "publicado");
    const lista = todos.filter((p) => !busca || Crenvo.norm(`${p.titulo} ${p.texto} ${p.tags.join(" ")}`).includes(busca));
    $("#contagem").textContent = busca ? t("pub.contaBusca", { n: lista.length, total: todos.length }) : t("pub.conta", { n: todos.filter((p) => p.dia === hoje).length, total: todos.length });
    const raiz = $("#publicados");
    if (!todos.length) { raiz.innerHTML = `<div class="vazio"><h2 class="h3">${t("pub.vazio")}</h2><p>${t("pub.vazioTexto")}</p><a class="btn" href="agenda.html">${t("comum.abrirAgenda")}</a></div>`; return; }
    if (!lista.length) { raiz.innerHTML = `<div class="vazio"><h2 class="h3">${t("pub.nada")}</h2><p>${Crenvo.esc(t("pub.nadaTexto", { busca }))}</p><button class="btn" type="button" id="limpar">${t("agenda.limparBusca")}</button></div>`; $("#limpar").addEventListener("click", () => { busca = ""; $("#q").value = ""; pintar(); }); return; }
    const dias = [...new Set(lista.map((p) => p.dia))].sort().reverse();
    raiz.innerHTML = dias.map((d) => `<section class="pub-grupo" aria-labelledby="g-${d}"><h2 class="h3" id="g-${d}">${nomeDoDia(d)}</h2><div class="pub-grade">${lista.filter((p) => p.dia === d).sort((a, b) => b.hora.localeCompare(a.hora)).map(cartao).join("")}</div></section>`).join("");
    raiz.querySelectorAll("[data-menu]").forEach((b) => {
      const p = Crenvo.store.post(b.dataset.menu);
      Crenvo.menu(b, [{ rotulo: t("painel.duplicarRascunho"), icone: "copiar", acao: () => duplicar(p) }, "-", { rotulo: t("pub.tirarMenu"), icone: "lixo", perigo: true, acao: () => tirar(p) }]);
    });
  }

  Crenvo.montar("publicados").then(() => {
    $("#q").addEventListener("input", (e) => { busca = Crenvo.norm(e.target.value.trim()); pintar(); });
    $("#exportar").innerHTML = `${Crenvo.icone("baixar")}<span>${t("pub.exportar")}</span>`;
    Crenvo.menu($("#exportar"), [
      { rotulo: t("conta.exportarCsv"), icone: "baixar", acao: () => Crenvo.exportar("csv") },
      { rotulo: t("conta.exportarJson"), icone: "baixar", acao: () => Crenvo.exportar("json") },
    ]);
    pintar();
  }).catch((erro) => Crenvo.erroDeCarga(erro));
})(window.Crenvo);
