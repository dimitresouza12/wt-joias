import { json } from "@/lib/api";
import { q } from "@/lib/db";
import { assinaturaValida, consultarPagamento } from "@/lib/mp";
import { evento, mudarStatus } from "@/lib/pedidos";

/**
 * Notificação do Mercado Pago. Nunca confiamos no corpo: conferimos a assinatura (se houver segredo), consultamos o
 * pagamento na API do Mercado Pago e só então confirmamos, se o pedido e o valor baterem. Repetir é inofensivo.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  let dataId = url.searchParams.get("data.id") ?? "";
  if (!dataId) {
    try {
      dataId = String(((await req.json()) as { data?: { id?: string | number } })?.data?.id ?? "");
    } catch {
      /* corpo vazio */
    }
  }
  if (!dataId) return json({ ok: true });
  if (process.env.MP_WEBHOOK_SECRET && !assinaturaValida(req.headers, dataId)) return json({ erro: "assinatura inválida" }, 401);

  const pg = await consultarPagamento(dataId);
  if (!pg) return json({ ok: true });
  const dedup = await q("insert into webhook_eventos (id) values ($1) on conflict do nothing returning id", [`mp:${dataId}:${pg.status}`]);
  if (!dedup.length) return json({ ok: true });

  const [p] = await q<{ id: string; status: string; total_centavos: number }>(
    "select id, status, total_centavos from pedidos where codigo = $1", [pg.externalReference]);
  if (!p) return json({ ok: true });
  await q("update pedidos set mp_payment_id = $2, mp_status = $3 where id = $1", [p.id, dataId, pg.status]);
  if (pg.status === "approved") {
    if (pg.valorCentavos !== p.total_centavos) {
      await evento(null, p.id, "mercadopago", "alerta", `valor pago ${pg.valorCentavos} difere do pedido ${p.total_centavos}`);
    } else if (p.status === "aguardando_pagamento" || p.status === "pagamento_informado") {
      await mudarStatus(p.id, "pago", "mercadopago");
    } else {
      await evento(null, p.id, "mercadopago", "alerta", `pagamento aprovado com o pedido em “${p.status}”: confira no Mercado Pago`);
    }
  }
  return json({ ok: true });
}
