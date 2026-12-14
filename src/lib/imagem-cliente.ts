/**
 * Prepara uma foto no próprio celular antes de enviar: corrige a rotação, reduz para no máximo 1600 px e comprime em JPEG.
 * Uma foto de câmera moderna tem de 3 a 10 MB; depois disto fica entre 200 e 500 KB, e o envio pelo 4G leva um segundo.
 * Se o navegador não conseguir ler a imagem, devolve o arquivo original e o servidor tenta converter.
 */
export async function reduzirFoto(arquivo: File, lado = 1600, qualidade = 0.82): Promise<File> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(arquivo.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(arquivo.name)) return arquivo;
  try {
    const bmp = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * escala)), h = Math.max(1, Math.round(bmp.height * escala));
    const tela = document.createElement("canvas");
    tela.width = w; tela.height = h;
    const ctx = tela.getContext("2d");
    if (!ctx) return arquivo;
    ctx.fillStyle = "#fff"; // PNG com fundo transparente vira branco em vez de preto
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", qualidade));
    if (!blob || blob.size >= arquivo.size) return blob && arquivo.size > 1_500_000 ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : arquivo;
    return new File([blob], arquivo.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return arquivo;
  }
}

/** Envia a foto ao painel e devolve a URL pública. Lança Error com mensagem pronta para mostrar. */
export async function enviarFoto(arquivo: File): Promise<string> {
  const pronta = await reduzirFoto(arquivo);
  const fd = new FormData();
  fd.append("foto", pronta);
  const r = await fetch("/api/admin/fotos", { method: "POST", body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro ?? "Não foi possível enviar a foto.");
  return j.url as string;
}
