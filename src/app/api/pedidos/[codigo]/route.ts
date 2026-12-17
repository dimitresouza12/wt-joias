import { erroJson, json } from "@/lib/api";
import { emailConfigurado } from "@/lib/email";
import { configPagamentoPublica, pixDoPedido } from "@/lib/pagamento";
import { conferirPagamentoMp, expirarPedidos, getPedidoPublico } from "@/lib/pedidos";
import { ipDe, podeTentar } from "@/lib/limite";

/** Situação do pedido (página de acompanhamento e tela de pagamento). Inclui o Pix enquanto estiver pendente. */
export async function GET(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  try {
    if (!podeTentar(`pedido-get:${ipDe(req)}`, 120, 60_000)) return json({ erro: "Muitas consultas." }, 429);
    const { codigo } = await params;
    await conferirPagamentoMp(codigo);
    await expirarPedidos();
    let p = await getPedidoPublico(codigo);
    if (!p) return json({ erro: "Pedido não encontrado." }, 404);
    const pendente = p.status === "aguardando_pagamento" || p.status === "pagamento_informado";
    const pix = p.metodo === "pix" && pendente ? await pixDoPedido(codigo).catch(() => null) : null;
    if (pix?.automatico) p = (await getPedidoPublico(codigo)) ?? p; // gerar o Pix define o prazo do pedido
    return json({ pedido: p, email: emailConfigurado(), pix, pagamento: pendente ? await configPagamentoPublica() : null });
  } catch (e) {
    return erroJson(e);
  }
}
