import { erroJson, json, lerJson } from "@/lib/api";
import { q } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { ipDe, podeTentar } from "@/lib/limite";
import { cobrarCartao } from "@/lib/mp";
import { ErroPedido, aplicarPagamentoMp, cartaoEmAnalise, codigoValido, evento, reservarCartao, soltarCartao } from "@/lib/pedidos";

/**
 * Cobra o cartão no Mercado Pago. O corpo traz só o TOKEN do cartão (gerado no navegador), nunca o número.
 * Limite: 5 tentativas por pedido.
 */
export async function POST(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  try {
    const ip = ipDe(req);
    if (!podeTentar(`cartao:${ip}`, 12, 3600_000)) return json({ erro: "Muitas tentativas. Tente mais tarde ou pague no Pix." }, 429);
    const { codigo } = await params;
    if (!codigoValido(codigo)) throw new ErroPedido("Pedido não encontrado.", 404);
    const c = await lerJson<{ token: string; paymentMethodId: string; issuerId?: string; parcelas: number }>(req, 8_000);
    const cfg = await getConfig();
    const parcelas = Number(c.parcelas);
    if (!cfg.cartao_ativo) throw new ErroPedido("O cartão não está disponível. Pague no Pix.", 409);
    if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > cfg.parcelas_max) throw new ErroPedido("Número de parcelas inválido.");
    if (typeof c.token !== "string" || c.token.length < 8 || c.token.length > 200 || typeof c.paymentMethodId !== "string" || c.paymentMethodId.length > 40) {
      throw new ErroPedido("Dados do cartão inválidos.");
    }

    const [p] = await q<{ id: string; numero: number; status: string; total_centavos: number; comprador_email: string; comprador_cpf: string; comprador_nome: string }>(
      "select id, numero, status, total_centavos, comprador_email, comprador_cpf, comprador_nome from pedidos where codigo = $1", [codigo]);
    if (!p) throw new ErroPedido("Pedido não encontrado.", 404);
    if (p.status !== "aguardando_pagamento") throw new ErroPedido("Este pedido não está aguardando pagamento.", 409);
    // Uma cobrança por vez: duas abas, clique repetido ou uma resposta demorada não podem cobrar duas vezes.
    if (!(await reservarCartao(p.id, parcelas))) throw new ErroPedido("Já há um pagamento deste pedido em andamento. Espere um pouco antes de tentar de novo.", 409);
    const [{ n }] = await q<{ n: number }>("select count(*)::int as n from pedido_eventos where pedido_id = $1 and tipo = 'cartao_tentativa'", [p.id]);
    if (n >= 5) {
      await soltarCartao(p.id, null, null);
      throw new ErroPedido("Limite de tentativas no cartão atingido. Pague no Pix.", 429);
    }

    const r = await cobrarCartao({
      codigo, numero: p.numero, valorCentavos: p.total_centavos, email: p.comprador_email, cpf: p.comprador_cpf, nome: p.comprador_nome,
      cartao: { token: c.token, paymentMethodId: c.paymentMethodId, issuerId: c.issuerId, parcelas }, tentativa: n + 1,
    });
    await evento(null, p.id, "cliente", "cartao_tentativa", `${r.status}${r.detalhe ? ` · ${r.detalhe}` : ""}`);

    if (r.status === "aprovado") await aplicarPagamentoMp({ status: "approved", externalReference: codigo, valorCentavos: p.total_centavos }, r.paymentId ?? "");
    else if (r.status === "em_analise" || r.incerto) {
      await cartaoEmAnalise(p.id, r.paymentId ?? null);
      return json({ status: "em_analise", mensagem: "Estamos confirmando o seu pagamento. Não precisa pagar de novo." });
    } else await soltarCartao(p.id, r.paymentId ?? null, r.status);
    return json({ status: r.status, mensagem: r.mensagem });
  } catch (e) {
    return erroJson(e);
  }
}
