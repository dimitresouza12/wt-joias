import crypto from "node:crypto";
import type { Config } from "./config";

/**
 * Cartão pelo Mercado Pago, dentro do site (Checkout Transparente, API de Orders: /v1/orders).
 * No painel do Mercado Pago, o webhook usa o evento "Order (Mercado Pago)".
 * O número do cartão NUNCA passa pelo nosso servidor: o navegador troca os dados por um token (Secure Fields do
 * MercadoPago.js) e só o token chega aqui. ATENÇÃO: este adaptador foi escrito contra a documentação pública e
 * precisa ser validado com as credenciais de TESTE da conta do lojista antes de ir ao ar.
 *
 * Sem MP_ACCESS_TOKEN, em desenvolvimento, vale o modo "sandbox": token "sandbox-<4 últimos dígitos>"; termina em
 * 1111 aprova, qualquer outro recusa. Em produção, sem credenciais, o cartão fica desligado.
 */
export type ModoCartao = "mp" | "sandbox" | "off";

export function modoCartao(): ModoCartao {
  if (process.env.MP_ACCESS_TOKEN && process.env.MP_PUBLIC_KEY) return "mp";
  if (process.env.NODE_ENV !== "production" && process.env.CARTAO_SANDBOX === "1") return "sandbox";
  return "off";
}

/** O Pix automático usa o mesmo token do cartão. */
export const mpPronto = () => !!process.env.MP_ACCESS_TOKEN;
export const pixAutomatico = (c: Config) => c.pix_automatico && mpPronto();
/** Dá para vender no Pix? Pela chave cadastrada (manual) ou pelo Mercado Pago (automático). */
export const pixDisponivel = (c: Config) => !!c.pix_chave || pixAutomatico(c);

/** Cria a cobrança Pix no Mercado Pago. null = não deu (quem chama decide o que fazer). */
export async function criarPixMp(p: { codigo: string; numero: number; valorCentavos: number; email: string; minutos: number }): Promise<{ id: string; payload: string } | null> {
  const valor = (p.valorCentavos / 100).toFixed(2);
  try {
    const r = await fetch("https://api.mercadopago.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": `pix-${p.codigo}`,
      },
      body: JSON.stringify({
        type: "online",
        processing_mode: "automatic",
        total_amount: valor,
        external_reference: p.codigo,
        description: `WT Joias · pedido ${p.numero}`,
        payer: { email: p.email },
        transactions: { payments: [{ amount: valor, payment_method: { id: "pix", type: "bank_transfer" }, expiration_time: `PT${p.minutos}M` }] },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const j = (await r.json().catch(() => ({}))) as { id?: string; errors?: unknown; transactions?: { payments?: { payment_method?: { qr_code?: string } }[] } };
    const payload = j.transactions?.payments?.[0]?.payment_method?.qr_code;
    if (r.ok && j.id && payload) return { id: j.id, payload };
    console.error("[mp] pix não criado", r.status, JSON.stringify(j.errors ?? "").slice(0, 500));
  } catch (e) {
    console.error("[mp] falha de rede no pix", e instanceof Error ? e.message : e);
  }
  return null;
}

export type DadosCartao = {
  token: string;
  paymentMethodId: string;
  issuerId?: string;
  parcelas: number;
};

export type ResultadoCartao = {
  status: "aprovado" | "recusado" | "em_analise" | "erro";
  paymentId?: string;
  detalhe?: string;
  mensagem: string;
  /** Não dá para saber se cobrou (rede caiu, erro do lado deles): o pedido não pode aceitar outra tentativa já. */
  incerto?: boolean;
};

const MENSAGENS: Record<string, string> = {
  insufficient_amount: "Saldo insuficiente no cartão.",
  card_insufficient_amount: "Saldo insuficiente no cartão.",
  bad_filled_card_data: "Confira os dados do cartão.",
  invalid_card_token: "Confira os dados do cartão e tente de novo.",
  required_call_for_authorize: "O banco pediu autorização. Ligue para o banco ou use outro cartão.",
  card_disabled: "Cartão desabilitado. Use outro cartão.",
  high_risk: "Pagamento recusado por segurança. Use outro cartão ou pague no Pix.",
  max_attempts_exceeded: "Limite de tentativas atingido. Use outro cartão ou pague no Pix.",
  amount_limit_exceeded: "O valor passa do limite do cartão. Use outro cartão ou pague no Pix.",
  invalid_installments: "Este cartão não aceita esse número de parcelas.",
};

type Order = {
  id?: string; status?: string; status_detail?: string; external_reference?: string; total_amount?: string;
  transactions?: { payments?: { status?: string; status_detail?: string }[] };
};

export async function cobrarCartao(p: {
  codigo: string; numero: number; valorCentavos: number; email: string; cpf: string; nome: string; cartao: DadosCartao; tentativa: number;
}): Promise<ResultadoCartao> {
  const modo = modoCartao();
  if (modo === "off") return { status: "erro", mensagem: "O pagamento no cartão não está disponível no momento. Pague no Pix." };

  if (modo === "sandbox") {
    const fim = p.cartao.token.replace("sandbox-", "");
    if (fim === "1111") return { status: "aprovado", paymentId: `sbx-${p.codigo}-${p.tentativa}`, mensagem: "Pagamento aprovado." };
    return { status: "recusado", detalhe: "rejected_by_issuer", mensagem: "Pagamento recusado pelo banco. Use outro cartão ou pague no Pix." };
  }

  const valor = (p.valorCentavos / 100).toFixed(2);
  try {
    const r = await fetch("https://api.mercadopago.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
        // Mesmo pedido + mesma tentativa nunca cobra duas vezes.
        "X-Idempotency-Key": `${p.codigo}-${p.tentativa}`,
      },
      body: JSON.stringify({
        type: "online",
        processing_mode: "automatic",
        total_amount: valor,
        external_reference: p.codigo,
        description: `WT Joias · pedido ${p.numero}`,
        payer: { email: p.email, identification: { type: "CPF", number: p.cpf } },
        transactions: {
          payments: [{
            amount: valor,
            payment_method: {
              id: p.cartao.paymentMethodId,
              type: "credit_card",
              token: p.cartao.token,
              installments: p.cartao.parcelas,
              statement_descriptor: "WTJOIAS",
            },
          }],
        },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await r.json().catch(() => ({}))) as Order & { data?: Order; errors?: unknown };
    const order = j.data ?? j; // recusa costuma vir como erro HTTP, com a order dentro de "data"
    const id = order.id;
    const detalhe = order.transactions?.payments?.[0]?.status_detail ?? order.status_detail;
    if (order.status === "processed") return { status: "aprovado", paymentId: id, mensagem: "Pagamento aprovado." };
    if (r.ok && ["created", "processing", "in_review", "action_required"].includes(order.status ?? "")) {
      return { status: "em_analise", paymentId: id, mensagem: "Pagamento em análise. Avisamos por e-mail assim que for aprovado." };
    }
    if (order.status === "failed" || order.status === "canceled" || r.status === 402) {
      return { status: "recusado", paymentId: id, detalhe, mensagem: MENSAGENS[detalhe ?? ""] ?? "Pagamento recusado. Use outro cartão ou pague no Pix." };
    }
    console.error("[mp] resposta inesperada", r.status, order.status, order.status_detail, JSON.stringify(j.errors ?? "").slice(0, 500));
    const incerto = r.ok || r.status >= 500 || [408, 409, 423].includes(r.status);
    return { status: "erro", incerto, paymentId: id, mensagem: "Não foi possível processar o cartão agora. Tente de novo ou pague no Pix." };
  } catch (e) {
    console.error("[mp] falha de rede", e instanceof Error ? e.message : e);
    return { status: "erro", incerto: true, mensagem: "Não foi possível falar com o Mercado Pago. Tente de novo ou pague no Pix." };
  }
}

/** Consulta uma order (usado pelo webhook: nunca confiamos só no que chega na notificação). "approved" = dinheiro creditado. */
export async function consultarPagamento(id: string): Promise<{ status: string; externalReference: string; valorCentavos: number } | null> {
  if (!/^ORD[0-9A-Z]{10,40}$/i.test(id)) return null;
  try {
    const r = await fetch(`https://api.mercadopago.com/v1/orders/${id.toUpperCase()}`, {
      headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` },
      signal: AbortSignal.timeout(12_000),
    });
    if (!r.ok) return null;
    const o = (await r.json()) as Order;
    const valor = Number(o.total_amount);
    if (!o.status || !o.external_reference || !Number.isFinite(valor)) return null;
    const status = o.status === "processed" && o.status_detail === "accredited" ? "approved" : o.status;
    return { status, externalReference: o.external_reference, valorCentavos: Math.round(valor * 100) };
  } catch {
    return null;
  }
}

/** Confere a assinatura x-signature do webhook (HMAC-SHA256 do "manifest"). */
export function assinaturaValida(headers: Headers, dataId: string): boolean {
  const segredo = process.env.MP_WEBHOOK_SECRET;
  if (!segredo) return false;
  const assinatura = headers.get("x-signature") ?? "";
  const partes = Object.fromEntries(assinatura.split(",").map((s) => s.trim().split("=") as [string, string]));
  const ts = partes.ts, v1 = partes.v1;
  if (!ts || !v1) return false;
  // A documentação manda o id em minúsculas; aceitamos também como veio (nos dois casos só vale com o segredo certo).
  const recebido = Buffer.from(v1);
  return [dataId.toLowerCase(), dataId].some((id) => {
    const manifest = `id:${id};request-id:${headers.get("x-request-id") ?? ""};ts:${ts};`;
    const esperado = Buffer.from(crypto.createHmac("sha256", segredo).update(manifest).digest("hex"));
    return esperado.length === recebido.length && crypto.timingSafeEqual(esperado, recebido);
  });
}
