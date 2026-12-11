/* Dial — gaveta lateral da escaleta (folha inferior no celular): abre um post no editor e executa as ações dele. */
window.Dial = window.Dial || {};
(function (Dial) {
  const $ = (s) => document.querySelector(s);
  const TITULO = { rascunho: () => "Rascunho na gaveta", grade: (p) => `Post das ${p.hora}`, falha: (p) => `Post das ${p.hora}`, "no-ar": (p) => `No ar às ${p.hora}` };
  const PRINCIPAL = { rascunho: "Colocar na grade", grade: "Salvar alterações", falha: "Tentar de novo", "no-ar": "" };

  /** `cb.depois({ dia, aviso })` repinta a escaleta (e vai para `dia`); `cb.marcar()` destaca o card aberto. */
  Dial.criarPainel = function (cb) {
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
      return Dial.confirmar({ titulo: "Descartar as alterações?", texto: "Você mudou este post e ainda não salvou. Se continuar, as mudanças se perdem.", confirmar: "Descartar alterações", perigo: true });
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
        Dial.aviso(Dial.mensagemDe(erro));
      } finally {
        if (botao) { botao.disabled = false; botao.removeAttribute("aria-busy"); }
      }
    }
    const confirmar = (post, botao) => {
      const e = aberto.editor;
      if (post.status === "falha") {
        if (!e.validar(post.id, false)) return;
        return executar(botao, async () => { const r = await Dial.store.salvarPost(post.id, e.valores(), { tipo: "proximo-livre" }); return { dia: Dial.store.estado.hoje, id: post.id, aviso: `Reagendado para hoje às ${r.hora}.` }; });
      }
      if (!e.validar(post.id, true)) return;
      const v = e.valores();
      const novo = post.status === "rascunho";
      return executar(botao, async () => {
        await Dial.store.salvarPost(post.id, v, { tipo: "grade", dia: v.dia, hora: v.hora });
        return { dia: v.dia, id: post.id, aviso: novo ? `Na grade: ${Dial.rotuloDia(v.dia)} às ${v.hora}.` : "Alterações salvas." };
      });
    };
    const salvarRascunho = (post, botao) => {
      if (!aberto.editor.validar(post.id, false)) return;
      return executar(botao, async () => { await Dial.store.salvarPost(post.id, aberto.editor.valores(), { tipo: "gaveta" }); return { aviso: "Rascunho salvo na gaveta." }; });
    };
    const paraGaveta = (post) => executar(null, async () => {
      await Dial.store.salvarPost(post.id, { titulo: post.titulo, texto: post.texto, tags: post.tags, canal: post.canal }, { tipo: "gaveta" });
      return { aviso: "O post voltou para a gaveta." };
    });
    const duplicar = (post) => executar(null, async () => { await Dial.store.duplicar(post.id); return { aviso: "Duplicado como rascunho na gaveta." }; });
    async function excluir(post) {
      const sim = await Dial.confirmar({ titulo: "Excluir este post?", texto: `“${post.titulo}” sai da escaleta e não dá para recuperar. Se for só trocar o horário, use Salvar alterações.`, confirmar: "Excluir post", perigo: true });
      if (sim) await executar(null, async () => { await Dial.store.excluir(post.id); return { aviso: "Post excluído." }; });
    }

    function rodape(post) {
      const itens = [];
      const duplicarItem = { rotulo: post.status === "no-ar" ? "Duplicar como rascunho" : "Duplicar", icone: "copiar", acao: () => duplicar(post) };
      itens.push(duplicarItem);
      if (post.status === "grade") itens.push({ rotulo: "Voltar para a gaveta", icone: "voltar", acao: () => paraGaveta(post) });
      if (post.status !== "no-ar") itens.push("-", { rotulo: post.status === "rascunho" ? "Excluir rascunho…" : "Excluir post…", icone: "lixo", perigo: true, acao: () => excluir(post) });
      const principal = PRINCIPAL[post.status];
      $("#p-pe").innerHTML = `${principal ? `<button class="btn btn--primary" type="button" id="p-ok">${principal}</button>` : ""}${post.status === "rascunho" ? `<button class="btn" type="button" id="p-gaveta">Salvar na gaveta</button>` : ""}<div class="menu-wrap"><button class="icon-btn" type="button" id="p-mais" aria-label="Mais ações">${Dial.icone("pontos")}</button></div>`;
      Dial.menu($("#p-mais"), itens);
      if ($("#p-ok")) $("#p-ok").addEventListener("click", (e) => confirmar(post, e.currentTarget));
      if ($("#p-gaveta")) $("#p-gaveta").addEventListener("click", (e) => salvarRascunho(post, e.currentTarget));
    }

    function abrir(id, gatilho) {
      const post = Dial.store.post(id);
      if (!post) return;
      aberto = { post, gatilho };
      const st = Dial.STATUS[post.status];
      const soLeitura = post.status === "no-ar";
      $("#p-status").className = `status status--${st.classe}`;
      $("#p-status").textContent = st.rotulo;
      $("#p-titulo").textContent = TITULO[post.status](post);
      $("#p-corpo").innerHTML = `${post.status === "falha" ? `<div class="aviso-erro" role="alert"><strong>Não foi publicado</strong><span>${Dial.esc(post.erro)}</span></div>` : ""}${soLeitura ? `<p class="aviso-nota">No ar na demo desde ${post.hora}. Para reaproveitar o texto, duplique como rascunho.</p>` : ""}<div id="p-editor" style="display:grid;gap:16px"></div>`;
      $("#p-sujo").hidden = true;
      aberto.editor = Dial.editor($("#p-editor"), post, { prefixo: "ed", agendaPrimeiro: true, somenteLeitura: soLeitura, aoMudar: () => { if (aberto) $("#p-sujo").hidden = !aberto.editor.sujo(); } });
      cb.marcar(post.id);
      rodape(post);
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
})(window.Dial);
