/* Tavri — brief: o servidor gera um rascunho, a pessoa revisa, edita e agenda. */
(function (Tavri) {
  const $ = (s) => document.querySelector(s);
  let editor = null;
  let briefAtual = "";
  let tomAtual = "caloroso";

  /* com o rascunho na tela, o brief vira uma linha: o foco passa a ser a revisão */
  function recolher(sim) {
    $("#form").hidden = sim;
    $("#resumo").hidden = !sim;
    $("#resumo-texto").textContent = briefAtual;
  }
  function esqueleto() {
    $("#resultado").innerHTML = `<div class="sheet" aria-busy="true"><p class="eyebrow">Sintonizando o rascunho</p><div class="sintonia" aria-hidden="true"><i></i></div><div class="esq" style="margin-top:12px"><i></i><i></i></div><p class="hint" style="margin-top:12px">O modelo está escrevendo. Leva alguns segundos e nada é cobrado se falhar.</p></div>`;
  }
  function erroDaIa(erro) {
    $("#resultado").innerHTML = `<div class="sheet erro-ia" role="alert"><h2 class="h3">A IA não respondeu</h2><p>${Tavri.esc(Tavri.mensagemDe(erro))}</p><div><button class="btn btn--primary" type="button" id="repetir">Tentar de novo</button></div></div>`;
    $("#repetir").addEventListener("click", gerar);
  }
  function dicaDoPrazo(prazo, sugestao) {
    const fim = prazo % 60 ? Tavri.hhmm(prazo) : `${prazo / 60}h`;
    if (prazo) return sugestao ? `Vale até as ${fim}. Sugestão: hoje às ${sugestao}.` : `Vale até as ${fim}, e não há horário livre antes disso hoje.`;
    return sugestao ? `Próximo horário livre hoje: ${sugestao}.` : "";
  }

  /* sem Instagram ligado à Página, o Facebook é o único canal que publica */
  function canalInicial() {
    const { canal } = Tavri.store.estado;
    return canal && !canal.igUserId ? "fb" : Tavri.regras.canais[0].id;
  }

  function resultado(g) {
    const { hoje } = Tavri.store.estado;
    const livre = Tavri.store.proximoLivre(hoje);
    /* brief com prazo ("até as 18h"): só sugere horário que ainda cabe antes do fim da promoção */
    const sugestao = livre && (!g.prazo || Tavri.min(livre) < g.prazo) ? livre : "";
    const post = { texto: g.texto, tags: g.tags, dia: hoje, hora: sugestao, titulo: g.titulo, canal: canalInicial() };
    $("#resultado").innerHTML = `<div class="sheet chanfro rascunho-gerado"><div class="cab"><div><p class="eyebrow">Rascunho gerado</p><h2 class="h3">Revise e escolha o horário</h2></div></div><div id="ed" class="ed"></div><div class="acoes-linha"><button class="btn btn--primary" type="button" id="agendar" aria-describedby="bloqueio">Colocar na grade</button><button class="btn" type="button" id="guardar">Salvar na gaveta</button><button class="link link--quiet" type="button" id="descartar">Descartar</button></div><p class="err" id="bloqueio" hidden></p></div>`;
    editor = Tavri.editor($("#ed"), post, {
      prefixo: "br",
      limite: g.prazo,
      dica: dicaDoPrazo(g.prazo, sugestao),
      origemDaVersao: "Escreve outro texto a partir do brief que você digitou.",
      gerarOutra: () => Tavri.store.gerar(briefAtual, tomAtual),
      aoMudar: () => travarGrade(),
    });
    travarGrade();
    recolher(true);
    Tavri.iniciarInfo($("#resultado"));
    $("#agendar").addEventListener("click", (e) => salvar(true, e.currentTarget));
    $("#guardar").addEventListener("click", (e) => salvar(false, e.currentTarget));
    $("#descartar").addEventListener("click", descartar);
    window.scrollTo({ top: 0, behavior: Tavri.reduzMovimento() ? "auto" : "smooth" });
  }

  /* sem conta ou imagem que o canal exige, a grade fica travada e o motivo aparece junto do botão */
  function travarGrade() {
    const { canal, imagem } = editor.valores();
    const motivo = Tavri.problemaDoCanal(canal, Tavri.store.estado.canal, imagem);
    $("#agendar").disabled = !!motivo;
    $("#bloqueio").textContent = motivo;
    $("#bloqueio").hidden = !motivo;
  }

  async function descartar() {
    const sim = await Tavri.confirmar({ titulo: "Descartar este rascunho?", texto: "O texto gerado não é salvo. O brief continua na caixa para você gerar outro.", confirmar: "Descartar", perigo: true });
    if (!sim) return;
    $("#resultado").innerHTML = "";
    recolher(false);
    $("#brief").focus();
  }

  function sucesso(post, agendar) {
    const quando = agendar ? `${Tavri.rotuloDia(post.dia)} às ${post.hora}` : "";
    $("#resultado").innerHTML = `<div class="sheet chanfro sucesso" role="status"><p class="status status--${agendar ? "grade" : "gaveta"}">${agendar ? "Na grade" : "Na gaveta"}</p><h2 class="h3">${agendar ? `Entra no ar ${Tavri.esc(quando)}` : "Rascunho guardado"}</h2><p>${agendar ? "Quando o horário chegar, o post aparece no mural." : "Ele espera na gaveta até você escolher dia e horário."}</p><div class="acoes-linha"><a class="btn btn--primary" href="escaleta.html${agendar ? `?dia=${post.dia}` : ""}">Ver na escaleta</a><button class="link" type="button" id="outro">Escrever outro brief</button></div></div>`;
    $("#outro").addEventListener("click", () => { recolher(false); $("#brief").value = ""; $("#resultado").innerHTML = ""; $("#brief").focus(); });
  }
  async function salvar(agendar, botao) {
    if (!editor.validar(null, agendar)) return;
    const v = editor.valores();
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    try {
      const post = await Tavri.store.salvarPost(null, v, agendar ? { tipo: "grade", dia: v.dia, hora: v.hora } : { tipo: "gaveta" });
      Tavri.atualizarConta(false);
      sucesso(post, agendar);
    } catch (erro) {
      botao.disabled = false;
      botao.removeAttribute("aria-busy");
      Tavri.aviso(Tavri.mensagemDe(erro));
    }
  }

  async function gerar() {
    const campo = $("#brief");
    const aviso = $("#brief-erro");
    Tavri.erroCampo(aviso, campo, "");
    if (campo.value.trim().length < 12) { Tavri.erroCampo(aviso, campo, "Conte um pouco mais: escreva pelo menos uma frase com o que quer comunicar."); campo.focus(); return; }
    briefAtual = campo.value.trim();
    tomAtual = document.querySelector("[name=tom]:checked").value;
    const botao = $("#gerar");
    botao.setAttribute("aria-busy", "true");
    botao.disabled = true;
    esqueleto();
    try {
      resultado(await Tavri.store.gerar(briefAtual, tomAtual));
    } catch (erro) {
      if (erro.codigo === "ia_indisponivel" || erro.codigo === "sem_conexao") erroDaIa(erro);
      else { $("#resultado").innerHTML = ""; Tavri.aviso(Tavri.mensagemDe(erro)); }
    } finally {
      botao.removeAttribute("aria-busy");
      botao.disabled = false;
    }
  }

  Tavri.montar("brief").then(() => {
    Tavri.atualizarConta(false);
    document.querySelectorAll("[data-exemplo]").forEach((b) => b.addEventListener("click", () => {
      $("#brief").value = b.dataset.exemplo;
      Tavri.erroCampo($("#brief-erro"), $("#brief"), "");
      $("#brief").focus();
    }));
    $("#editar-brief").addEventListener("click", () => { recolher(false); $("#brief").focus(); });
    $("#form").addEventListener("submit", (ev) => { ev.preventDefault(); gerar(); });
    $("#custo").textContent = `Custo estimado: ${Tavri.dolar(Tavri.regras.custoPorGeracao, 5)}`;
  }).catch((erro) => Tavri.erroDeCarga(erro));
})(window.Tavri);
