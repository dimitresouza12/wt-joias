import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { assinaturaValida, cobrarCartao, consultarPagamento } from "../mp";

process.env.MP_ACCESS_TOKEN = "token-de-teste";
process.env.MP_PUBLIC_KEY = "chave-de-teste";

const pedido = {
  codigo: "abc123", numero: 1, valorCentavos: 15990, email: "comprador@example.com", cpf: "52998224725", nome: "Comprador",
  cartao: { token: "t".repeat(32), paymentMethodId: "visa", parcelas: 2 }, tentativa: 1,
};
type Chamada = { url: string; init?: RequestInit };
const responder = (status: number, corpo: unknown, chamadas: Chamada[] = []) => {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    chamadas.push({ url: String(url), init });
    return new Response(JSON.stringify(corpo), { status });
  }) as typeof fetch;
};

test("cartão: cria a order com valores em texto e aprova", async () => {
  const chamadas: Chamada[] = [];
  responder(201, { id: "ORD01J49MMW3SSBK5PSV3DFR32959", status: "processed", status_detail: "accredited" }, chamadas);
  const r = await cobrarCartao(pedido);
  assert.equal(r.status, "aprovado");
  assert.equal(r.paymentId, "ORD01J49MMW3SSBK5PSV3DFR32959");
  assert.equal(chamadas[0].url, "https://api.mercadopago.com/v1/orders");
  const corpo = JSON.parse(String(chamadas[0].init?.body));
  assert.equal(corpo.total_amount, "159.90");
  assert.equal(corpo.transactions.payments[0].amount, "159.90");
  assert.equal(corpo.transactions.payments[0].payment_method.installments, 2);
});

test("cartão: recusa, análise e erro não viram aprovação", async () => {
  responder(402, { errors: [{ code: "failed" }], data: { id: "ORD01J49MMW3SSBK5PSV3DFR32959", status: "failed", transactions: { payments: [{ status: "failed", status_detail: "insufficient_amount" }] } } });
  const recusa = await cobrarCartao(pedido);
  assert.equal(recusa.status, "recusado");
  assert.equal(recusa.mensagem, "Saldo insuficiente no cartão.");
  responder(201, { id: "ORD01J49MMW3SSBK5PSV3DFR32959", status: "processing", status_detail: "in_process" });
  assert.equal((await cobrarCartao(pedido)).status, "em_analise");
  responder(400, { errors: [{ code: "invalid_properties" }] });
  assert.equal((await cobrarCartao(pedido)).status, "erro");
});

test("webhook: consulta a order e só credita quando processada", async () => {
  responder(200, { status: "processed", status_detail: "accredited", external_reference: "abc123", total_amount: "159.90" });
  assert.deepEqual(await consultarPagamento("ORD01J49MMW3SSBK5PSV3DFR32959"), { status: "approved", externalReference: "abc123", valorCentavos: 15990 });
  responder(200, { status: "action_required", status_detail: "waiting_payment", external_reference: "abc123", total_amount: "159.90" });
  assert.equal((await consultarPagamento("ORD01J49MMW3SSBK5PSV3DFR32959"))?.status, "action_required");
  assert.equal(await consultarPagamento("123456"), null);
});

test("webhook: assinatura", () => {
  process.env.MP_WEBHOOK_SECRET = "segredo";
  const id = "ORD01J49MMW3SSBK5PSV3DFR32959";
  const v1 = crypto.createHmac("sha256", "segredo").update(`id:${id.toLowerCase()};request-id:r1;ts:1;`).digest("hex");
  const h = new Headers({ "x-signature": `ts=1,v1=${v1}`, "x-request-id": "r1" });
  assert.equal(assinaturaValida(h, id), true);
  assert.equal(assinaturaValida(h, "ORD00000000000000000000000000"), false);
});
