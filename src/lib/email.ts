import { q } from "./db";
import { brl } from "./util";

/**
 * E-mail com provedor plugável. Com RESEND_API_KEY (e EMAIL_FROM) envia pelo Resend; sem provedor, grava na caixa de
 * saída (tabela emails_saida), que serve para desenvolvimento e testes. Falha de e-mail nunca derruba o pedido.
 */
export type Email = { para: string; assunto: string; texto: string; html?: string };

/** Sem provedor nada chega a ninguém: as telas não podem prometer e-mail, e o painel avisa. */
export const emailConfigurado = () => !!process.env.RESEND_API_KEY;

export async function enviarEmail(e: Email): Promise<boolean> {
  const chave = process.env.RESEND_API_KEY;
  try {
    if (chave) {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "WT Joias <pedidos@wtjoias.com.br>", to: [e.para], subject: e.assunto, text: e.texto, html: e.html, reply_to: process.env.EMAIL_REPLY_TO || undefined }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) console.error("[email] recusado pelo provedor", r.status);
      return r.ok;
    }
    await q("insert into emails_saida (para, assunto, texto, html) values ($1,$2,$3,$4)", [e.para, e.assunto, e.texto, e.html ?? null]);
    return true;
  } catch (err) {
    console.error("[email] falha", err instanceof Error ? err.message : err);
    return false;
  }
}

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const site = () => (process.env.SITE_URL ?? "https://wtjoias.com.br").replace(/\/$/, "");

const caixa = (titulo: string, corpo: string, botao?: { texto: string; url: string }) => `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#ede0c4;font-family:Arial,Helvetica,sans-serif;color:#16130f">
<div style="max-width:540px;margin:0 auto;padding:28px 18px"><div style="background:#f5ebd5;border:1px solid #d9c58f;border-radius:6px;padding:28px">
<p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#7d5d16;letter-spacing:.28em">WT JOIAS</p>
<h1 style="margin:0 0 14px;font-size:22px">${titulo}</h1>${corpo}
${botao ? `<p style="margin:24px 0"><a href="${botao.url}" style="background:#c9a24c;color:#16130f;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:2px;display:inline-block;letter-spacing:.06em">${botao.texto}</a></p><p style="font-size:12.5px;color:#6a5f45">Se o botão não abrir, copie este endereço:<br>${botao.url}</p>` : ""}
</div></div></body></html>`;

export type ResumoPedido = {
  numero: number; codigo: string; nome: string; email: string; totalCentavos: number; subtotalCentavos: number; freteCentavos: number;
  metodo: "pix" | "cartao"; descontoCentavos?: number; pixAutomatico?: boolean; entrega: string; itens: { nome: string; rotulo: string; quantidade: number; precoCentavos: number }[];
  rastreio?: string | null;
};

const linhasItens = (p: ResumoPedido) => p.itens.map((i) => `${i.quantidade}x ${i.nome} (${i.rotulo}) · ${brl(i.precoCentavos * i.quantidade)}`).join("\n");
const htmlItens = (p: ResumoPedido) => `<ul style="padding-left:18px;font-size:14px;line-height:1.6">${p.itens.map((i) => `<li>${i.quantidade}x ${esc(i.nome)} (${esc(i.rotulo)}) · <b>${brl(i.precoCentavos * i.quantidade)}</b></li>`).join("")}</ul>
<p style="font-size:14px">${p.descontoCentavos ? `Desconto do cupom: <b>−${brl(p.descontoCentavos)}</b> · ` : ""}Frete: <b>${p.freteCentavos ? brl(p.freteCentavos) : "grátis"}</b> · Total: <b>${brl(p.totalCentavos)}</b></p>`;

export const linkPedido = (codigo: string) => `${site()}/pedido/${codigo}`;

export const emailPedidoRecebido = (p: ResumoPedido): Omit<Email, "para"> => ({
  assunto: `Pedido #${p.numero} recebido · WT Joias`,
  texto: `Olá, ${p.nome}!\n\nRecebemos o seu pedido #${p.numero}.\n\n${linhasItens(p)}\n\n${p.descontoCentavos ? `Desconto do cupom: −${brl(p.descontoCentavos)}\n` : ""}Frete: ${p.freteCentavos ? brl(p.freteCentavos) : "grátis"}\nTotal: ${brl(p.totalCentavos)}\n\n${p.metodo !== "pix" ? "" : p.pixAutomatico ? "Pague com o Pix na página do pedido: a confirmação é automática.\n" : "Pague com o Pix e depois toque em 'Já paguei' na página do pedido.\n"}Acompanhe aqui: ${linkPedido(p.codigo)}\n`,
  html: caixa(`Pedido #${p.numero} recebido`, `<p style="font-size:15px;line-height:1.55">Olá, ${esc(p.nome)}! Recebemos o seu pedido.</p>${htmlItens(p)}${p.metodo !== "pix" ? "" : p.pixAutomatico ? `<p style="font-size:14px">Pague com o <b>Pix</b> na página do pedido: a confirmação é automática.</p>` : `<p style="font-size:14px">Pague com o <b>Pix</b> e depois toque em <b>“Já paguei”</b> na página do pedido.</p>`}`, { texto: "Ver meu pedido", url: linkPedido(p.codigo) }),
});

export const emailNovoPedidoLojista = (p: ResumoPedido, adminUrl: string): Omit<Email, "para"> => ({
  assunto: `Novo pedido #${p.numero} · ${brl(p.totalCentavos)}`,
  texto: `Novo pedido #${p.numero} de ${p.nome}.\n\n${linhasItens(p)}\n\nEntrega: ${p.entrega}\nTotal: ${brl(p.totalCentavos)} (${p.metodo === "pix" ? "Pix" : "cartão"})\n\nAbra o painel: ${adminUrl}\n`,
  html: caixa(`Novo pedido #${p.numero}`, `<p style="font-size:15px">${esc(p.nome)} · ${p.metodo === "pix" ? "Pix" : "cartão"}</p>${htmlItens(p)}<p style="font-size:14px">Entrega: ${esc(p.entrega)}</p>${p.metodo === "pix" && !p.pixAutomatico ? `<p style="font-size:13px;color:#6a5f45">Confira o Pix no extrato do banco antes de confirmar.</p>` : ""}`, { texto: "Abrir no painel", url: adminUrl }),
});

export const emailPagamentoConfirmado = (p: ResumoPedido): Omit<Email, "para"> => ({
  assunto: `Pagamento confirmado · pedido #${p.numero}`,
  texto: `Olá, ${p.nome}! O pagamento do pedido #${p.numero} foi confirmado. Já estamos preparando o seu pedido.\n\nAcompanhe: ${linkPedido(p.codigo)}\n`,
  html: caixa("Pagamento confirmado", `<p style="font-size:15px;line-height:1.55">Olá, ${esc(p.nome)}! O pagamento do pedido <b>#${p.numero}</b> foi confirmado. Já estamos preparando o seu pedido.</p>`, { texto: "Ver meu pedido", url: linkPedido(p.codigo) }),
});

export const emailEnviado = (p: ResumoPedido): Omit<Email, "para"> => ({
  assunto: `Seu pedido #${p.numero} foi enviado`,
  texto: `Olá, ${p.nome}! O pedido #${p.numero} saiu para entrega.${p.rastreio ? `\nCódigo de rastreio: ${p.rastreio}\nRastrear: https://rastreio.superfrete.com/#/tracking/${p.rastreio}` : ""}\n\nAcompanhe: ${linkPedido(p.codigo)}\n`,
  html: caixa("Seu pedido foi enviado", `<p style="font-size:15px;line-height:1.55">Olá, ${esc(p.nome)}! O pedido <b>#${p.numero}</b> saiu para entrega.</p>${p.rastreio ? `<p style="font-size:14px">Código de rastreio: <b>${esc(p.rastreio)}</b></p>` : ""}`, { texto: p.rastreio ? "Rastrear o pedido" : "Ver meu pedido", url: p.rastreio ? `https://rastreio.superfrete.com/#/tracking/${encodeURIComponent(p.rastreio)}` : linkPedido(p.codigo) }),
});
