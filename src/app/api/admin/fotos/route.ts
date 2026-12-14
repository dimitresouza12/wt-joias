import { adminOuNull } from "@/lib/auth";
import { erroJson, json } from "@/lib/api";
import { salvarFotoProduto } from "@/lib/arquivos";
import { ErroPedido } from "@/lib/pedidos";

/** Envio de foto de produto pelo painel. Devolve a URL pública (/api/fotos/<chave>). */
export async function POST(req: Request) {
  try {
    if (!(await adminOuNull())) return json({ erro: "Entre no painel de novo." }, 401);
    const form = await req.formData();
    const arq = form.get("foto");
    if (!(arq instanceof File) || !arq.size) throw new ErroPedido("Escolha uma foto.");
    try {
      return json({ url: await salvarFotoProduto(arq) }, 201);
    } catch (e) {
      throw new ErroPedido(e instanceof Error ? e.message : "Foto inválida.");
    }
  } catch (e) {
    return erroJson(e);
  }
}
