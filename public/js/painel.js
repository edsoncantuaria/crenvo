/* Tavri — gaveta lateral da escaleta (folha inferior no celular): abre um post no editor e executa as ações dele. */
window.Tavri = window.Tavri || {};
(function (Tavri) {
  const $ = (s) => document.querySelector(s);
  const TITULO = { rascunho: () => "Rascunho na gaveta", grade: (p) => `Post das ${p.hora}`, enviando: (p) => `Enviando o post das ${p.hora}`, falha: (p) => `Post das ${p.hora}`, "no-ar": (p) => `No ar às ${p.hora}` };
  const PRINCIPAL = { rascunho: "Colocar na grade", grade: "Salvar alterações", enviando: "", falha: "Reagendar", "no-ar": "" };

  /** `cb.depois({ dia, aviso })` repinta a escaleta (e vai para `dia`); `cb.marcar()` destaca o card aberto. */
  Tavri.criarPainel = function (cb) {
    const painel = $("#painel");
    let aberto = null; // { post, gatilho, editor }

    function fechar() {
      if (!aberto) return;
      const voltar = aberto.gatilho;
      aberto = null;
      cb.marcar(null);
      painel.classList.remove("aberto");
      painel.setAttribute("aria-hidden", "true");
      $("#cobertura").classList.remove("ativa");
      $("#shell").classList.remove("com-painel");
      document.body.style.overflow = "";
      if (voltar && document.contains(voltar)) voltar.focus();
    }
    /** Descarta com confirmação própria quando o editor aberto tem alterações não salvas. */
    async function podeDescartar() {
      if (!aberto || !aberto.editor.sujo()) return true;
      return Tavri.confirmar({ titulo: "Descartar as alterações?", texto: "Você mudou este post e ainda não salvou. Se continuar, as mudanças se perdem.", confirmar: "Descartar alterações", perigo: true });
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

    /** Roda uma ação do servidor com o botão ocupado; erro vira aviso e o editor continua aberto. */
    async function executar(botao, acao) {
      if (botao) { botao.disabled = true; botao.setAttribute("aria-busy", "true"); }
      try {
        const resultado = await acao();
        fechar();
        cb.depois(resultado);
      } catch (erro) {
        Tavri.aviso(Tavri.mensagemDe(erro));
      } finally {
        if (botao) { botao.disabled = false; botao.removeAttribute("aria-busy"); }
      }
    }
    const confirmar = (post, botao) => {
      const e = aberto.editor;
      if (!e.validar(post.id, true)) return;
      const v = e.valores();
      return executar(botao, async () => {
        await Tavri.store.salvarPost(post.id, v, { tipo: "grade", dia: v.dia, hora: v.hora });
        return { dia: v.dia, id: post.id, aviso: post.status === "grade" ? "Alterações salvas." : `Na grade: ${Tavri.rotuloDia(v.dia)} às ${v.hora}.` };
      });
    };
    const salvarRascunho = (post, botao) => {
      if (!aberto.editor.validar(post.id, false)) return;
      return executar(botao, async () => { await Tavri.store.salvarPost(post.id, aberto.editor.valores(), { tipo: "gaveta" }); return { aviso: "Rascunho salvo na gaveta." }; });
    };
    const paraGaveta = (post) => executar(null, async () => {
      await Tavri.store.salvarPost(post.id, { titulo: post.titulo, texto: post.texto, tags: post.tags, canal: post.canal }, { tipo: "gaveta" });
      return { aviso: "O post voltou para a gaveta." };
    });
    const duplicar = (post) => executar(null, async () => { await Tavri.store.duplicar(post.id); return { aviso: "Duplicado como rascunho na gaveta." }; });
    async function excluir(post) {
      const sim = await Tavri.confirmar({ titulo: "Excluir este post?", texto: `“${post.titulo}” sai da escaleta e não dá para recuperar. Se for só trocar o horário, use Salvar alterações.`, confirmar: "Excluir post", perigo: true });
      if (sim) await executar(null, async () => { await Tavri.store.excluir(post.id); return { aviso: "Post excluído." }; });
    }

    function rodape(post) {
      const itens = [];
      const duplicarItem = { rotulo: post.status === "no-ar" ? "Duplicar como rascunho" : "Duplicar", icone: "copiar", acao: () => duplicar(post) };
      itens.push(duplicarItem);
      if (post.status === "enviando") itens.length = 1;
      if (post.status === "grade") itens.push({ rotulo: "Voltar para a gaveta", icone: "voltar", acao: () => paraGaveta(post) });
      if (post.status !== "no-ar" && post.status !== "enviando") itens.push("-", { rotulo: post.status === "rascunho" ? "Excluir rascunho…" : "Excluir post…", icone: "lixo", perigo: true, acao: () => excluir(post) });
      const principal = PRINCIPAL[post.status];
      $("#p-pe").innerHTML = `${principal ? `<button class="btn btn--primary" type="button" id="p-ok">${principal}</button>` : ""}${post.status === "rascunho" ? `<button class="btn" type="button" id="p-gaveta">Salvar na gaveta</button>` : ""}<div class="menu-wrap"><button class="icon-btn" type="button" id="p-mais" aria-label="Mais ações">${Tavri.icone("pontos")}</button></div>`;
      Tavri.menu($("#p-mais"), itens);
      if ($("#p-ok")) $("#p-ok").addEventListener("click", (e) => confirmar(post, e.currentTarget));
      if ($("#p-gaveta")) $("#p-gaveta").addEventListener("click", (e) => salvarRascunho(post, e.currentTarget));
    }

    function marcarSujo() {
      const sujo = aberto.editor.sujo();
      $("#p-sujo").hidden = !sujo;
      if (aberto.post.status === "grade" && $("#p-ok")) $("#p-ok").disabled = !sujo;
    }

    function abrir(id, gatilho) {
      const post = Tavri.store.post(id);
      if (!post) return;
      aberto = { post, gatilho };
      const st = Tavri.STATUS[post.status];
      /* quem falhou já abre no próximo horário livre de hoje, pronto para reagendar ou trocar */
      const livre = post.status === "falha" ? Tavri.store.proximoLivre(Tavri.store.estado.hoje, post.id) : "";
      const inicial = livre ? { ...post, dia: Tavri.store.estado.hoje, hora: livre } : post;
      const soLeitura = post.status === "no-ar" || post.status === "enviando";
      $("#p-status").className = `status status--${st.classe}`;
      $("#p-status").textContent = st.rotulo;
      $("#p-titulo").textContent = TITULO[post.status](post);
      $("#p-corpo").innerHTML = `${post.status === "falha" ? `<div class="aviso-erro" role="alert"><strong>Não foi publicado</strong><span>${Tavri.esc(post.erro)}</span></div>` : ""}${post.status === "no-ar" ? `<p class="aviso-nota">No ar desde ${post.hora}.${post.link ? ` <a class="link link--acao" href="${Tavri.esc(post.link)}" target="_blank" rel="noopener noreferrer">Ver publicação</a>` : ""} Para reaproveitar o texto, duplique como rascunho.</p>` : ""}<div id="p-editor" style="display:grid;gap:16px"></div>`;
      $("#p-sujo").hidden = true;
      aberto.editor = Tavri.editor($("#p-editor"), inicial, { prefixo: "ed", somenteLeitura: soLeitura, aoMudar: () => { if (aberto) marcarSujo(); } });
      cb.marcar(post.id);
      rodape(post);
      marcarSujo();
      painel.classList.add("aberto");
      painel.setAttribute("aria-hidden", "false");
      $("#cobertura").classList.add("ativa");
      $("#shell").classList.toggle("com-painel", window.innerWidth >= 1100);
      if (window.innerWidth < 1100) document.body.style.overflow = "hidden";
      setTimeout(() => { if (!aberto) return; /* no celular, focar o texto abriria o teclado por cima do agendamento */
        if (soLeitura || window.innerWidth < 700) $("#p-fechar").focus(); else aberto.editor.foco({ preventScroll: true }); }, 60);
    }

    $("#p-fechar").addEventListener("click", fecharSeguro);
    $("#cobertura").addEventListener("click", fecharSeguro);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && aberto && !document.querySelector(".scrim, .menu, .pop")) fecharSeguro(); });
    return { tentarAbrir, fecharSeguro, fechar, aberto: () => aberto, abrir };
  };
})(window.Tavri);
