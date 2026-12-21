/* Crenvo — drawer lateral da agenda (folha inferior no celular): abre um post no editor e executa as ações dele. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const $ = (s) => document.querySelector(s);
  const TITULO = {
    rascunho: () => "Rascunho",
    agendado: (p) => `Post das ${p.hora}`,
    enviando: (p) => `Enviando o post das ${p.hora}`,
    falha: (p) => `Post das ${p.hora}`,
    publicado: (p) => `Publicado às ${p.hora}`,
  };
  const PRINCIPAL = { rascunho: "Agendar post", agendado: "Salvar alterações", enviando: "", falha: "Reagendar", publicado: "" };

  Crenvo.criarPainel = function (cb) {
    const painel = $("#painel");
    let aberto = null;

    function fechar() {
      if (!aberto) return;
      const voltar = aberto.gatilho;
      aberto = null;
      cb.marcar(null);
      painel.classList.remove("aberto");
      painel.setAttribute("aria-hidden", "true");
      painel.inert = true;
      $("#cobertura").classList.remove("ativa");
      $("#shell").classList.remove("com-painel");
      document.body.style.overflow = "";
      if (voltar && document.contains(voltar)) voltar.focus();
    }
    async function podeDescartar() {
      if (!aberto || !aberto.editor.sujo()) return true;
      return Crenvo.confirmar({ titulo: "Descartar as alterações?", texto: "Há mudanças não salvas neste post. Se continuar, elas serão perdidas.", confirmar: "Descartar alterações", perigo: true });
    }
    async function fecharSeguro() {
      if (!(await podeDescartar())) return false;
      fechar();
      return true;
    }
    async function tentarAbrir(id, gatilho) {
      if (aberto && aberto.post.id === id) return;
      if (!(await podeDescartar())) return;
      abrir(id, gatilho);
    }

    async function executar(botao, acao) {
      if (botao) { botao.disabled = true; botao.setAttribute("aria-busy", "true"); }
      try {
        const resultado = await acao();
        fechar();
        cb.depois(resultado);
      } catch (erro) {
        Crenvo.aviso(Crenvo.mensagemDe(erro));
      } finally {
        if (botao) { botao.disabled = false; botao.removeAttribute("aria-busy"); }
      }
    }
    const confirmar = (post, botao) => {
      const e = aberto.editor;
      if (!e.validar(post.id, true)) return;
      const v = e.valores();
      return executar(botao, async () => {
        await Crenvo.store.salvarPost(post.id, v, { tipo: "agenda", dia: v.dia, hora: v.hora });
        return { dia: v.dia, id: post.id, aviso: post.status === "agendado" ? "Alterações salvas." : `Agendado para ${Crenvo.rotuloDia(v.dia)} às ${v.hora}.` };
      });
    };
    const salvarRascunho = (post, botao) => {
      if (!aberto.editor.validar(post.id, false)) return;
      return executar(botao, async () => {
        await Crenvo.store.salvarPost(post.id, aberto.editor.valores(), { tipo: "rascunho" });
        return { aviso: "Rascunho salvo." };
      });
    };
    const cancelarAgendamento = (post) => executar(null, async () => {
      await Crenvo.store.salvarPost(post.id, { titulo: post.titulo, texto: post.texto, tags: post.tags, canal: post.canal }, { tipo: "rascunho" });
      return { aviso: "Agendamento cancelado. O post voltou para rascunhos." };
    });
    const duplicar = (post) => executar(null, async () => {
      await Crenvo.store.duplicar(post.id);
      return { aviso: "Duplicado em rascunhos." };
    });
    async function excluir(post) {
      const sim = await Crenvo.confirmar({ titulo: "Excluir este post?", texto: `“${post.titulo}” será removido e não pode ser recuperado. Para apenas trocar o horário, use Salvar alterações.`, confirmar: "Excluir post", perigo: true });
      if (sim) await executar(null, async () => { await Crenvo.store.excluir(post.id); return { aviso: "Post excluído." }; });
    }

    function rodape(post) {
      const itens = [];
      itens.push({ rotulo: post.status === "publicado" ? "Duplicar como rascunho" : "Duplicar", icone: "copiar", acao: () => duplicar(post) });
      if (post.status === "enviando") itens.length = 1;
      if (post.status === "agendado") itens.push({ rotulo: "Cancelar agendamento", icone: "voltar", acao: () => cancelarAgendamento(post) });
      if (post.status !== "publicado" && post.status !== "enviando") itens.push("-", { rotulo: post.status === "rascunho" ? "Excluir rascunho…" : "Excluir post…", icone: "lixo", perigo: true, acao: () => excluir(post) });
      const principal = PRINCIPAL[post.status];
      $("#p-pe").innerHTML = `${principal ? `<button class="btn btn--primary" type="button" id="p-ok">${principal}</button>` : ""}${post.status === "rascunho" ? `<button class="btn" type="button" id="p-rascunho">Salvar rascunho</button>` : ""}<div class="menu-wrap"><button class="icon-btn" type="button" id="p-mais" aria-label="Mais ações">${Crenvo.icone("pontos")}</button></div>`;
      Crenvo.menu($("#p-mais"), itens);
      if ($("#p-ok")) $("#p-ok").addEventListener("click", (e) => confirmar(post, e.currentTarget));
      if ($("#p-rascunho")) $("#p-rascunho").addEventListener("click", (e) => salvarRascunho(post, e.currentTarget));
    }

    function marcarSujo() {
      const sujo = aberto.editor.sujo();
      $("#p-sujo").hidden = !sujo;
      if (aberto.post.status === "agendado" && $("#p-ok")) $("#p-ok").disabled = !sujo;
    }

    function abrir(id, gatilho) {
      const post = Crenvo.store.post(id);
      if (!post) return;
      aberto = { post, gatilho };
      const st = Crenvo.STATUS[post.status];
      const livre = post.status === "falha" ? Crenvo.store.proximoLivre(Crenvo.store.estado.hoje, post.id) : "";
      const inicial = livre ? { ...post, dia: Crenvo.store.estado.hoje, hora: livre } : post;
      const soLeitura = post.status === "publicado" || post.status === "enviando";
      $("#p-status").className = `status status--${st.classe}`;
      $("#p-status").textContent = st.rotulo;
      $("#p-titulo").textContent = TITULO[post.status](post);
      $("#p-corpo").innerHTML = `${post.status === "falha" ? `<div class="aviso-erro" role="alert"><strong>Não foi publicado</strong><span>${Crenvo.esc(post.erro)}</span></div>` : ""}${post.status === "publicado" ? `<p class="aviso-nota">Publicado às ${post.hora}.${post.link ? ` <a class="link link--acao" href="${Crenvo.esc(post.link)}" target="_blank" rel="noopener noreferrer">Ver publicação</a>` : ""} Para reaproveitar o texto, duplique como rascunho.</p>` : ""}<div id="p-editor" class="ed"></div>`;
      $("#p-sujo").hidden = true;
      aberto.editor = Crenvo.editor($("#p-editor"), inicial, { prefixo: "ed", somenteLeitura: soLeitura, aoMudar: () => { if (aberto) marcarSujo(); } });
      cb.marcar(post.id);
      rodape(post);
      marcarSujo();
      painel.classList.add("aberto");
      painel.setAttribute("aria-hidden", "false");
      painel.inert = false;
      $("#cobertura").classList.add("ativa");
      $("#shell").classList.toggle("com-painel", window.innerWidth >= 1100);
      if (window.innerWidth < 1100) document.body.style.overflow = "hidden";
      setTimeout(() => {
        if (!aberto) return;
        if (soLeitura || window.innerWidth < 700) $("#p-fechar").focus();
        else aberto.editor.foco({ preventScroll: true });
      }, 60);
    }

    $("#p-fechar").addEventListener("click", fecharSeguro);
    $("#cobertura").addEventListener("click", fecharSeguro);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && aberto && !document.querySelector(".scrim, .menu, .pop")) fecharSeguro(); });
    return { tentarAbrir, fecharSeguro, fechar, aberto: () => aberto, abrir };
  };
})(window.Crenvo);
