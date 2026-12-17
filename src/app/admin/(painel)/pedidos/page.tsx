import Link from "next/link";
import { Pagina, Paginacao, Selo, Vazio, css, dataHora, tomStatus } from "@/components/AdminUI/AdminUI";
import { q } from "@/lib/db";
import { expirarPedidos, rotuloStatus, type Status } from "@/lib/pedidos";
import { brl } from "@/lib/util";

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
    <Pagina titulo="Pedidos" sub="Confira o Pix no extrato do Inter antes de confirmar o pagamento.">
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
        <ul className={`${css.lista} ${css.soCelular}`} aria-label="Lista de pedidos">
          {linhas.map((p) => (
            <li key={p.id}>
              <Link className={css.cartaoLinha} href={`/admin/pedidos/${p.id}`} aria-label={`Pedido ${p.numero}, ${p.comprador_nome}, ${brl(p.total_centavos)}, ${rotuloStatus(p.status, p.metodo)}`}>
                <span className={css.cartaoTopo}><b className={css.cartaoNumero}>#{p.numero}</b><Selo tom={tomStatus(p.status)}>{rotuloStatus(p.status, p.metodo)}</Selo></span>
                <span className={css.cartaoCorpo}>
                  <b className={css.cartaoNome}>{p.comprador_nome}</b>
                  <span className={css.cartaoMeta}>
                    <span>{p.metodo === "pix" ? "Pix" : "Cartão"}</span>
                    <span>{p.entrega_tipo === "retirada" ? "Retirada" : p.entrega_tipo === "local" ? "Entrega local" : p.end_cidade}</span>
                    <span>{dataHora(p.criado_em)}</span>
                  </span>
                </span>
                <span className={css.cartaoValor}>{brl(p.total_centavos)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className={`${css.tabelaWrap} ${css.soDesktop}`} tabIndex={0} role="region" aria-label="Tabela de pedidos (role para os lados)">
          <table className={css.tabela}>
            <thead><tr><th>Pedido</th><th>Cliente</th><th>Entrega</th><th>Pagamento</th><th className={css.num}>Total</th><th>Situação</th><th>Data</th></tr></thead>
            <tbody>
              {linhas.map((p) => (
                <tr key={p.id}>
                  <td><Link className={css.linkLinha} href={`/admin/pedidos/${p.id}`}>#{p.numero}</Link></td>
                  <td>{p.comprador_nome}</td>
                  <td>{p.entrega_tipo === "retirada" ? "Retirada" : p.entrega_tipo === "local" ? "Local" : p.end_cidade}</td>
                  <td>{p.metodo === "pix" ? "Pix" : "Cartão"}</td>
                  <td className={css.num}>{brl(p.total_centavos)}</td>
                  <td><Selo tom={tomStatus(p.status)}>{rotuloStatus(p.status, p.metodo)}</Selo></td>
                  <td>{dataHora(p.criado_em)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginacao pagina={pagina} total={total} porPagina={POR_PAGINA} href={(n) => endereco({ s: filtro.id, q: termo, pg: n })} />
      </>)}
    </Pagina>
  );
}
