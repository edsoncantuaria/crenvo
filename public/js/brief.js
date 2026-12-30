/* Crenvo — brief: o servidor gera um rascunho, a pessoa revisa, edita e agenda. */
(function (Crenvo) {
  const $ = (s) => document.querySelector(s);
  const t = Crenvo.t;
  let editor = null;
  let briefAtual = "";
  let tomAtual = "caloroso";
  let idiomaAtual = Crenvo.lingua;

  const vazio = () => { $("#resultado").innerHTML = `<div class="vazio"><p>${t("brief.vazio")}</p></div>`; };
  function esqueleto() {
    $("#resultado").innerHTML = `<div class="sheet gerando" aria-busy="true"><p class="eyebrow">${t("brief.gerando")}</p><div class="esq"><i></i><i></i></div><p class="hint">${t("brief.escrevendo")}</p></div>`;
  }
  function erroDaIa(erro) {
    $("#resultado").innerHTML = `<div class="sheet erro-ia" role="alert"><h2 class="h3">${t("brief.falhou")}</h2><p>${Crenvo.esc(Crenvo.mensagemDe(erro))}</p><div><button class="btn btn--primary" type="button" id="repetir">${t("comum.tentarNovamente")}</button></div></div>`;
    $("#repetir").addEventListener("click", gerar);
  }
  function dicaDoPrazo(prazo, sugestao) {
    const fim = Crenvo.hhmm(prazo);
    if (prazo) return sugestao ? t("brief.prazoCom", { prazo: fim, hora: sugestao }) : t("brief.prazoSem", { prazo: fim });
    return sugestao ? t("brief.proximoLivre", { hora: sugestao }) : "";
  }

  function canalInicial() {
    const { canal } = Crenvo.store.estado;
    return canal && !canal.igUserId ? "fb" : Crenvo.regras.canais[0].id;
  }

  function resultado(g) {
    const { hoje } = Crenvo.store.estado;
    const livre = Crenvo.store.proximoLivre(hoje);
    const sugestao = livre && (!g.prazo || Crenvo.min(livre) < g.prazo) ? livre : "";
    const post = { texto: g.texto, tags: g.tags, dia: hoje, hora: sugestao, titulo: g.titulo, canal: canalInicial() };
    $("#resultado").innerHTML = `<div class="sheet rascunho-gerado"><div><p class="eyebrow">${t("brief.gerado")}</p><h2 class="h3">${t("brief.revise")}</h2></div><div id="ed" class="ed"></div><div class="acoes-linha"><button class="btn btn--primary" type="button" id="agendar" aria-describedby="bloqueio">${t("painel.agendar")}</button><button class="btn" type="button" id="guardar">${t("painel.salvarRascunho")}</button><button class="link link--quiet" type="button" id="descartar">${t("brief.descartar")}</button></div><p class="err" id="bloqueio" hidden></p></div>`;
    editor = Crenvo.editor($("#ed"), post, {
      prefixo: "br",
      limite: g.prazo,
      dica: dicaDoPrazo(g.prazo, sugestao),
      origemDaVersao: t("ed.origemBrief"),
      gerarOutra: () => Crenvo.store.gerar(briefAtual, tomAtual, idiomaAtual),
      aoMudar: () => travarAgenda(),
    });
    travarAgenda();
    Crenvo.iniciarInfo($("#resultado"));
    $("#agendar").addEventListener("click", (e) => salvar(true, e.currentTarget));
    $("#guardar").addEventListener("click", (e) => salvar(false, e.currentTarget));
    $("#descartar").addEventListener("click", descartar);
    $("#resultado").scrollIntoView({ block: "nearest", behavior: Crenvo.reduzMovimento() ? "auto" : "smooth" });
  }

  function travarAgenda() {
    const { canal, imagem } = editor.valores();
    const motivo = Crenvo.problemaDoCanal(canal, Crenvo.store.estado.canal, imagem);
    $("#agendar").disabled = !!motivo;
    $("#bloqueio").textContent = motivo;
    $("#bloqueio").hidden = !motivo;
  }

  async function descartar() {
    const sim = await Crenvo.confirmar({ titulo: t("brief.descartarTitulo"), texto: t("brief.descartarTexto"), confirmar: t("brief.descartar"), perigo: true });
    if (!sim) return;
    vazio();
    $("#brief").focus();
  }

  function sucesso(post, agendar) {
    const titulo = agendar ? t("brief.agendadoPara", { quando: Crenvo.rotuloDia(post.dia), hora: post.hora }) : t("brief.rascunhoSalvo");
    $("#resultado").innerHTML = `<div class="sheet sucesso" role="status"><p class="status status--${agendar ? "agendado" : "rascunho"}">${t(agendar ? "status.agendado" : "status.rascunho")}</p><h2 class="h3">${Crenvo.esc(titulo)}</h2><p>${t(agendar ? "brief.agendadoTexto" : "brief.rascunhoTexto")}</p><div class="acoes-linha"><a class="btn btn--primary" href="agenda.html${agendar ? `?dia=${post.dia}` : ""}">${t("brief.verAgenda")}</a><button class="link" type="button" id="outro">${t("brief.outro")}</button></div></div>`;
    $("#outro").addEventListener("click", () => { $("#brief").value = ""; vazio(); $("#brief").focus(); });
  }
  async function salvar(agendar, botao) {
    if (!editor.validar(null, agendar)) return;
    const v = editor.valores();
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    try {
      const post = await Crenvo.store.salvarPost(null, v, agendar ? { tipo: "agenda", dia: v.dia, hora: v.hora } : { tipo: "rascunho" });
      sucesso(post, agendar);
    } catch (erro) {
      botao.disabled = false;
      botao.removeAttribute("aria-busy");
      Crenvo.avisarErro(erro);
    }
  }

  async function gerar() {
    const campo = $("#brief");
    const aviso = $("#brief-erro");
    Crenvo.erroCampo(aviso, campo, "");
    if (campo.value.trim().length < 12) { Crenvo.erroCampo(aviso, campo, t("campo.brief")); campo.focus(); return; }
    briefAtual = campo.value.trim();
    tomAtual = document.querySelector("[name=tom]:checked").value;
    idiomaAtual = document.querySelector("[name=idioma]:checked").value;
    const botao = $("#gerar");
    botao.setAttribute("aria-busy", "true");
    botao.disabled = true;
    esqueleto();
    try {
      resultado(await Crenvo.store.gerar(briefAtual, tomAtual, idiomaAtual));
    } catch (erro) {
      if (erro.codigo === "ia_indisponivel" || erro.codigo === "sem_conexao") erroDaIa(erro);
      else { vazio(); Crenvo.avisarErro(erro); }
    } finally {
      botao.removeAttribute("aria-busy");
      botao.disabled = false;
    }
  }

  Crenvo.montar("brief").then(() => {
    document.querySelectorAll("[data-exemplo]").forEach((b) => b.addEventListener("click", () => {
      $("#brief").value = b.dataset.exemplo;
      Crenvo.erroCampo($("#brief-erro"), $("#brief"), "");
      $("#brief").focus();
    }));
    vazio();
    $(`[name=idioma][value="${Crenvo.lingua}"]`).checked = true;
    $("#form").addEventListener("submit", (ev) => { ev.preventDefault(); gerar(); });
    $("#custo").textContent = t("brief.custo", { valor: Crenvo.dolar(Crenvo.regras.custoPorGeracao, 5) });
  }).catch((erro) => Crenvo.erroDeCarga(erro));
})(window.Crenvo);
