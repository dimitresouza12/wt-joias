import { erroJson, json, lerJson } from "@/lib/api";
import { q } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { ipDe, podeTentar } from "@/lib/limite";
import { pixDisponivel } from "@/lib/mp";
import { ErroPedido, codigoValido, evento } from "@/lib/pedidos";

/** Troca a forma de pagamento de um pedido que ainda não foi pago (ex.: cartão recusado, passa para Pix). */
export async function POST(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  try {
    if (!podeTentar(`metodo:${ipDe(req)}`, 20, 3600_000)) return json({ erro: "Muitas trocas. Tente mais tarde." }, 429);
    const { codigo } = await params;
    const { metodo } = await lerJson<{ metodo: string }>(req);
    if (!codigoValido(codigo) || (metodo !== "pix" && metodo !== "cartao")) throw new ErroPedido("Requisição inválida.");
    const cfg = await getConfig();
    if (metodo === "pix" && !pixDisponivel(cfg)) throw new ErroPedido("O Pix ainda não está configurado.", 503);
    const [p] = await q<{ id: string; status: string }>("select id, status from pedidos where codigo = $1", [codigo]);
    if (!p) throw new ErroPedido("Pedido não encontrado.", 404);
    if (p.status !== "aguardando_pagamento") throw new ErroPedido("Este pedido não aceita troca de pagamento.", 409);
    // Dá tempo de pagar pela outra forma, mas só até 2 h depois do pedido: trocar várias vezes não segura o estoque.
    const trocou = await q(
      `update pedidos set metodo = $2, atualizado_em = now(),
          expira_em = greatest(expira_em, least(now() + interval '30 minutes', criado_em + interval '2 hours'))
        where id = $1 and status = 'aguardando_pagamento' and (cartao_trava_ate is null or cartao_trava_ate < now()) returning id`, [p.id, metodo]);
    if (!trocou.length) throw new ErroPedido("Há um pagamento deste pedido em andamento. Espere um pouco.", 409);
    await evento(null, p.id, "cliente", "trocou_metodo", metodo);
    return json({ ok: true });
  } catch (e) {
    return erroJson(e);
  }
}
