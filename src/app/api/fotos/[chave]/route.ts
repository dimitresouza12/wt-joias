import { chaveValida, lerFotoProduto } from "@/lib/arquivos";

export const dynamic = "force-dynamic";

/** Foto de produto enviada pelo painel (?t=1 devolve a miniatura). O nome muda a cada troca, então pode ficar em cache por 1 ano. */
export async function GET(req: Request, { params }: { params: Promise<{ chave: string }> }) {
  const { chave } = await params;
  if (!chaveValida(chave)) return new Response("Não encontrada", { status: 404 });
  const mini = new URL(req.url).searchParams.get("t") === "1";
  const arquivo = await lerFotoProduto(chave, mini);
  if (!arquivo) return new Response("Não encontrada", { status: 404 });
  return new Response(new Uint8Array(arquivo), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(arquivo.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
