import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/**
 * Fotos de produto e comprovantes de Pix. Tudo vira WebP (grande e miniatura) em UPLOAD_DIR, com nome aleatório.
 * Em produção, aponte UPLOAD_DIR para um volume persistente do Easypanel (e entre no backup).
 * Re-codificar a imagem remove metadados (GPS etc.) e impede que um arquivo disfarçado seja servido como imagem.
 */
export const MAX_FOTO = 8 * 1024 * 1024;
export const MAX_COMPROVANTE = 6 * 1024 * 1024;
const CHAVE = /^[a-f0-9]{16}$/;

export const raizUploads = () => process.env.UPLOAD_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "uploads");
const dir = (sub: string) => path.join(/*turbopackIgnore: true*/ raizUploads(), sub);

export const novaChave = () => crypto.randomBytes(8).toString("hex");
export const chaveValida = (c: string) => CHAVE.test(c);

async function converter(arquivo: File, max: number, lado: number) {
  if (arquivo.size > max) throw new Error(`O arquivo é grande demais (máximo de ${Math.round(max / 1024 / 1024)} MB).`);
  const entrada = Buffer.from(await arquivo.arrayBuffer());
  try {
    // limitInputPixels protege contra imagens "bomba" que explodem na memória.
    const base = sharp(entrada, { failOn: "error", limitInputPixels: 60_000_000 }).rotate();
    const [grande, mini] = await Promise.all([
      base.clone().resize(lado, lado, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer(),
      base.clone().resize(240, 240, { fit: "cover" }).webp({ quality: 78 }).toBuffer(),
    ]);
    return { grande, mini };
  } catch {
    throw new Error("Não consegui ler essa imagem. Use uma foto JPG, PNG ou WebP.");
  }
}

/** Foto de produto: devolve a URL pública (/api/fotos/<chave>). */
export async function salvarFotoProduto(arquivo: File): Promise<string> {
  const { grande, mini } = await converter(arquivo, MAX_FOTO, 1400);
  const chave = novaChave();
  await fs.mkdir(dir("fotos"), { recursive: true });
  await Promise.all([fs.writeFile(path.join(dir("fotos"), `${chave}.webp`), grande), fs.writeFile(path.join(dir("fotos"), `${chave}-t.webp`), mini)]);
  return `/api/fotos/${chave}`;
}

export async function apagarFotoProduto(url: string) {
  const m = /^\/api\/fotos\/([a-f0-9]{16})$/.exec(url);
  if (!m) return; // fotos antigas ficam em /public e não são apagadas
  await Promise.all([`${m[1]}.webp`, `${m[1]}-t.webp`].map((f) => fs.rm(path.join(dir("fotos"), f), { force: true })));
}

export async function lerFotoProduto(chave: string, mini: boolean): Promise<Buffer | null> {
  if (!CHAVE.test(chave)) return null;
  try { return await fs.readFile(path.join(dir("fotos"), `${chave}${mini ? "-t" : ""}.webp`)); } catch { return null; }
}

/** Comprovante de Pix: imagem (re-codificada) ou PDF. Devolve a chave e o tipo gravado. */
export async function salvarComprovante(arquivo: File): Promise<string> {
  const chave = novaChave();
  await fs.mkdir(dir("comprovantes"), { recursive: true });
  if (arquivo.size > MAX_COMPROVANTE) throw new Error("O comprovante é grande demais (máximo de 6 MB).");
  const buf = Buffer.from(await arquivo.arrayBuffer());
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") {
    await fs.writeFile(path.join(dir("comprovantes"), `${chave}.pdf`), buf);
    return `${chave}.pdf`;
  }
  const { grande } = await converter(arquivo, MAX_COMPROVANTE, 2000);
  await fs.writeFile(path.join(dir("comprovantes"), `${chave}.webp`), grande);
  return `${chave}.webp`;
}

export async function lerComprovante(nome: string): Promise<{ dados: Buffer; tipo: string } | null> {
  const m = /^([a-f0-9]{16})\.(pdf|webp)$/.exec(nome);
  if (!m) return null;
  try {
    return { dados: await fs.readFile(path.join(dir("comprovantes"), nome)), tipo: m[2] === "pdf" ? "application/pdf" : "image/webp" };
  } catch { return null; }
}
