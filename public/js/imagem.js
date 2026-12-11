/* Dial — foto comum do celular ou do computador: o navegador reduz antes de enviar. */
window.Dial = window.Dial || {};
(function (Dial) {
  const LADO_MAX = 1280;
  const ALVO_BYTES = 420 * 1024;
  const ORIGINAL_MAX = 25 * 1024 * 1024;

  const paraBlob = (canvas, tipo, qualidade) => new Promise((ok) => canvas.toBlob(ok, tipo, qualidade));
  const leitura = (blob) => new Promise((ok, falha) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = falha; l.readAsDataURL(blob); });
  const kb = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

  /** Reduz a imagem para no máximo 1280 px e cerca de 420 KB (WebP, ou JPEG se o navegador não gera WebP). */
  Dial.reduzirImagem = async function (arquivo) {
    if (!arquivo.type.startsWith("image/")) throw new Error("Escolha uma imagem (foto ou PNG).");
    if (arquivo.size > ORIGINAL_MAX) throw new Error("A foto passa de 25 MB. Escolha uma menor.");
    let bitmap;
    try { bitmap = await createImageBitmap(arquivo, { imageOrientation: "from-image" }); } catch { throw new Error("Não consegui abrir essa imagem. Use uma foto JPG, PNG ou WebP."); }
    const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    let blob = await paraBlob(canvas, "image/webp", 0.86);
    if (!blob || blob.type !== "image/webp") blob = await paraBlob(canvas, "image/jpeg", 0.86);
    for (let q = 0.74; blob.size > ALVO_BYTES && q > 0.3; q -= 0.12) blob = await paraBlob(canvas, blob.type, q);
    if (blob.size > ALVO_BYTES * 1.3) throw new Error("Mesmo reduzida, essa imagem ficou grande. Tente outra foto.");
    const extensao = blob.type === "image/webp" ? "webp" : "jpg";
    const nome = `${arquivo.name.replace(/\.[^.]+$/, "").slice(0, 80) || "imagem"}.${extensao}`;
    return { nome, url: await leitura(blob), resumo: arquivo.size > blob.size * 1.2 ? `Reduzida de ${kb(arquivo.size)} para ${kb(blob.size)}.` : "" };
  };
})(window.Dial);
