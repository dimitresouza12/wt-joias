import { erroJson, json } from "@/lib/api";
import { salvarComprovante } from "@/lib/arquivos";
import { ipDe, podeTentar } from "@/lib/limite";
import { ErroPedido, codigoValido, informarPagamento } from "@/lib/pedidos";

/** "Já paguei": avisa o lojista e, se quiser, anexa o comprovante (imagem ou PDF). */
export async function POST(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  try {
    if (!podeTentar(`informar:${ipDe(req)}`, 15, 3600_000)) return json({ erro: "Muitas tentativas. Tente mais tarde." }, 429);
    const { codigo } = await params;
    if (!codigoValido(codigo)) throw new ErroPedido("Pedido não encontrado.", 404);
    let comprovante: string | null = null;
    if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const form = await req.formData();
      const arq = form.get("comprovante");
      if (arq instanceof File && arq.size > 0) {
        try {
          comprovante = await salvarComprovante(arq);
        } catch (e) {
          throw new ErroPedido(e instanceof Error ? e.message : "Comprovante inválido.");
        }
      }
    }
    await informarPagamento(codigo, comprovante);
    return json({ ok: true });
  } catch (e) {
    return erroJson(e);
  }
}
