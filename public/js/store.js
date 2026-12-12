/* Tavri — estado das telas: clientes da conta, cliente ativo e a escaleta dele, sempre vinda do servidor. */
window.Tavri = window.Tavri || {};
(function (Tavri) {
  const CHAVE = "tavri-cliente";
  const lembrado = () => { try { return localStorage.getItem(CHAVE); } catch { return null; } };
  const lembrar = (id) => { try { localStorage.setItem(CHAVE, id); } catch { /* segue só nesta página */ } };

  Tavri.store = {
    clientes: [],
    usuario: null,
    ativo: null,
    estado: null,

    /** Carrega a conta e a escaleta do cliente ativo (o último escolhido, ou o primeiro). */
    async iniciar() {
      const conta = await Tavri.api("/api/clientes");
      this.clientes = conta.clientes;
      this.usuario = conta.usuario;
      this.ativo = this.clientes.find((c) => c.id === lembrado()) || this.clientes[0];
      await this.recarregar();
    },
    async recarregar() {
      this.estado = await Tavri.api(this.url("/estado"));
      this.ativo = this.estado.cliente;
      this.clientes = this.clientes.map((c) => (c.id === this.ativo.id ? this.ativo : c));
      Tavri.hoje = this.estado.hoje;
      Tavri.regras = this.estado.regras;
    },
    url(sufixo = "") { return `/api/clientes/${this.ativo.id}${sufixo}`; },
    trocarCliente(id) { lembrar(id); },

    posts() { return this.estado.posts; },
    post(id) { return this.estado.posts.find((p) => p.id === id); },
    noArHoje() { return this.estado.posts.filter((p) => p.status === "no-ar" && p.dia === this.estado.hoje).length; },

    /** Post agendado a menos de 60 min do horário pedido, no mesmo dia (o servidor confere de novo). */
    conflito(dia, hora, ignorarId) {
      const alvo = Tavri.min(hora);
      return this.posts().find((x) => x.id !== ignorarId && x.dia === dia && x.hora && x.status !== "rascunho" && Math.abs(Tavri.min(x.hora) - alvo) < Tavri.regras.intervalo) || null;
    },
    /** Próximo horário livre do dia depois do relógio (ou de `depoisDe`, em minutos). */
    proximoLivre(dia, ignorarId) {
      const depois = dia === this.estado.hoje ? Tavri.min(this.estado.relogio) : -1;
      return Tavri.regras.horarios.find((h) => Tavri.min(h) > depois && !this.conflito(dia, h, ignorarId)) || "";
    },

    /** Cria (sem `id`) ou atualiza o post. `quando`: { tipo: "gaveta" | "grade" | "proximo-livre", dia, hora }. */
    async salvarPost(id, valores, quando) {
      const corpo = { titulo: valores.titulo, texto: valores.texto, tags: valores.tags, canal: valores.canal, quando };
      if (valores.imagem === null) corpo.imagem = null;
      else if (valores.imagem && valores.imagem.url.startsWith("data:")) corpo.imagem = { nome: valores.imagem.nome, dataUrl: valores.imagem.url };
      const r = await Tavri.api(this.url(id ? `/posts/${id}` : "/posts"), { metodo: id ? "PUT" : "POST", corpo });
      await this.recarregar();
      return r.post;
    },
    async tentarDeNovo(id) { const r = await Tavri.api(this.url(`/posts/${id}/tentar-de-novo`), { metodo: "POST" }); await this.recarregar(); return r.post; },
    async duplicar(id) { const r = await Tavri.api(this.url(`/posts/${id}/duplicar`), { metodo: "POST" }); await this.recarregar(); return r.post; },
    async excluir(id) { await Tavri.api(this.url(`/posts/${id}`), { metodo: "DELETE" }); await this.recarregar(); },

    async gerar(brief, tom) { const r = await Tavri.api(this.url("/gerar"), { metodo: "POST", corpo: { brief, tom } }); await this.recarregar(); return r; },
    async reescrever(texto, modo, tags) { const r = await Tavri.api(this.url("/reescrever"), { metodo: "POST", corpo: { texto, modo, tags } }); await this.recarregar(); return r; },

    /** Conta da rede conectada ao cliente ativo. */
    async conectar(pageId, token) { await Tavri.api(this.url("/canal"), { metodo: "PUT", corpo: { pageId, token } }); await this.recarregar(); },
    async desconectar() { await Tavri.api(this.url("/canal"), { metodo: "DELETE" }); await this.recarregar(); },

    async conta() { return Tavri.api(this.url("/conta")); },
    async renomear(nome) { await Tavri.api(this.url(""), { metodo: "PATCH", corpo: { nome } }); await this.recarregar(); },
    async novoCliente(nome) { const r = await Tavri.api("/api/clientes", { metodo: "POST", corpo: { nome } }); lembrar(r.cliente.id); return r.cliente; },
    async excluirCliente() { await Tavri.api(this.url(""), { metodo: "DELETE" }); },
    async excluirConta() { await Tavri.api("/api/conta", { metodo: "DELETE" }); },
    async sair() { await Tavri.api("/api/auth/sair", { metodo: "POST" }); },
    async baixar(formato) {
      const r = await fetch(this.url(`/exportar.${formato}`), { credentials: "same-origin" });
      if (!r.ok) throw new Tavri.ApiErro(r.status, null);
      return r.blob();
    },
  };
})(window.Tavri);
