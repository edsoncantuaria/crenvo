/* Crenvo — brief: o servidor gera um rascunho, a pessoa revisa, edita e agenda. */
(function (Crenvo) {
  const $ = (s) => document.querySelector(s);
  let editor = null;
  let briefAtual = "";
  let tomAtual = "caloroso";

  function recolher(sim) {
    $("#form").hidden = sim;
    $("#resumo").hidden = !sim;
    $("#resumo-texto").textContent = briefAtual;
  }
  function esqueleto() {
    $("#resultado").innerHTML = `<div class="sheet" aria-busy="true"><p class="eyebrow">Gerando rascunho</p><div class="progresso-linha" aria-hidden="true"><i></i></div><div class="esq" style="margin-top:12px"><i></i><i></i></div><p class="hint" style="margin-top:12px">O modelo está escrevendo. Leva alguns segundos e nada é descontado se falhar.</p></div>`;
  }
  function erroDaIa(erro) {
    $("#resultado").innerHTML = `<div class="sheet erro-ia" role="alert"><h2 class="h3">A IA não respondeu</h2><p>${Crenvo.esc(Crenvo.mensagemDe(erro))}</p><div><button class="btn btn--primary" type="button" id="repetir">Tentar de novo</button></div></div>`;
    $("#repetir").addEventListener("click", gerar);
  }
  function dicaDoPrazo(prazo, sugestao) {
    const fim = prazo % 60 ? Crenvo.hhmm(prazo) : `${prazo / 60}h`;
    if (prazo) return sugestao ? `Vale até as ${fim}. Sugestão: hoje às ${sugestao}.` : `Vale até as ${fim}, e não há horário livre antes disso hoje.`;
    return sugestao ? `Próximo horário livre hoje: ${sugestao}.` : "";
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
    $("#resultado").innerHTML = `<div class="sheet rascunho-gerado"><div class="cab"><div><p class="eyebrow">Rascunho gerado</p><h2 class="h3">Revise e escolha o horário</h2></div></div><div id="ed" class="ed"></div><div class="acoes-linha"><button class="btn btn--primary" type="button" id="agendar" aria-describedby="bloqueio">Agendar post</button><button class="btn" type="button" id="guardar">Salvar rascunho</button><button class="link link--quiet" type="button" id="descartar">Descartar</button></div><p class="err" id="bloqueio" hidden></p></div>`;
    editor = Crenvo.editor($("#ed"), post, {
      prefixo: "br",
      limite: g.prazo,
      dica: dicaDoPrazo(g.prazo, sugestao),
      origemDaVersao: "Escreve outro texto a partir do brief digitado.",
      gerarOutra: () => Crenvo.store.gerar(briefAtual, tomAtual),
      aoMudar: () => travarAgenda(),
    });
    travarAgenda();
    recolher(true);
    Crenvo.iniciarInfo($("#resultado"));
    $("#agendar").addEventListener("click", (e) => salvar(true, e.currentTarget));
    $("#guardar").addEventListener("click", (e) => salvar(false, e.currentTarget));
    $("#descartar").addEventListener("click", descartar);
    window.scrollTo({ top: 0, behavior: Crenvo.reduzMovimento() ? "auto" : "smooth" });
  }

  function travarAgenda() {
    const { canal, imagem } = editor.valores();
    const motivo = Crenvo.problemaDoCanal(canal, Crenvo.store.estado.canal, imagem);
    $("#agendar").disabled = !!motivo;
    $("#bloqueio").textContent = motivo;
    $("#bloqueio").hidden = !motivo;
  }

  async function descartar() {
    const sim = await Crenvo.confirmar({ titulo: "Descartar este rascunho?", texto: "O texto gerado não será salvo. O brief continua no campo para gerar outro.", confirmar: "Descartar", perigo: true });
    if (!sim) return;
    $("#resultado").innerHTML = "";
    recolher(false);
    $("#brief").focus();
  }

  function sucesso(post, agendar) {
    const quando = agendar ? `${Crenvo.rotuloDia(post.dia)} às ${post.hora}` : "";
    $("#resultado").innerHTML = `<div class="sheet sucesso" role="status"><p class="status status--${agendar ? "agendado" : "rascunho"}">${agendar ? "Agendado" : "Rascunho"}</p><h2 class="h3">${agendar ? `Agendado para ${Crenvo.esc(quando)}` : "Rascunho salvo"}</h2><p>${agendar ? "Quando o horário chegar, o post será publicado e registrado em Publicados." : "O rascunho fica disponível na agenda até escolher dia e horário."}</p><div class="acoes-linha"><a class="btn btn--primary" href="agenda.html${agendar ? `?dia=${post.dia}` : ""}">Ver na agenda</a><button class="link" type="button" id="outro">Escrever outro brief</button></div></div>`;
    $("#outro").addEventListener("click", () => { recolher(false); $("#brief").value = ""; $("#resultado").innerHTML = ""; $("#brief").focus(); });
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
      Crenvo.aviso(Crenvo.mensagemDe(erro));
    }
  }

  async function gerar() {
    const campo = $("#brief");
    const aviso = $("#brief-erro");
    Crenvo.erroCampo(aviso, campo, "");
    if (campo.value.trim().length < 12) { Crenvo.erroCampo(aviso, campo, "Conte um pouco mais: escreva pelo menos uma frase com o que quer comunicar."); campo.focus(); return; }
    briefAtual = campo.value.trim();
    tomAtual = document.querySelector("[name=tom]:checked").value;
    const botao = $("#gerar");
    botao.setAttribute("aria-busy", "true");
    botao.disabled = true;
    esqueleto();
    try {
      resultado(await Crenvo.store.gerar(briefAtual, tomAtual));
    } catch (erro) {
      if (erro.codigo === "ia_indisponivel" || erro.codigo === "sem_conexao") erroDaIa(erro);
      else { $("#resultado").innerHTML = ""; Crenvo.aviso(Crenvo.mensagemDe(erro)); }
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
    $("#editar-brief").addEventListener("click", () => { recolher(false); $("#brief").focus(); });
    $("#form").addEventListener("submit", (ev) => { ev.preventDefault(); gerar(); });
    $("#custo").textContent = `Custo estimado: ${Crenvo.dolar(Crenvo.regras.custoPorGeracao, 5)}`;
  }).catch((erro) => Crenvo.erroDeCarga(erro));
})(window.Crenvo);
