import Link from "next/link";
import { Pagina, Paginacao, Vazio, css } from "@/components/AdminUI/AdminUI";
import PedidosLista from "@/components/PedidosLista/PedidosLista";
import { q } from "@/lib/db";
import { expirarPedidos, rotuloStatus, type Status } from "@/lib/pedidos";

const POR_PAGINA = 25;

const FILTROS: { id: string; rotulo: string; sql: string }[] = [
  { id: "todos", rotulo: "Todos", sql: "true" },
  { id: "pagamento_informado", rotulo: "Pix para conferir", sql: "status = 'pagamento_informado' and metodo = 'pix'" },
  { id: "aguardando_pagamento", rotulo: "Aguardando pagamento", sql: "status = 'aguardando_pagamento'" },
  { id: "a_enviar", rotulo: "A enviar", sql: "status in ('pago','em_separacao')" },
  { id: "enviado", rotulo: "Enviados", sql: "status = 'enviado'" },
  { id: "entregue", rotulo: "Entregues", sql: "status = 'entregue'" },
  { id: "encerrados", rotulo: "Cancelados e expirados", sql: "status in ('cancelado','expirado','reembolsado')" },
];

/** Monta o endereço da lista mantendo o filtro e a busca (só entra na URL o que foge do padrão). */
const endereco = (o: { s?: string; q?: string; pg?: number }) => {
  const p = new URLSearchParams();
  if (o.s && o.s !== "todos") p.set("s", o.s);
  if (o.q) p.set("q", o.q);
  if (o.pg && o.pg > 1) p.set("pg", String(o.pg));
  const qs = p.toString();
  return `/admin/pedidos${qs ? `?${qs}` : ""}`;
};

export default async function Pedidos({ searchParams }: { searchParams: Promise<{ s?: string; q?: string; pg?: string }> }) {
  await expirarPedidos();
  const { s, q: busca, pg } = await searchParams;
  const filtro = FILTROS.find((f) => f.id === s) ?? FILTROS[0];
  const termo = (busca ?? "").replace(/[%_\\]/g, "").trim().slice(0, 60);
  const onde = `${filtro.sql} and ($1 = '' or comprador_nome ilike '%' || $1 || '%' or numero::text = $1)`;

  const [{ n: total }] = await q<{ n: number }>(`select count(*)::int as n from pedidos where ${onde}`, [termo]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pagina = Math.min(Math.max(1, Number.parseInt(pg ?? "1", 10) || 1), paginas);
  const linhas = await q<{ id: string; numero: number; status: Status; metodo: string; comprador_nome: string; total_centavos: number; criado_em: string; entrega_tipo: string; end_cidade: string | null }>(
    `select id, numero, status, metodo, comprador_nome, total_centavos, criado_em, entrega_tipo, end_cidade from pedidos where ${onde}
     order by criado_em desc limit ${POR_PAGINA} offset ${(pagina - 1) * POR_PAGINA}`, [termo]);

  return (
    <Pagina titulo="Pedidos" sub="Toque em um pedido para ver os dados, confirmar o pagamento e atualizar a entrega.">
      <form className={css.ferramentas} action="/admin/pedidos" role="search">
        <input name="q" defaultValue={termo} placeholder="Buscar nome ou nº" className={css.input} aria-label="Buscar pedido" enterKeyHint="search" type="search" />
        {filtro.id !== "todos" && <input type="hidden" name="s" value={filtro.id} />}
        <button className={css.botaoSec} type="submit">Buscar</button>
        {termo && <Link href={endereco({ s: filtro.id })} className={css.botaoSec}>Limpar</Link>}
      </form>
      <div className={css.filtros}>
        {FILTROS.map((f) => <Link key={f.id} href={endereco({ s: f.id, q: termo })} className={`${css.filtro} ${filtro.id === f.id ? css.filtroAtivo : ""}`}>{f.rotulo}</Link>)}
      </div>
      {linhas.length === 0 ? <Vazio>{termo ? "Nenhum pedido encontrado para essa busca." : "Nenhum pedido aqui."}</Vazio> : (<>
        <PedidosLista linhas={linhas.map((p) => ({
          id: p.id, numero: p.numero, nome: p.comprador_nome, metodo: p.metodo, total: p.total_centavos, status: p.status, rotulo: rotuloStatus(p.status, p.metodo),
          entrega: p.entrega_tipo === "retirada" ? "Retirada" : p.entrega_tipo === "local" ? "Entrega local" : p.end_cidade ?? "",
          criadoEm: new Date(p.criado_em).toISOString(), conferir: p.status === "pagamento_informado" && p.metodo === "pix",
        }))} />
        <Paginacao pagina={pagina} total={total} porPagina={POR_PAGINA} href={(n) => endereco({ s: filtro.id, q: termo, pg: n })} />
      </>)}
    </Pagina>
  );
}
