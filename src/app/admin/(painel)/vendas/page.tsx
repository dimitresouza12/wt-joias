import Link from "next/link";
import Icone from "@/components/Icone/Icone";
import KpiCard from "@/components/KpiCard/KpiCard";
import { Pagina, Paginacao, Selo, Vazio, css, dataHora, tomStatus } from "@/components/AdminUI/AdminUI";
import { getVendas } from "@/lib/dashboard";
import { ROTULO_STATUS, type Status } from "@/lib/pedidos";
import { brl } from "@/lib/util";

const POR_PAGINA = 25;
const PERIODOS = [{ d: 7, r: "7 dias" }, { d: 30, r: "30 dias" }, { d: 90, r: "90 dias" }, { d: 365, r: "1 ano" }];

/** Relatório das vendas confirmadas, com totais e exportação para planilha. */
export default async function Vendas({ searchParams }: { searchParams: Promise<{ p?: string; pg?: string }> }) {
  const { p, pg } = await searchParams;
  const dias = PERIODOS.some((x) => x.d === Number(p)) ? Number(p) : 30;
  const vendas = await getVendas(dias);
  const receita = vendas.reduce((s, v) => s + v.total, 0);
  const frete = vendas.reduce((s, v) => s + v.frete, 0);
  const paginas = Math.max(1, Math.ceil(vendas.length / POR_PAGINA));
  const pagina = Math.min(Math.max(1, Number.parseInt(pg ?? "1", 10) || 1), paginas);
  const vendasPagina = vendas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const pix = vendas.filter((v) => v.metodo === "pix").length;

  return (
    <Pagina titulo="Relatório de vendas" sub="Pedidos com pagamento confirmado. O dia vale pelo horário do Ceará."
      acoes={<a className={css.botao} href={`/api/admin/vendas?p=${dias}`} download><Icone nome="baixar" tamanho={16} /> Baixar planilha (CSV)</a>}>
      <div className={css.filtros}>
        {PERIODOS.map((x) => <Link key={x.d} href={`/admin/vendas?p=${x.d}`} className={`${css.filtro} ${dias === x.d ? css.filtroAtivo : ""}`}>Últimos {x.r}</Link>)}
      </div>

      <div className={css.kpis}>
        <KpiCard destaque icone="vendas" rotulo="Faturamento" valor={brl(receita)} detalhe={`${dias === 365 ? "no ano" : `em ${dias} dias`}`} />
        <KpiCard icone="pedidos" rotulo="Pedidos" valor={String(vendas.length)} detalhe={vendas.length ? `${pix} no Pix · ${vendas.length - pix} no cartão` : "nenhum no período"} />
        <KpiCard icone="cartao" rotulo="Ticket médio" valor={brl(vendas.length ? Math.round(receita / vendas.length) : 0)} detalhe="por pedido" />
        <KpiCard icone="caminhao" rotulo="Frete cobrado" valor={brl(frete)} detalhe="incluído no faturamento" />
      </div>

      {vendas.length === 0 ? <Vazio>Nenhuma venda confirmada neste período.</Vazio> : (<>
        <ul className={`${css.lista} ${css.soCelular}`} aria-label="Lista de vendas">
          {vendasPagina.map((v) => (
            <li key={v.id}>
              <Link className={css.cartaoLinha} href={`/admin/pedidos/${v.id}`} aria-label={`Pedido ${v.numero}, ${v.nome}, ${brl(v.total)}`}>
                <span className={css.cartaoTopo}><b className={css.cartaoNumero}>#{v.numero}</b><Selo tom={tomStatus(v.status as Status)}>{ROTULO_STATUS[v.status as Status]}</Selo></span>
                <span className={css.cartaoCorpo}>
                  <b className={css.cartaoNome}>{v.nome}</b>
                  <span className={css.cartaoNota}>{v.itens}</span>
                  <span className={css.cartaoMeta}>
                    <span>{v.metodo === "pix" ? "Pix" : `Cartão ${v.parcelas}x`}</span>
                    <span>{v.entrega === "retirada" ? "Retirada" : v.entrega === "local" ? "Entrega local" : `${v.cidade}/${v.uf}`}</span>
                    <span>Pago em {dataHora(v.pagoEm)}</span>
                  </span>
                </span>
                <span className={css.cartaoValor}>{brl(v.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className={`${css.tabelaWrap} ${css.soDesktop}`} tabIndex={0} role="region" aria-label="Tabela de vendas (role para os lados)">
          <table className={css.tabela}>
            <thead><tr><th>Pedido</th><th>Pago em</th><th>Cliente</th><th>Itens</th><th>Pagamento</th><th>Entrega</th><th className={css.num}>Total</th><th>Situação</th></tr></thead>
            <tbody>
              {vendasPagina.map((v) => (
                <tr key={v.id}>
                  <td><Link className={css.linkLinha} href={`/admin/pedidos/${v.id}`}>#{v.numero}</Link></td>
                  <td>{dataHora(v.pagoEm)}</td>
                  <td>{v.nome}</td>
                  <td style={{ maxWidth: 280, whiteSpace: "normal" }}><small style={{ color: "var(--muted)" }}>{v.itens}</small></td>
                  <td>{v.metodo === "pix" ? "Pix" : `Cartão ${v.parcelas}x`}</td>
                  <td>{v.entrega === "retirada" ? "Retirada" : v.entrega === "local" ? "Local" : `${v.cidade}/${v.uf}`}</td>
                  <td className={css.num}><b>{brl(v.total)}</b></td>
                  <td><Selo tom={tomStatus(v.status as Status)}>{ROTULO_STATUS[v.status as Status]}</Selo></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginacao pagina={pagina} total={vendas.length} porPagina={POR_PAGINA} href={(n) => `/admin/vendas?p=${dias}${n > 1 ? `&pg=${n}` : ""}`} />
      </>)}
      {vendas.length >= 1000 && <p className={css.alerta} style={{ marginTop: "1rem" }}>Mostrando as 1.000 vendas mais recentes do período.</p>}
    </Pagina>
  );
}
