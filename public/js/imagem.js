/* Crenvo — foto comum do celular ou do computador: o navegador reduz antes de enviar. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const LADO_MAX = 1280;
  const ALVO_BYTES = 420 * 1024;
  const ORIGINAL_MAX = 25 * 1024 * 1024;
  /* o feed do Instagram só aceita de 4:5 a 1,91:1: o que passar disso é cortado pelo centro */
  const PROPORCAO_MIN = 4 / 5;
  const PROPORCAO_MAX = 1.91;

  const paraBlob = (canvas, tipo, qualidade) => new Promise((ok) => canvas.toBlob(ok, tipo, qualidade));
  const leitura = (blob) => new Promise((ok, falha) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = falha; l.readAsDataURL(blob); });
  const kb = (bytes) => (bytes >= 1024 * 1024 ? `${Crenvo.numero(bytes / 1024 / 1024, { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

  /** Reduz para JPEG de no máximo 1280 px e cerca de 420 KB, o formato que Instagram e Facebook recebem. */
  Crenvo.reduzirImagem = async function (arquivo) {
    if (!arquivo.type.startsWith("image/")) throw new Error(Crenvo.t("erro.imagem_tipo"));
    if (arquivo.size > ORIGINAL_MAX) throw new Error(Crenvo.t("erro.imagem_original_grande"));
    let bitmap;
    try { bitmap = await createImageBitmap(arquivo, { imageOrientation: "from-image" }); } catch { throw new Error(Crenvo.t("erro.imagem_abrir")); }
    const proporcao = bitmap.width / bitmap.height;
    const largura = Math.min(bitmap.width, bitmap.height * PROPORCAO_MAX);
    const altura = proporcao < PROPORCAO_MIN ? bitmap.width / PROPORCAO_MIN : bitmap.height;
    const escala = Math.min(1, LADO_MAX / Math.max(largura, altura));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(largura * escala);
    canvas.height = Math.round(altura * escala);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, (bitmap.width - largura) / 2, (bitmap.height - altura) / 2, largura, altura, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    let blob = await paraBlob(canvas, "image/jpeg", 0.86);
    for (let q = 0.74; blob.size > ALVO_BYTES && q > 0.3; q -= 0.12) blob = await paraBlob(canvas, "image/jpeg", q);
    if (blob.size > ALVO_BYTES * 1.3) throw new Error(Crenvo.t("erro.imagem_grande"));
    const nome = `${arquivo.name.replace(/\.[^.]+$/, "").slice(0, 80) || "imagem"}.jpg`;
    return { nome, url: await leitura(blob), resumo: arquivo.size > blob.size * 1.2 ? Crenvo.t("ed.reduzida", { de: kb(arquivo.size), para: kb(blob.size) }) : "" };
  };
})(window.Crenvo);
