import { q } from "./db";
import { getConfig, semJurosDe } from "./config";
import { gerarBRCode, normalizarChave, qrDataUrl } from "./pix";
import { criarPixMp, modoCartao, pixAutomatico, pixDisponivel } from "./mp";
import { ErroPedido, evento } from "./pedidos";

/**
 * Pix "copia e cola" e QR de um pedido, com o valor exato.
 * Automático (Mercado Pago): a cobrança é criada na primeira vez que a tela pede e confirma sozinha.
 * Manual (chave do lojista): também é a reserva se o Mercado Pago falhar, para a venda não se perder.
 */
export async function pixDoPedido(codigo: string) {
  const cfg = await getConfig();
  const [p] = await q<{ id: string; numero: number; status: string; total_centavos: number; comprador_email: string; pix_mp_id: string | null; pix_payload: string | null; pix_falhou: boolean }>(
    "select id, numero, status, total_centavos, comprador_email, pix_mp_id, pix_payload, pix_falhou from pedidos where codigo = $1", [codigo]);
  if (!p) throw new ErroPedido("Pedido não encontrado.", 404);

  let automatico = p.pix_mp_id ? p.pix_payload : null;
  if (!automatico && pixAutomatico(cfg) && !p.pix_falhou && p.status === "aguardando_pagamento") {
    const minutos = Math.max(30, cfg.pix_expira_minutos);
    const novo = await criarPixMp({ codigo, numero: p.numero, valorCentavos: p.total_centavos, email: p.comprador_email, minutos });
    if (novo) {
      await q("update pedidos set pix_mp_id = $2, pix_payload = $3, expira_em = now() + make_interval(mins => $4) where id = $1 and pix_mp_id is null",
        [p.id, novo.id, novo.payload, minutos]);
      automatico = novo.payload;
    } else if (cfg.pix_chave) {
      // Fica no manual até o fim: o QR Code não pode trocar enquanto o cliente está pagando.
      await q("update pedidos set pix_falhou = true, expira_em = now() + make_interval(hours => $2) where id = $1", [p.id, cfg.prazo_pedido_horas]);
      await evento(null, p.id, "sistema", "alerta", "Mercado Pago não gerou o Pix; o pedido seguiu no Pix manual");
    }
  }
  if (automatico) return { payload: automatico, qr: await qrDataUrl(automatico), automatico: true };

  if (!cfg.pix_chave) throw new ErroPedido("O Pix ainda não está configurado.", 503);
  const payload = gerarBRCode({
    chave: normalizarChave(cfg.pix_chave, cfg.pix_tipo),
    valorCentavos: p.total_centavos,
    nome: cfg.pix_nome,
    cidade: cfg.pix_cidade,
    txid: `WT${p.numero}`,
  });
  return { payload, qr: await qrDataUrl(payload), automatico: false };
}

/** O que o navegador precisa saber para montar a tela de pagamento (nunca a chave, só se está ligado). */
export async function configPagamentoPublica() {
  const cfg = await getConfig();
  const modo = modoCartao();
  return {
    pix: pixDisponivel(cfg),
    cartao: cfg.cartao_ativo && modo !== "off" ? { modo, publicKey: modo === "mp" ? process.env.MP_PUBLIC_KEY! : null, parcelasMax: cfg.parcelas_max, semJuros: semJurosDe(cfg) } : null,
  };
}
