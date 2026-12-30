/* Crenvo — estado das telas: clientes da conta, cliente ativo e a agenda dele, sempre vinda do servidor. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const CHAVE = "crenvo-cliente";
  const lembrado = () => { try { return localStorage.getItem(CHAVE); } catch { return null; } };
  const lembrar = (id) => { try { localStorage.setItem(CHAVE, id); } catch { /* segue só nesta página */ } };

  Crenvo.store = {
    clientes: [],
    usuario: null,
    ativo: null,
    estado: null,

    /** Carrega a conta e a agenda do cliente ativo (o último escolhido, ou o primeiro). */
    async iniciar() {
      const conta = await Crenvo.api("/api/clientes");
      this.clientes = conta.clientes;
      this.usuario = conta.usuario;
      this.ativo = this.clientes.find((c) => c.id === lembrado()) || this.clientes[0];
      if (!this.ativo) throw Object.assign(new Error("sem cliente"), { codigo: "sem_cliente" });
      await this.recarregar();
    },
    /** Só a leitura mais recente vale: uma nova cancela a anterior, e quem esperava a antiga recebe o resultado da nova. */
    recarregar() {
      if (this.pedido) this.pedido.abort();
      const pedido = new AbortController();
      this.pedido = pedido;
      this.leitura = Crenvo.api(this.url("/estado"), { sinal: pedido.signal }).then((estado) => {
        if (pedido.signal.aborted) return this.leitura;
        this.estado = estado;
        this.ativo = estado.cliente;
        this.clientes = this.clientes.map((c) => (c.id === this.ativo.id ? this.ativo : c));
        Crenvo.hoje = estado.hoje;
        Crenvo.regras = estado.regras;
      }, (erro) => {
        if (pedido.signal.aborted) return this.leitura;
        throw erro;
      });
      return this.leitura;
    },
    url(sufixo = "") { return `/api/clientes/${this.ativo.id}${sufixo}`; },
    trocarCliente(id) { lembrar(id); },

    posts() { return this.estado.posts; },
    post(id) { return this.estado.posts.find((p) => p.id === id); },

    /** Post agendado a menos de 60 min do horário pedido, no mesmo dia (o servidor confere de novo). */
    conflito(dia, hora, ignorarId) {
      const alvo = Crenvo.min(hora);
      return this.posts().find((x) => x.id !== ignorarId && x.dia === dia && x.hora && x.status !== "rascunho" && Math.abs(Crenvo.min(x.hora) - alvo) < Crenvo.regras.intervalo) || null;
    },
    /** Próximo horário livre do dia depois do relógio. */
    proximoLivre(dia, ignorarId) {
      const depois = dia === this.estado.hoje ? Crenvo.min(this.estado.relogio) : -1;
      return Crenvo.regras.horarios.find((h) => Crenvo.min(h) > depois && !this.conflito(dia, h, ignorarId)) || "";
    },

    /** Cria (sem `id`) ou atualiza o post. `quando`: { tipo: "rascunho" | "agenda" | "proximo-livre", dia, hora }. */
    async salvarPost(id, valores, quando) {
      const corpo = { titulo: valores.titulo, texto: valores.texto, tags: valores.tags, canal: valores.canal, quando };
      if (valores.imagem === null) corpo.imagem = null;
      else if (valores.imagem && valores.imagem.url.startsWith("data:")) corpo.imagem = { nome: valores.imagem.nome, dataUrl: valores.imagem.url };
      const r = await Crenvo.api(this.url(id ? `/posts/${id}` : "/posts"), { metodo: id ? "PUT" : "POST", corpo });
      await this.recarregar();
      return r.post;
    },
    async tentarDeNovo(id) { const r = await Crenvo.api(this.url(`/posts/${id}/tentar-de-novo`), { metodo: "POST" }); await this.recarregar(); return r.post; },
    async duplicar(id) { const r = await Crenvo.api(this.url(`/posts/${id}/duplicar`), { metodo: "POST" }); await this.recarregar(); return r.post; },
    async excluir(id) { await Crenvo.api(this.url(`/posts/${id}`), { metodo: "DELETE" }); await this.recarregar(); },

    async gerar(brief, tom, idioma) { const r = await Crenvo.api(this.url("/gerar"), { metodo: "POST", corpo: { brief, tom, idioma } }); await this.recarregar(); return r; },
    async reescrever(texto, modo, tags) { const r = await Crenvo.api(this.url("/reescrever"), { metodo: "POST", corpo: { texto, modo, tags } }); await this.recarregar(); return r; },

    /** Conta da rede conectada ao cliente ativo. */
    async conectar(pageId, token) { await Crenvo.api(this.url("/canal"), { metodo: "PUT", corpo: { pageId, token } }); await this.recarregar(); },
    async desconectar() { await Crenvo.api(this.url("/canal"), { metodo: "DELETE" }); await this.recarregar(); },

    async conta() { return Crenvo.api(this.url("/conta")); },
    async atualizarCliente(nome, imagem) {
      const corpo = { nome };
      if (imagem !== undefined) corpo.imagem = imagem;
      await Crenvo.api(this.url(""), { metodo: "PATCH", corpo });
      await this.recarregar();
    },
    async novoCliente(nome, imagem) {
      const corpo = imagem ? { nome, imagem } : { nome };
      const r = await Crenvo.api("/api/clientes", { metodo: "POST", corpo });
      lembrar(r.cliente.id);
      return r.cliente;
    },
    async excluirCliente() { await Crenvo.api(this.url(""), { metodo: "DELETE" }); },
    async excluirConta() { await Crenvo.api("/api/conta", { metodo: "DELETE" }); },
    async sair() { await Crenvo.api("/api/auth/sair", { metodo: "POST" }); },
    async baixar(formato) {
      const r = await fetch(this.url(`/exportar.${formato}`), { credentials: "same-origin" });
      if (!r.ok) throw new Crenvo.ApiErro(r.status, null);
      return r.blob();
    },
  };
})(window.Crenvo);
