/* Crenvo — resolve o tema e o estado da sidebar antes de pintar. */
(function () {
  let escolha = "auto";
  try { escolha = localStorage.getItem("crenvo-tema") || "auto"; } catch { /* sem storage: segue o sistema */ }
  const escuro = window.matchMedia("(prefers-color-scheme: dark)");
  const aplicar = () => { document.documentElement.dataset.tema = escolha === "auto" ? (escuro.matches ? "escuro" : "claro") : escolha; };
  aplicar();
  escuro.addEventListener("change", aplicar);
  window.CrenvoTema = {
    atual: () => escolha,
    definir(valor) {
      escolha = valor;
      try { localStorage.setItem("crenvo-tema", valor); } catch { /* vale só nesta página */ }
      aplicar();
    },
  };
})();
