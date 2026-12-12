/* Tavri — resolve o tema antes de pintar: automático segue o sistema. */
(function () {
  let escolha = "auto";
  try { escolha = localStorage.getItem("tavri-tema") || "auto"; } catch { /* sem storage: segue o sistema */ }
  const escuro = window.matchMedia("(prefers-color-scheme: dark)");
  const aplicar = () => { document.documentElement.dataset.tema = escolha === "auto" ? (escuro.matches ? "escuro" : "claro") : escolha; };
  aplicar();
  escuro.addEventListener("change", aplicar);
  window.TavriTema = {
    atual: () => escolha,
    definir(valor) {
      escolha = valor;
      try { localStorage.setItem("tavri-tema", valor); } catch { /* vale só nesta página */ }
      aplicar();
    },
  };
})();
