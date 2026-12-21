/* Crenvo — publicados: histórico de posts publicados, agrupados por dia. */
(function (Crenvo) {
  const $ = (s) => document.querySelector(s);
  let busca = "";

  const nomeDoDia = (id) => {
    const { hoje } = Crenvo.store.estado;
    const info = Crenvo.diaInfo(id);
    if (id === hoje) return `Hoje · ${info.longo.toLowerCase()}`;
    if (id === Crenvo.somarDias(hoje, -1)) return `Ontem · ${info.longo.toLowerCase()}`;
    return info.longo;
  };
  function cartao(p) {
    const imagem = p.imagem ? `<img class="pub-img" src="${p.imagem.url}" alt="Imagem do post: ${Crenvo.esc(p.imagem.nome)}" width="320" height="176" loading="lazy" decoding="async">` : "";
    return `<article class="folha-post sheet"><div class="cab"><div><span class="status status--publicado">Publicado</span><span class="num small mute">${p.hora}</span></div><button class="icon-btn" type="button" data-menu="${p.id}" aria-label="Mais ações para ${Crenvo.esc(p.titulo)}">${Crenvo.icone("pontos")}</button></div>${imagem}<p>${Crenvo.esc(p.texto)}</p><p class="tags">${p.tags.map((t) => `#${Crenvo.esc(t)}`).join(" ")}</p><div class="rodape"><span class="etiqueta">${Crenvo.icone(Crenvo.redeDe(p.canal))}${Crenvo.canalDe(p.canal)}</span>${p.link ? `<a class="link link--acao" href="${Crenvo.esc(p.link)}" target="_blank" rel="noopener noreferrer">Ver publicação</a>` : ""}</div></article>`;
  }
  async function duplicar(p) {
    try { await Crenvo.store.duplicar(p.id); Crenvo.aviso("Duplicado em rascunhos.", { href: "agenda.html", rotulo: "Abrir agenda" }); } catch (erro) { Crenvo.aviso(Crenvo.mensagemDe(erro)); }
  }
  async function tirar(p) {
    const sim = await Crenvo.confirmar({ titulo: "Remover do histórico?", texto: `“${p.titulo}” sai do histórico do Crenvo. A publicação continua na rede; para apagá-la, use o Instagram ou o Facebook.`, confirmar: "Remover do histórico", perigo: true });
    if (!sim) return;
    try { await Crenvo.store.excluir(p.id); pintar(); Crenvo.aviso("Post removido do histórico."); } catch (erro) { Crenvo.aviso(Crenvo.mensagemDe(erro)); }
  }
  function pintar() {
    const { hoje, posts } = Crenvo.store.estado;
    const todos = posts.filter((p) => p.status === "publicado");
    const lista = todos.filter((p) => !busca || Crenvo.norm(`${p.titulo} ${p.texto} ${p.tags.join(" ")}`).includes(busca));
    $("#contagem").textContent = busca ? `${lista.length} de ${todos.length} publicados` : `${todos.filter((p) => p.dia === hoje).length} publicados hoje, ${todos.length} no total`;
    const raiz = $("#publicados");
    if (!todos.length) { raiz.innerHTML = `<div class="vazio"><h2 class="h3">Nenhum post publicado ainda</h2><p>Quando o horário de um post agendado chega, ele é publicado e aparece aqui.</p><a class="btn btn--primary" href="agenda.html">Abrir agenda</a></div>`; return; }
    if (!lista.length) { raiz.innerHTML = `<div class="vazio"><h2 class="h3">Nenhum post encontrado</h2><p>Nada em publicados combina com “${Crenvo.esc(busca)}”.</p><button class="btn" type="button" id="limpar">Limpar busca</button></div>`; $("#limpar").addEventListener("click", () => { busca = ""; $("#q").value = ""; pintar(); }); return; }
    const dias = [...new Set(lista.map((p) => p.dia))].sort().reverse();
    raiz.innerHTML = dias.map((d) => `<section class="pub-grupo" aria-labelledby="g-${d}"><h2 class="h3" id="g-${d}">${nomeDoDia(d)}</h2><div class="pub-grade">${lista.filter((p) => p.dia === d).sort((a, b) => b.hora.localeCompare(a.hora)).map(cartao).join("")}</div></section>`).join("");
    raiz.querySelectorAll("[data-menu]").forEach((b) => {
      const p = Crenvo.store.post(b.dataset.menu);
      Crenvo.menu(b, [{ rotulo: "Duplicar como rascunho", icone: "copiar", acao: () => duplicar(p) }, "-", { rotulo: "Remover do histórico…", icone: "lixo", perigo: true, acao: () => tirar(p) }]);
    });
  }

  Crenvo.montar("publicados").then(() => {
    $("#q").addEventListener("input", (e) => { busca = Crenvo.norm(e.target.value.trim()); pintar(); });
    pintar();
  }).catch((erro) => Crenvo.erroDeCarga(erro));
})(window.Crenvo);
