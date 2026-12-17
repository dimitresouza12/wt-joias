import { q } from "./db";

/** Fuso do lojista: dias e meses do painel são contados no horário do Ceará, não no do servidor. */
const TZ = "America/Fortaleza";
/** Pedidos que contam como venda (dinheiro confirmado). */
const VENDIDOS = "('pago','em_separacao','enviado','entregue')";

export type DiaVenda = { dia: string; receita: number; pedidos: number };
export type Resumo = {
  receita: number; pedidos: number; ticketMedio: number; itens: number;
  receitaAnterior: number; pedidosAnterior: number; ticketAnterior: number;
};
export type Dashboard = {
  dias: number;
  resumo: Resumo;
  serie: DiaVenda[];
  porMetodo: { metodo: "pix" | "cartao"; receita: number; pedidos: number }[];
  topProdutos: { nome: string; quantidade: number; receita: number }[];
  fila: { aConferir: number; aguardando: number; aEnviar: number; enviados: number; valorAConferir: number; valorAguardando: number };
  estoqueBaixo: { id: string; produto: string; rotulo: string; estoque: number }[];
  semPreco: number;
  semEstoque: number;
  recentes: { id: string; numero: number; status: string; nome: string; total: number; criadoEm: string; metodo: string }[];
};

export async function getDashboard(dias: number): Promise<Dashboard> {
  const n = [7, 30, 90].includes(dias) ? dias : 30;
  const hoje = `(now() at time zone '${TZ}')::date`;
  const diaPago = `(pago_em at time zone '${TZ}')::date`;

  const [resumoRow] = await q<Record<string, number>>(
    `select
       coalesce(sum(p.total_centavos) filter (where ${diaPago} >= ${hoje} - ($1::int - 1)), 0)::int as receita,
       (count(*) filter (where ${diaPago} >= ${hoje} - ($1::int - 1)))::int as pedidos,
       coalesce(sum(p.total_centavos) filter (where ${diaPago} between ${hoje} - (2 * $1::int - 1) and ${hoje} - $1::int), 0)::int as receita_ant,
       (count(*) filter (where ${diaPago} between ${hoje} - (2 * $1::int - 1) and ${hoje} - $1::int))::int as pedidos_ant
     from pedidos p where p.status in ${VENDIDOS} and p.pago_em is not null`, [n]);
  const [{ itens }] = await q<{ itens: number }>(
    `select coalesce(sum(i.quantidade), 0)::int as itens from pedido_itens i join pedidos p on p.id = i.pedido_id
     where p.status in ${VENDIDOS} and p.pago_em is not null and ${diaPago} >= ${hoje} - ($1::int - 1)`, [n]);

  const serie = await q<DiaVenda>(
    `with dias as (select d::date as dia from generate_series(${hoje} - ($1::int - 1), ${hoje}, interval '1 day') d),
          v as (select ${diaPago} as dia, count(*)::int as pedidos, sum(total_centavos)::int as receita from pedidos
                where status in ${VENDIDOS} and pago_em is not null and ${diaPago} >= ${hoje} - ($1::int - 1) group by 1)
     select to_char(dias.dia, 'YYYY-MM-DD') as dia, coalesce(v.receita, 0)::int as receita, coalesce(v.pedidos, 0)::int as pedidos
     from dias left join v on v.dia = dias.dia order by dias.dia`, [n]);

  const porMetodo = await q<{ metodo: "pix" | "cartao"; receita: number; pedidos: number }>(
    `select metodo, sum(total_centavos)::int as receita, count(*)::int as pedidos from pedidos
     where status in ${VENDIDOS} and pago_em is not null and ${diaPago} >= ${hoje} - ($1::int - 1) group by metodo order by receita desc`, [n]);

  const topProdutos = await q<{ nome: string; quantidade: number; receita: number }>(
    `select i.produto_nome as nome, sum(i.quantidade)::int as quantidade, sum(i.quantidade * i.preco_centavos)::int as receita
     from pedido_itens i join pedidos p on p.id = i.pedido_id
     where p.status in ${VENDIDOS} and p.pago_em is not null and ${diaPago} >= ${hoje} - ($1::int - 1)
     group by i.produto_nome order by receita desc limit 6`, [n]);

  const [fila] = await q<Dashboard["fila"]>(
    `select
       (count(*) filter (where status = 'pagamento_informado' and metodo = 'pix'))::int as "aConferir",
       (count(*) filter (where status = 'aguardando_pagamento'))::int as aguardando,
       (count(*) filter (where status in ('pago','em_separacao')))::int as "aEnviar",
       (count(*) filter (where status = 'enviado'))::int as enviados,
       coalesce(sum(total_centavos) filter (where status = 'pagamento_informado' and metodo = 'pix'), 0)::int as "valorAConferir",
       coalesce(sum(total_centavos) filter (where status = 'aguardando_pagamento'), 0)::int as "valorAguardando"
     from pedidos`);

  const estoqueBaixo = await q<Dashboard["estoqueBaixo"][number]>(
    `select v.id, p.nome as produto, v.rotulo, v.estoque from variacoes v join produtos p on p.id = v.produto_id
     where p.ativo and v.ativo and v.preco_centavos > 0 and v.estoque <= 2 order by v.estoque, p.nome limit 8`);
  const [{ semPreco, semEstoque }] = await q<{ semPreco: number; semEstoque: number }>(
    `select
       (select count(*)::int from produtos p where p.ativo and not exists (select 1 from variacoes v where v.produto_id = p.id and v.preco_centavos > 0)) as "semPreco",
       (select count(*)::int from variacoes v join produtos p on p.id = v.produto_id where p.ativo and v.ativo and v.preco_centavos > 0 and v.estoque = 0) as "semEstoque"`);

  const recentes = await q<{ id: string; numero: number; status: string; nome: string; total: number; criadoEm: string; metodo: string }>(
    `select id, numero, status, comprador_nome as nome, total_centavos as total, criado_em as "criadoEm", metodo from pedidos order by criado_em desc limit 6`);

  const receita = resumoRow.receita, pedidos = resumoRow.pedidos;
  return {
    dias: n,
    resumo: {
      receita, pedidos, itens, ticketMedio: pedidos ? Math.round(receita / pedidos) : 0,
      receitaAnterior: resumoRow.receita_ant, pedidosAnterior: resumoRow.pedidos_ant,
      ticketAnterior: resumoRow.pedidos_ant ? Math.round(resumoRow.receita_ant / resumoRow.pedidos_ant) : 0,
    },
    serie, porMetodo, topProdutos, fila, estoqueBaixo, semPreco, semEstoque, recentes,
  };
}

/** Variação percentual entre dois valores. null quando não há base de comparação. */
export const variacao = (atual: number, anterior: number): number | null => (anterior > 0 ? ((atual - anterior) / anterior) * 100 : atual > 0 ? null : 0);

/** Vendas confirmadas no período (para a página de vendas e a exportação CSV). */
export type LinhaVenda = {
  id: string; numero: number; pagoEm: string; nome: string; email: string; metodo: string; parcelas: number; entrega: string;
  cidade: string | null; uf: string | null; subtotal: number; desconto: number; cupom: string | null; frete: number; total: number; status: string; itens: string;
};

export async function getVendas(dias: number): Promise<LinhaVenda[]> {
  const n = [7, 30, 90, 365].includes(dias) ? dias : 30;
  return q<LinhaVenda>(
    `select p.id, p.numero, p.pago_em as "pagoEm", p.comprador_nome as nome, p.comprador_email as email, p.metodo, p.parcelas, p.entrega_tipo as entrega,
       p.end_cidade as cidade, p.end_uf as uf, p.subtotal_centavos as subtotal, p.desconto_centavos as desconto, p.cupom_codigo as cupom, p.frete_centavos as frete, p.total_centavos as total, p.status,
       (select string_agg(i.quantidade || 'x ' || i.produto_nome || ' (' || i.variacao_rotulo || ')', '; ' order by i.produto_nome)
          from pedido_itens i where i.pedido_id = p.id) as itens
     from pedidos p where p.status in ${VENDIDOS} and p.pago_em is not null and (p.pago_em at time zone '${TZ}')::date >= (now() at time zone '${TZ}')::date - ($1::int - 1)
     order by p.pago_em desc limit 1000`, [n]);
}
