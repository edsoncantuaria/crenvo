/* Dial — amostra da landing: modelos de frase escritos à mão, sem chamar modelo nem servidor. É só para mostrar o formato. */
window.Dial = window.Dial || {};
(function (Dial) {
  const TONS = {
    caloroso: { abre: "", fecha: "A gente espera você por aqui." },
    direto: { abre: "", fecha: "Só enquanto durar." },
    divertido: { abre: "Alerta de coisa boa! ", fecha: "Corre que vale a pena." },
  };
  const PARADAS = new Set(["promoção", "hoje", "até", "para", "com", "uma", "pelo", "pela", "mais", "desde", "quando", "sobre"]);
  Dial.LIMITE_AMOSTRA = 500;
  Dial.amostra = function (brief, tom) {
    const base = brief.trim().replace(/[.!?\s]+$/, "");
    const frase = (base.charAt(0).toUpperCase() + base.slice(1)).replace(/R\$ /g, "R$ ");
    const palavras = base.split(/\s+/).map(Dial.normalizarTag).filter((w) => w.length >= 5 && !PARADAS.has(w));
    return { texto: `${TONS[tom].abre}${frase}. ${TONS[tom].fecha}`, tags: [...new Set(palavras.slice(0, 3))] };
  };
})(window.Dial);
