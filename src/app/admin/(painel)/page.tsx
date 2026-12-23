import Link from "next/link";
import GraficoVendas from "@/components/GraficoVendas/GraficoVendas";
import Icone from "@/components/Icone/Icone";
import KpiCard from "@/components/KpiCard/KpiCard";
import RoscaPagamento from "@/components/RoscaPagamento/RoscaPagamento";
import TopProdutos from "@/components/TopProdutos/TopProdutos";
import { Selo, css as ui, tomStatus, dataHora } from "@/components/AdminUI/AdminUI";
import { getConfig } from "@/lib/config";
import { getDashboard, variacao } from "@/lib/dashboard";
import { expirarPedidos, rotuloStatus, type Status } from "@/lib/pedidos";
import { pixDisponivel } from "@/lib/mp";
import { brl } from "@/lib/util";
import styles from "./dashboard.module.css";

const PERIODOS = [{ d: 7, r: "7 dias" }, { d: 30, r: "30 dias" }, { d: 90, r: "90 dias" }];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await expirarPedidos();
  const { p } = await searchParams;
  const dias = [7, 30, 90].includes(Number(p)) ? Number(p) : 30;
  const [d, cfg] = await Promise.all([getDashboard(dias), getConfig()]);
  const r = d.resumo;
  const deltaReceita = variacao(r.receita, r.receitaAnterior);
  const hoje = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Fortaleza" }).format(new Date());

  const pendencias: { texto: string; href: string }[] = [];
  if (!pixDisponivel(cfg)) pendencias.push({ texto: "Cadastre a chave Pix para receber pagamentos.", href: "/admin/config" });
  if (!cfg.cep_origem) pendencias.push({ texto: "Informe o CEP de onde você envia para o frete funcionar.", href: "/admin/config" });
  if (d.semPreco > 0) pendencias.push({ texto: `${d.semPreco} ${d.semPreco === 1 ? "produto está" : "produtos estão"} sem preço (aparecem como “sob consulta”).`, href: "/admin/precos?so=sem_preco" });

  const fila = [
    { icone: "pix" as const, n: d.fila.aConferir, rotulo: "Pix para conferir", sub: d.fila.aConferir ? brl(d.fila.valorAConferir) : "tudo em dia", href: "/admin/pedidos?s=pagamento_informado", alerta: d.fila.aConferir > 0 },
    { icone: "caminhao" as const, n: d.fila.aEnviar, rotulo: "Prontos para enviar", sub: "pagos, aguardando envio", href: "/admin/pedidos?s=a_enviar", alerta: d.fila.aEnviar > 0 },
    { icone: "relogio" as const, n: d.fila.aguardando, rotulo: "Aguardando pagamento", sub: d.fila.aguardando ? brl(d.fila.valorAguardando) : "nenhum", href: "/admin/pedidos?s=aguardando_pagamento", alerta: false },
    { icone: "check" as const, n: d.fila.enviados, rotulo: "A caminho do cliente", sub: "enviados, ainda não entregues", href: "/admin/pedidos?s=enviado", alerta: false },
  ];

  return (
    <div className={styles.pagina}>
      <header className={styles.cab}>
        <div>
          <h1 className={styles.titulo}>Início</h1>
          <p className={styles.data}>{hoje}</p>
        </div>
        <nav className={styles.periodos} aria-label="Período">
          {PERIODOS.map((x) => <Link key={x.d} href={`/admin?p=${x.d}`} className={`${styles.periodo} ${dias === x.d ? styles.periodoOn : ""}`}>{x.r}</Link>)}
        </nav>
      </header>

      {pendencias.length > 0 && (
        <aside className={styles.pendencias} aria-label="Pendências de configuração">
          <Icone nome="alerta" tamanho={20} />
          <ul>{pendencias.map((x) => <li key={x.texto}><Link href={x.href}>{x.texto}</Link></li>)}</ul>
        </aside>
      )}

      <section className={styles.kpis} aria-label="Indicadores">
        <KpiCard icone="pedidos" rotulo="Pedidos pagos" valor={String(r.pedidos)} delta={variacao(r.pedidos, r.pedidosAnterior)} detalhe={`vs. ${dias} dias antes`} />
        <KpiCard icone="cartao" rotulo="Ticket médio" valor={brl(r.ticketMedio)} delta={variacao(r.ticketMedio, r.ticketAnterior)} detalhe="por pedido" />
        <KpiCard icone="produtos" rotulo="Peças vendidas" valor={String(r.itens)} detalhe={r.pedidos ? `${(r.itens / r.pedidos).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} por pedido` : "no período"} />
      </section>

      <div className={styles.duas}>
        <section className={`${styles.painel} ${styles.pendentes}`} aria-label="O que fazer agora">
          <h2 className={styles.h2}>O que fazer agora</h2>
          <ul className={styles.acoes}>
            {fila.map((f) => (
              <li key={f.rotulo}>
                <Link href={f.href} className={styles.acao}>
                  <span className={`${styles.acaoNum} ${f.alerta ? styles.acaoAlerta : ""}`}>{f.n}</span>
                  <span className={styles.acaoTexto}><b>{f.rotulo}</b><small>{f.sub}</small></span>
                  <span className={styles.acaoSeta} aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      <section className={`${styles.painel} ${styles.grafico}`}>
        <header className={styles.painelCab}>
          <div>
            <h2 className={styles.h2}>Faturamento</h2>
            <p className={styles.total}>
              <b>{brl(r.receita)}</b>
              {deltaReceita !== undefined && (
                <span className={`${styles.chip} ${deltaReceita != null && deltaReceita > 0.05 ? styles.chipSobe : deltaReceita != null && deltaReceita < -0.05 ? styles.chipDesce : ""}`}>
                  {deltaReceita != null && deltaReceita > 0.05 && <Icone nome="alta" tamanho={14} />}
                  {deltaReceita != null && deltaReceita < -0.05 && <Icone nome="baixa" tamanho={14} />}
                  {deltaReceita === null ? "novo" : `${Math.abs(deltaReceita).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`}
                </span>
              )}
            </p>
            <p className={styles.sub}>Últimos {dias} dias, com pagamento confirmado. Comparado aos {dias} dias antes.</p>
          </div>
          <Link href={`/admin/vendas?p=${dias}`} className={styles.link}>Ver relatório de vendas →</Link>
        </header>
        <GraficoVendas serie={d.serie} />
      </section>
      </div>

      <div className={styles.tres}>
        <section className={styles.painel}>
          <h2 className={styles.h2}>Mais vendidos</h2>
          <p className={styles.sub}>Por faturamento no período.</p>
          <TopProdutos itens={d.topProdutos} />
        </section>
        <section className={styles.painel}>
          <h2 className={styles.h2}>Forma de pagamento</h2>
          <p className={styles.sub}>Como os clientes estão pagando.</p>
          <div className={styles.miolo}><RoscaPagamento fatias={d.porMetodo} /></div>
        </section>
        <section className={styles.painel}>
          <header className={styles.painelCab}>
            <div><h2 className={styles.h2}>Estoque pedindo atenção</h2><p className={styles.sub}>{d.semEstoque > 0 ? `${d.semEstoque} esgotadas · ` : ""}2 unidades ou menos.</p></div>
          </header>
          {d.estoqueBaixo.length === 0 ? <p className={styles.vazio}>Nada com estoque baixo.</p> : (
            <ul className={styles.estoque}>
              {d.estoqueBaixo.slice(0, 6).map((e) => (
                <li key={e.id}>
                  <span className={styles.estNome}><b>{e.produto}</b><small>{e.rotulo}</small></span>
                  <span className={`${styles.estQtd} ${e.estoque === 0 ? styles.zero : ""}`}>{e.estoque === 0 ? "esgotado" : `${e.estoque} un.`}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/precos?so=estoque_baixo" className={styles.botao}>{d.estoqueBaixo.length > 6 ? "Ver todas e ajustar estoque" : "Ajustar estoque"}</Link>
        </section>
      </div>

      <section className={styles.painel}>
        <header className={styles.painelCab}>
          <div><h2 className={styles.h2}>Últimos pedidos</h2></div>
          <Link href="/admin/pedidos" className={styles.link}>Ver todos →</Link>
        </header>
        {d.recentes.length === 0 ? <p className={styles.vazio}>Nenhum pedido ainda. Quando o primeiro chegar, ele aparece aqui.</p> : (<>
          <ul className={`${ui.lista} ${ui.soCelular}`} aria-label="Últimos pedidos">
            {d.recentes.map((o) => (
              <li key={o.id}>
                <Link className={ui.cartaoLinha} href={`/admin/pedidos/${o.id}`} aria-label={`Pedido ${o.numero}, ${o.nome}, ${brl(o.total)}, ${rotuloStatus(o.status as Status, o.metodo)}`}>
                  <span className={ui.cartaoTopo}><b className={ui.cartaoNumero}>#{o.numero}</b><Selo tom={tomStatus(o.status as Status)}>{rotuloStatus(o.status as Status, o.metodo)}</Selo></span>
                  <span className={ui.cartaoCorpo}>
                    <b className={ui.cartaoNome}>{o.nome}</b>
                    <span className={ui.cartaoMeta}><span>{o.metodo === "pix" ? "Pix" : "Cartão"}</span><span>{dataHora(o.criadoEm)}</span></span>
                  </span>
                  <span className={ui.cartaoValor}>{brl(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className={`${styles.tabelaWrap} ${ui.soDesktop}`} tabIndex={0} role="region" aria-label="Tabela de últimos pedidos (role para os lados)">
            <table className={styles.tabela}>
              <thead><tr><th>Pedido</th><th>Cliente</th><th>Pagamento</th><th className={styles.num}>Total</th><th>Situação</th><th>Quando</th></tr></thead>
              <tbody>
                {d.recentes.map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/admin/pedidos/${o.id}`} className={styles.pedido}>#{o.numero}</Link></td>
                    <td>{o.nome}</td>
                    <td><span className={styles.metodo}><Icone nome={o.metodo === "pix" ? "pix" : "cartao"} tamanho={15} /> {o.metodo === "pix" ? "Pix" : "Cartão"}</span></td>
                    <td className={styles.num}>{brl(o.total)}</td>
                    <td><Selo tom={tomStatus(o.status as Status)}>{rotuloStatus(o.status as Status, o.metodo)}</Selo></td>
                    <td>{dataHora(o.criadoEm)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>)}
      </section>
    </div>
  );
}
