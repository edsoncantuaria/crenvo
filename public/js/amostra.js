/* Crenvo — exemplos da landing: frases fixas para mostrar o formato de um rascunho. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const TONS = {
    caloroso: { abre: "", fecha: "Esperamos a visita no balcão." },
    direto: { abre: "", fecha: "Válido enquanto durar o estoque." },
    divertido: { abre: "Recado rápido do dia: ", fecha: "Passa antes que acabe." },
  };
  const PARADAS = new Set(["promoção", "hoje", "até", "para", "com", "uma", "pelo", "pela", "mais", "desde", "quando", "sobre"]);
  Crenvo.LIMITE_AMOSTRA = 500;
  Crenvo.amostra = function (brief, tom) {
    const base = brief.trim().replace(/[.!?\s]+$/, "");
    const frase = (base.charAt(0).toUpperCase() + base.slice(1)).replace(/R\$ /g, "R$ ");
    const palavras = base.split(/\s+/).map(Crenvo.normalizarTag).filter((w) => w.length >= 5 && !PARADAS.has(w));
    return { texto: `${TONS[tom].abre}${frase}. ${TONS[tom].fecha}`, tags: [...new Set(palavras.slice(0, 3))] };
  };
})(window.Crenvo);
