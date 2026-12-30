/* Crenvo — exemplos da landing: frases fixas para mostrar o formato de um rascunho. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const TONS = {
    caloroso: { abre: "", fecha: "amostra.caloroso" },
    direto: { abre: "", fecha: "amostra.direto" },
    divertido: { abre: "amostra.divertidoAbre", fecha: "amostra.divertido" },
  };
  const PARADAS = new Set(["promoção", "today", "until", "after", "hasta", "desde", "promo", "promocion", "quando", "cuando", "sobre", "about", "pelo", "pela", "mais"]);
  Crenvo.LIMITE_AMOSTRA = 500;
  Crenvo.amostra = function (brief, tom) {
    const base = brief.trim().replace(/[.!?\s]+$/, "");
    const frase = (base.charAt(0).toUpperCase() + base.slice(1));
    const palavras = base.split(/\s+/).map(Crenvo.normalizarTag).filter((w) => w.length >= 5 && !PARADAS.has(w));
    const { abre, fecha } = TONS[tom];
    return { texto: `${abre ? Crenvo.t(abre) : ""}${frase}. ${Crenvo.t(fecha)}`, tags: [...new Set(palavras.slice(0, 3))] };
  };
})(window.Crenvo);
