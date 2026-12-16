import { erroJson, json, lerJson } from "@/lib/api";
import { q } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { pixDisponivel } from "@/lib/mp";
import { ErroPedido, codigoValido, evento } from "@/lib/pedidos";

/** Troca a forma de pagamento de um pedido que ainda não foi pago (ex.: cartão recusado, passa para Pix). */
export async function POST(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  try {
    const { codigo } = await params;
    const { metodo } = await lerJson<{ metodo: string }>(req);
    if (!codigoValido(codigo) || (metodo !== "pix" && metodo !== "cartao")) throw new ErroPedido("Requisição inválida.");
    const cfg = await getConfig();
    if (metodo === "pix" && !pixDisponivel(cfg)) throw new ErroPedido("O Pix ainda não está configurado.", 503);
    const [p] = await q<{ id: string; status: string }>("select id, status from pedidos where codigo = $1", [codigo]);
    if (!p) throw new ErroPedido("Pedido não encontrado.", 404);
    if (p.status !== "aguardando_pagamento") throw new ErroPedido("Este pedido não aceita troca de pagamento.", 409);
    await q("update pedidos set metodo = $2, atualizado_em = now(), expira_em = greatest(expira_em, now() + interval '30 minutes') where id = $1", [p.id, metodo]);
    await evento(null, p.id, "cliente", "trocou_metodo", metodo);
    return json({ ok: true });
  } catch (e) {
    return erroJson(e);
  }
}
