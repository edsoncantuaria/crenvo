/* Tavri — mural: posts que já foram ao ar, agrupados por dia. */
(function (Tavri) {
  const $ = (s) => document.querySelector(s);
  let busca = "";

  const nomeDoDia = (id) => {
    const { hoje } = Tavri.store.estado;
    const info = Tavri.diaInfo(id);
    if (id === hoje) return `Hoje · ${info.longo.toLowerCase()}`;
    if (id === Tavri.somarDias(hoje, -1)) return `Ontem · ${info.longo.toLowerCase()}`;
    return info.longo;
  };
  function cartao(p) {
    const imagem = p.imagem ? `<img class="mural-img" src="${p.imagem.url}" alt="Imagem do post: ${Tavri.esc(p.imagem.nome)}" width="160" height="160" loading="lazy" decoding="async">` : "";
    return `<article class="folha-post sheet chanfro"><div class="cab"><div><span class="status status--no-ar">No ar</span><span class="num small mute">${p.hora}</span></div><button class="icon-btn" type="button" data-menu="${p.id}" aria-label="Mais ações para ${Tavri.esc(p.titulo)}">${Tavri.icone("pontos")}</button></div>${imagem}<p>${Tavri.esc(p.texto)}</p><p class="tags">${p.tags.map((t) => `#${Tavri.esc(t)}`).join(" ")}</p><div class="rodape"><span class="etiqueta">${Tavri.icone(Tavri.redeDe(p.canal))}${Tavri.canalDe(p.canal)}</span>${p.link ? `<a class="link link--acao" href="${Tavri.esc(p.link)}" target="_blank" rel="noopener noreferrer">Ver publicação</a>` : ""}</div></article>`;
  }
  async function duplicar(p) {
    try { await Tavri.store.duplicar(p.id); Tavri.aviso("Duplicado como rascunho na gaveta.", { href: "escaleta.html", rotulo: "Abrir escaleta" }); } catch (erro) { Tavri.aviso(Tavri.mensagemDe(erro)); }
  }
  async function tirar(p) {
    const sim = await Tavri.confirmar({ titulo: "Tirar este post do mural?", texto: `“${p.titulo}” sai do mural e da escaleta do Tavri. A publicação continua na rede; para apagá-la, use o Instagram ou o Facebook.`, confirmar: "Tirar do mural", perigo: true });
    if (!sim) return;
    try { await Tavri.store.excluir(p.id); pintar(); Tavri.atualizarConta(false); Tavri.aviso("Post removido do mural."); } catch (erro) { Tavri.aviso(Tavri.mensagemDe(erro)); }
  }
  function pintar() {
    const { hoje, posts } = Tavri.store.estado;
    const todos = posts.filter((p) => p.status === "no-ar");
    const lista = todos.filter((p) => !busca || Tavri.norm(`${p.titulo} ${p.texto} ${p.tags.join(" ")}`).includes(busca));
    $("#contagem").textContent = busca ? `${lista.length} de ${todos.length} posts no ar` : `${todos.filter((p) => p.dia === hoje).length} no ar hoje, ${todos.length} no total`;
    const raiz = $("#mural");
    if (!todos.length) { raiz.innerHTML = `<div class="vazio"><h2 class="h3">Nada no ar ainda</h2><p>Quando o horário de um post agendado chega, ele aparece aqui. Coloque um post na grade pela escaleta.</p><a class="btn" href="escaleta.html">Abrir a escaleta</a></div>`; return; }
    if (!lista.length) { raiz.innerHTML = `<div class="vazio"><h2 class="h3">Nenhum post encontrado</h2><p>Nada no mural combina com “${Tavri.esc(busca)}”.</p><button class="btn" type="button" id="limpar">Limpar busca</button></div>`; $("#limpar").addEventListener("click", () => { busca = ""; $("#q").value = ""; pintar(); }); return; }
    const dias = [...new Set(lista.map((p) => p.dia))].sort().reverse();
    raiz.innerHTML = dias.map((d) => `<section class="mural-grupo" aria-labelledby="g-${d}"><h2 class="h3" id="g-${d}">${nomeDoDia(d)}</h2><div class="mural-grade">${lista.filter((p) => p.dia === d).sort((a, b) => b.hora.localeCompare(a.hora)).map(cartao).join("")}</div></section>`).join("");
    raiz.querySelectorAll("[data-menu]").forEach((b) => {
      const p = Tavri.store.post(b.dataset.menu);
      Tavri.menu(b, [{ rotulo: "Duplicar como rascunho", icone: "copiar", acao: () => duplicar(p) }, "-", { rotulo: "Tirar do mural…", icone: "lixo", perigo: true, acao: () => tirar(p) }]);
    });
  }

  Tavri.montar("mural").then(() => {
    $("#q").addEventListener("input", (e) => { busca = Tavri.norm(e.target.value.trim()); pintar(); });
    pintar();
    Tavri.atualizarConta(false);
  }).catch((erro) => Tavri.erroDeCarga(erro));
})(window.Tavri);
