import { q } from "./db";
import { getConfig, semJurosDe } from "./config";
import { gerarBRCode, normalizarChave, qrDataUrl } from "./pix";
import { modoCartao } from "./mp";
import { ErroPedido } from "./pedidos";

/** Pix "copia e cola" e QR de um pedido, com o valor exato e o número do pedido como identificador. */
export async function pixDoPedido(codigo: string) {
  const cfg = await getConfig();
  const [p] = await q<{ numero: number; total_centavos: number }>("select numero, total_centavos from pedidos where codigo = $1", [codigo]);
  if (!p) throw new ErroPedido("Pedido não encontrado.", 404);
  if (!cfg.pix_chave) throw new ErroPedido("O Pix ainda não está configurado.", 503);
  const payload = gerarBRCode({
    chave: normalizarChave(cfg.pix_chave, cfg.pix_tipo),
    valorCentavos: p.total_centavos,
    nome: cfg.pix_nome,
    cidade: cfg.pix_cidade,
    txid: `WT${p.numero}`,
  });
  return { payload, qr: await qrDataUrl(payload) };
}

/** O que o navegador precisa saber para montar a tela de pagamento (nunca a chave, só se está ligado). */
export async function configPagamentoPublica() {
  const cfg = await getConfig();
  const modo = modoCartao();
  return {
    pix: !!cfg.pix_chave,
    cartao: cfg.cartao_ativo && modo !== "off" ? { modo, publicKey: modo === "mp" ? process.env.MP_PUBLIC_KEY! : null, parcelasMax: cfg.parcelas_max, semJuros: semJurosDe(cfg) } : null,
  };
}
