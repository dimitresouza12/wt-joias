import { q } from "./db";
import { emailConfigurado, linkPedido } from "./email";
import { ROTULO_STATUS, podeIr, rotuloStatus, type Status } from "./pedidos";

/** Tudo o que o painel mostra de um pedido, já pronto para a tela (o navegador não recebe regra nem consulta). */
export type PedidoDetalhado = {
  id: string; numero: number; codigo: string; status: Status; rotulo: string; metodo: "pix" | "cartao"; parcelas: number;
  criadoEm: string; pagoEm: string | null; informadoEm: string | null; expiraEm: string | null; enviadoEm: string | null;
  cliente: { nome: string; cpf: string; email: string; whatsapp: string };
  entrega: { tipo: "envio" | "local" | "retirada"; servico: string; prazoDias: number | null; cep: string; logradouro: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string };
  rastreio: string; anotacao: string; linkCliente: string;
  itens: { nome: string; rotulo: string; quantidade: number; precoCentavos: number; foto: string | null }[];
  subtotalCentavos: number; descontoCentavos: number; cupom: string | null; freteCentavos: number; totalCentavos: number;
  comprovante: "imagem" | "pdf" | null; pixAutomatico: boolean; mpId: string | null; mpStatus: string | null;
  alertas: string[]; emails: { quando: string; texto: string }[]; historico: { quando: string; texto: string; quem: string }[];
  emailConfigurado: boolean;
  acoes: { confirmar: boolean; naoLocalizado: boolean; separar: boolean; enviar: boolean; entregar: boolean; cancelar: boolean; reembolsar: boolean };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);
const txt = (v: unknown) => (v == null ? "" : String(v));

function descrever(tipo: string, detalhe: string): string {
  if (tipo.startsWith("status:")) return `${ROTULO_STATUS[tipo.slice(7) as Status] ?? tipo.slice(7)}${detalhe ? ` · ${detalhe}` : ""}`;
  const nomes: Record<string, string> = {
    criado: "Pedido criado", informou_pagamento: "Cliente avisou que pagou", cartao_tentativa: "Tentativa no cartão", trocou_metodo: "Cliente trocou a forma de pagamento",
    rastreio: "Rastreio", email: "E-mail", dados: "Dados corrigidos", alerta: "Atenção",
  };
  return `${nomes[tipo] ?? tipo}${detalhe ? ` · ${detalhe}` : ""}`;
}
const quemFez = (quem: string) => (quem.startsWith("admin:") ? quem.slice(6) : quem === "mercadopago" ? "Mercado Pago" : quem);

export async function carregarPedidoAdmin(id: string): Promise<PedidoDetalhado | null> {
  if (!UUID.test(id)) return null;
  const [p] = await q<Record<string, unknown>>("select * from pedidos where id = $1", [id]);
  if (!p) return null;
  const [itens, eventos] = await Promise.all([
    q<{ produto_nome: string; variacao_rotulo: string; quantidade: number; preco_centavos: number; foto_url: string | null }>(
      "select produto_nome, variacao_rotulo, quantidade, preco_centavos, foto_url from pedido_itens where pedido_id = $1 order by produto_nome", [id]),
    q<{ quando: string; quem: string; tipo: string; detalhe: string }>("select quando, quem, tipo, detalhe from pedido_eventos where pedido_id = $1 order by quando, id", [id]),
  ]);
  const status = p.status as Status;
  const metodo = p.metodo as "pix" | "cartao";
  const comprovante = p.comprovante_chave ? (String(p.comprovante_chave).endsWith(".pdf") ? "pdf" as const : "imagem" as const) : null;
  return {
    id, numero: p.numero as number, codigo: p.codigo as string, status, rotulo: rotuloStatus(status, metodo), metodo, parcelas: p.parcelas as number,
    criadoEm: iso(p.criado_em)!, pagoEm: iso(p.pago_em), informadoEm: iso(p.pagamento_informado_em), expiraEm: iso(p.expira_em), enviadoEm: iso(p.enviado_em),
    cliente: { nome: txt(p.comprador_nome), cpf: txt(p.comprador_cpf), email: txt(p.comprador_email), whatsapp: txt(p.comprador_whatsapp) },
    entrega: {
      tipo: p.entrega_tipo as "envio" | "local" | "retirada", servico: txt(p.frete_servico), prazoDias: (p.frete_prazo_dias as number | null) ?? null,
      cep: txt(p.end_cep), logradouro: txt(p.end_logradouro), numero: txt(p.end_numero), complemento: txt(p.end_complemento), bairro: txt(p.end_bairro), cidade: txt(p.end_cidade), uf: txt(p.end_uf),
    },
    rastreio: txt(p.rastreio), anotacao: txt(p.observacao_admin), linkCliente: linkPedido(p.codigo as string),
    itens: itens.map((i) => ({ nome: i.produto_nome, rotulo: i.variacao_rotulo, quantidade: i.quantidade, precoCentavos: i.preco_centavos, foto: i.foto_url })),
    subtotalCentavos: p.subtotal_centavos as number, descontoCentavos: p.desconto_centavos as number, cupom: (p.cupom_codigo as string | null) ?? null,
    freteCentavos: p.frete_centavos as number, totalCentavos: p.total_centavos as number,
    comprovante, pixAutomatico: !!p.pix_mp_id, mpId: (p.mp_payment_id as string | null) ?? null, mpStatus: (p.mp_status as string | null) ?? null,
    alertas: eventos.filter((e) => e.tipo === "alerta").map((e) => e.detalhe),
    emails: eventos.filter((e) => e.tipo === "email").map((e) => ({ quando: iso(e.quando)!, texto: e.detalhe })),
    historico: eventos.map((e) => ({ quando: iso(e.quando)!, texto: descrever(e.tipo, e.detalhe), quem: quemFez(e.quem) })),
    emailConfigurado: emailConfigurado(),
    acoes: {
      confirmar: podeIr(status, "pago"), naoLocalizado: status === "pagamento_informado", separar: status === "pago",
      enviar: podeIr(status, "enviado"), entregar: podeIr(status, "entregue"), cancelar: podeIr(status, "cancelado"), reembolsar: podeIr(status, "reembolsado"),
    },
  };
}
