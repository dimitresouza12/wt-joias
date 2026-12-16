import { json } from "@/lib/api";
import { assinaturaValida, consultarPagamento } from "@/lib/mp";
import { aplicarPagamentoMp } from "@/lib/pedidos";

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
  if (pg) await aplicarPagamentoMp(pg, dataId);
  return json({ ok: true });
}
