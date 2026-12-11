/* Dial — mural: posts que já foram ao ar, agrupados por dia. */
(function (Dial) {
  const $ = (s) => document.querySelector(s);
  let busca = "";

  const nomeDoDia = (id) => {
    const { hoje } = Dial.store.estado;
    const info = Dial.diaInfo(id);
    if (id === hoje) return `Hoje · ${info.longo.toLowerCase()}`;
    if (id === Dial.somarDias(hoje, -1)) return `Ontem · ${info.longo.toLowerCase()}`;
    return info.longo;
  };
  function cartao(p) {
    const imagem = p.imagem ? `<img class="mural-img" src="${p.imagem.url}" alt="Imagem do post: ${Dial.esc(p.imagem.nome)}" width="160" height="160" loading="lazy" decoding="async">` : "";
    return `<article class="folha-post sheet chanfro"><div class="cab"><div><span class="status status--no-ar">No ar</span><span class="num small mute">${p.hora}</span></div><button class="icon-btn" type="button" data-menu="${p.id}" aria-label="Mais ações para ${Dial.esc(p.titulo)}">${Dial.icone("pontos")}</button></div>${imagem}<p>${Dial.esc(p.texto)}</p><p class="tags">${p.tags.map((t) => `#${Dial.esc(t)}`).join(" ")}</p><div class="rodape"><span class="etiqueta">${Dial.icone(Dial.redeDe(p.canal))}${Dial.canalDe(p.canal)}</span>${p.link ? `<a class="link link--acao" href="${Dial.esc(p.link)}" target="_blank" rel="noopener noreferrer">Ver publicação</a>` : ""}</div></article>`;
  }
  async function duplicar(p) {
    try { await Dial.store.duplicar(p.id); Dial.aviso("Duplicado como rascunho na gaveta.", { href: "escaleta.html", rotulo: "Abrir escaleta" }); } catch (erro) { Dial.aviso(Dial.mensagemDe(erro)); }
  }
  async function tirar(p) {
    const sim = await Dial.confirmar({ titulo: "Tirar este post do mural?", texto: `“${p.titulo}” sai do mural e da escaleta do Dial. A publicação continua na rede; para apagá-la, use o Instagram ou o Facebook.`, confirmar: "Tirar do mural", perigo: true });
    if (!sim) return;
    try { await Dial.store.excluir(p.id); pintar(); Dial.atualizarConta(false); Dial.aviso("Post removido do mural."); } catch (erro) { Dial.aviso(Dial.mensagemDe(erro)); }
  }
  function pintar() {
    const { hoje, posts } = Dial.store.estado;
    const todos = posts.filter((p) => p.status === "no-ar");
    const lista = todos.filter((p) => !busca || Dial.norm(`${p.titulo} ${p.texto} ${p.tags.join(" ")}`).includes(busca));
    $("#contagem").textContent = busca ? `${lista.length} de ${todos.length} posts no ar` : `${todos.filter((p) => p.dia === hoje).length} no ar hoje, ${todos.length} no total`;
    const raiz = $("#mural");
    if (!todos.length) { raiz.innerHTML = `<div class="vazio"><h2 class="h3">Nada no ar ainda</h2><p>Quando o horário de um post agendado chega, ele aparece aqui. Coloque um post na grade pela escaleta.</p><a class="btn" href="escaleta.html">Abrir a escaleta</a></div>`; return; }
    if (!lista.length) { raiz.innerHTML = `<div class="vazio"><h2 class="h3">Nenhum post encontrado</h2><p>Nada no mural combina com “${Dial.esc(busca)}”.</p><button class="btn" type="button" id="limpar">Limpar busca</button></div>`; $("#limpar").addEventListener("click", () => { busca = ""; $("#q").value = ""; pintar(); }); return; }
    const dias = [...new Set(lista.map((p) => p.dia))].sort().reverse();
    raiz.innerHTML = dias.map((d) => `<section class="mural-grupo" aria-labelledby="g-${d}"><h2 class="h3" id="g-${d}">${nomeDoDia(d)}</h2><div class="mural-grade">${lista.filter((p) => p.dia === d).sort((a, b) => b.hora.localeCompare(a.hora)).map(cartao).join("")}</div></section>`).join("");
    raiz.querySelectorAll("[data-menu]").forEach((b) => {
      const p = Dial.store.post(b.dataset.menu);
      Dial.menu(b, [{ rotulo: "Duplicar como rascunho", icone: "copiar", acao: () => duplicar(p) }, "-", { rotulo: "Tirar do mural…", icone: "lixo", perigo: true, acao: () => tirar(p) }]);
    });
  }

  Dial.montar("mural").then(() => {
    $("#q").addEventListener("input", (e) => { busca = Dial.norm(e.target.value.trim()); pintar(); });
    pintar();
    Dial.atualizarConta(false);
  }).catch((erro) => Dial.erroDeCarga(erro));
})(window.Dial);
