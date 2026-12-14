import crypto from "node:crypto";

/**
 * Cartão pelo Mercado Pago, dentro do site (Checkout Transparente).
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
};

const MENSAGENS: Record<string, string> = {
  cc_rejected_insufficient_amount: "Saldo insuficiente no cartão.",
  cc_rejected_bad_filled_card_number: "Número do cartão incorreto.",
  cc_rejected_bad_filled_date: "Validade incorreta.",
  cc_rejected_bad_filled_security_code: "Código de segurança incorreto.",
  cc_rejected_bad_filled_other: "Confira os dados do cartão.",
  cc_rejected_call_for_authorize: "O banco pediu autorização. Ligue para o banco ou use outro cartão.",
  cc_rejected_card_disabled: "Cartão desabilitado. Use outro cartão.",
  cc_rejected_high_risk: "Pagamento recusado por segurança. Use outro cartão ou pague no Pix.",
  cc_rejected_max_attempts: "Limite de tentativas atingido. Use outro cartão ou pague no Pix.",
  cc_rejected_duplicated_payment: "Já existe um pagamento igual a este.",
};

export async function cobrarCartao(p: {
  codigo: string; numero: number; valorCentavos: number; email: string; cpf: string; nome: string; cartao: DadosCartao; tentativa: number;
}): Promise<ResultadoCartao> {
  const modo = modoCartao();
  if (modo === "off") return { status: "erro", mensagem: "O pagamento no cartão não está disponível no momento. Pague no Pix." };

  if (modo === "sandbox") {
    const fim = p.cartao.token.replace("sandbox-", "");
    if (fim === "1111") return { status: "aprovado", paymentId: `sbx-${p.codigo}-${p.tentativa}`, mensagem: "Pagamento aprovado." };
    return { status: "recusado", detalhe: "cc_rejected_other_reason", mensagem: "Pagamento recusado pelo banco. Use outro cartão ou pague no Pix." };
  }

  try {
    const r = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
        // Mesmo pedido + mesma tentativa nunca cobra duas vezes.
        "X-Idempotency-Key": `${p.codigo}-${p.tentativa}`,
      },
      body: JSON.stringify({
        transaction_amount: p.valorCentavos / 100,
        token: p.cartao.token,
        description: `WT Joias · pedido ${p.numero}`,
        installments: p.cartao.parcelas,
        payment_method_id: p.cartao.paymentMethodId,
        ...(p.cartao.issuerId ? { issuer_id: Number(p.cartao.issuerId) } : {}),
        payer: { email: p.email, identification: { type: "CPF", number: p.cpf } },
        external_reference: p.codigo,
        statement_descriptor: "WTJOIAS",
        notification_url: `${process.env.SITE_URL ?? ""}/api/mp/webhook`,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await r.json().catch(() => ({}))) as { id?: number; status?: string; status_detail?: string };
    const id = j.id ? String(j.id) : undefined;
    if (j.status === "approved") return { status: "aprovado", paymentId: id, mensagem: "Pagamento aprovado." };
    if (j.status === "in_process" || j.status === "pending") return { status: "em_analise", paymentId: id, mensagem: "Pagamento em análise. Avisamos por e-mail assim que for aprovado." };
    if (j.status === "rejected") return { status: "recusado", paymentId: id, detalhe: j.status_detail, mensagem: MENSAGENS[j.status_detail ?? ""] ?? "Pagamento recusado. Use outro cartão ou pague no Pix." };
    console.error("[mp] resposta inesperada", r.status, j.status, j.status_detail);
    return { status: "erro", mensagem: "Não foi possível processar o cartão agora. Tente de novo ou pague no Pix." };
  } catch (e) {
    console.error("[mp] falha de rede", e instanceof Error ? e.message : e);
    return { status: "erro", mensagem: "Não foi possível falar com o Mercado Pago. Tente de novo ou pague no Pix." };
  }
}

/** Consulta um pagamento (usado pelo webhook: nunca confiamos só no que chega na notificação). */
export async function consultarPagamento(id: string): Promise<{ status: string; externalReference: string; valorCentavos: number } | null> {
  if (!/^\d{3,20}$/.test(id)) return null;
  try {
    const r = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, {
      headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` },
      signal: AbortSignal.timeout(12_000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { status?: string; external_reference?: string; transaction_amount?: number };
    if (!j.status || !j.external_reference || typeof j.transaction_amount !== "number") return null;
    return { status: j.status, externalReference: j.external_reference, valorCentavos: Math.round(j.transaction_amount * 100) };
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
  const manifest = `id:${dataId.toLowerCase()};request-id:${headers.get("x-request-id") ?? ""};ts:${ts};`;
  const esperado = crypto.createHmac("sha256", segredo).update(manifest).digest("hex");
  const a = Buffer.from(esperado), b = Buffer.from(v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
