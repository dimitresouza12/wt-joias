"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { agirPedidoAction, editarPedidoAction, type Resposta } from "@/app/admin/acoes-pedidos";
import { dataHora } from "@/components/AdminUI/AdminUI";
import ui from "@/components/AdminUI/AdminUI.module.css";
import type { PedidoDetalhado } from "@/lib/pedido-admin";
import { brl, linkWhatsApp } from "@/lib/util";
import styles from "./PedidoDetalhe.module.css";

const mascCpf = (c: string) => c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
const mascCep = (c: string) => c.replace(/(\d{5})(\d{3})/, "$1-$2");
const mascZap = (z: string) => z.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");

/** Um pedido inteiro: o que fazer, o que o cliente preencheu, pagamento, itens e histórico. Serve ao cartão e à página. */
export default function PedidoDetalhe({ inicial }: { inicial: PedidoDetalhado }) {
  const [p, setP] = useState(inicial);
  const [aviso, setAviso] = useState<{ ok?: string; erro?: string }>({});
  const [editando, setEditando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [ocupado, iniciar] = useTransition();

  function enviar(acao: (f: FormData) => Promise<Resposta>, f: FormData, depois?: () => void) {
    setAviso({});
    iniciar(async () => {
      try {
        const r = await acao(f);
        if (r.pedido) setP(r.pedido);
        setAviso({ ok: r.ok, erro: r.erro });
        if (!r.erro) depois?.();
      } catch {
        setAviso({ erro: "Não deu para salvar. Confira a internet e tente de novo." });
      }
    });
  }

  const agir = (acao: string, confirmar?: string, extra: Record<string, string> = {}) => {
    if (confirmar && !window.confirm(confirmar)) return;
    const f = new FormData();
    for (const [k, v] of Object.entries({ id: p.id, acao, ...extra })) f.set(k, v);
    enviar(agirPedidoAction, f);
  };

  const c = p.cliente, e = p.entrega;
  const primeiro = c.nome.split(" ")[0];
  const zap = linkWhatsApp(`55${c.whatsapp}`, `Olá, ${primeiro}! Aqui é da WT Joias, sobre o seu pedido #${p.numero}. Você acompanha por aqui: ${p.linkCliente}`);
  const endereco = e.tipo === "retirada" ? "Retirada na loja"
    : `${e.logradouro}, ${e.numero}${e.complemento ? ` · ${e.complemento}` : ""} · ${e.bairro} · ${e.cidade}/${e.uf} · CEP ${mascCep(e.cep)}`;
  const pixManual = p.metodo === "pix" && !p.pixAutomatico;
  const esperando = p.status === "aguardando_pagamento" || p.status === "pagamento_informado";

  async function copiarLink() {
    try { await navigator.clipboard.writeText(p.linkCliente); setCopiado(true); window.setTimeout(() => setCopiado(false), 2500); } catch { setAviso({ erro: "Não deu para copiar. Endereço: " + p.linkCliente }); }
  }

  return (
    <div className={styles.pedido}>
      {aviso.ok && <p className={`${ui.aviso} ${ui.avisoOk}`} role="status">{aviso.ok}</p>}
      {aviso.erro && <p className={`${ui.aviso} ${ui.avisoErro}`} role="alert">{aviso.erro}</p>}
      {p.alertas.map((t, k) => <p key={k} className={ui.alerta} role="alert"><b>Atenção:</b> {t}.</p>)}

      {p.status === "pagamento_informado" && p.metodo === "cartao" && (
        <p className={ui.alerta}>Cartão de <b>{brl(p.totalCentavos)}</b> esperando a resposta do Mercado Pago. O pedido se atualiza sozinho; se ficar parado, confira a cobrança no Mercado Pago antes de marcar como pago ou liberar nova tentativa.</p>
      )}
      {esperando && pixManual && (
        <div className={ui.alerta}>
          <p className={styles.alertaTitulo}>{p.status === "pagamento_informado" ? `O cliente avisou que pagou o Pix de ${brl(p.totalCentavos)}.` : `Aguardando o Pix de ${brl(p.totalCentavos)}.`}</p>
          <ol className={styles.passos}>
            <li>Abra o app do banco da chave Pix da loja (Inter).</li>
            <li>Procure uma entrada de <b>{brl(p.totalCentavos)}</b> a partir de {dataHora(p.criadoEm)}. O nome de quem pagou pode ser outro.</li>
            <li>Entrou? Toque em <b>Confirmar que o Pix caiu</b>. O comprovante sozinho não vale: pode ser falso.</li>
          </ol>
          {p.expiraEm && <p className={styles.nota}>{p.status === "pagamento_informado" ? "Confira até" : "O pedido expira em"} {dataHora(p.expiraEm)}{p.status === "pagamento_informado" ? ": depois disso o pedido expira e as peças voltam para a vitrine." : "."}</p>}
          <p className={styles.nota}>Para o Pix se confirmar sozinho: <Link href="/admin/config" className={styles.ligacao}>Configurações › Pagamentos</Link>.</p>
        </div>
      )}
      {esperando && p.metodo === "pix" && p.pixAutomatico && <p className={ui.alerta}>Aguardando o Pix de <b>{brl(p.totalCentavos)}</b>. O Mercado Pago confirma sozinho quando o cliente pagar.</p>}

      <section className={styles.secao} aria-label="O que fazer agora">
        <div className={styles.botoes}>
          {p.acoes.confirmar && <button type="button" className={ui.botao} disabled={ocupado} onClick={() => agir("confirmar")}>{p.metodo === "pix" ? "Confirmar que o Pix caiu" : "Marcar como pago"}</button>}
          {p.acoes.naoLocalizado && <button type="button" className={ui.botaoSec} disabled={ocupado} onClick={() => agir("nao_localizado")}>{p.metodo === "pix" ? "Não encontrei o Pix" : "Não foi cobrado: liberar nova tentativa"}</button>}
          {p.acoes.separar && <button type="button" className={ui.botaoSec} disabled={ocupado} onClick={() => agir("separar")}>Começar a separar</button>}
          {p.acoes.entregar && <button type="button" className={ui.botao} disabled={ocupado} onClick={() => agir("entregar")}>Marcar como entregue</button>}
        </div>
        {p.acoes.enviar && (
          <form className={styles.envio} onSubmit={(ev) => { ev.preventDefault(); agir("enviar", undefined, e.tipo === "envio" ? { rastreio: String(new FormData(ev.currentTarget).get("rastreio") ?? "") } : {}); }}>
            {e.tipo === "envio" && <input name="rastreio" defaultValue={p.rastreio} placeholder="Código de rastreio" className={ui.input} aria-label="Código de rastreio" />}
            <button type="submit" className={ui.botao} disabled={ocupado}>{e.tipo === "envio" ? "Marcar como enviado" : e.tipo === "retirada" ? "Entreguei (retirada)" : "Marcar como saiu para entrega"}</button>
          </form>
        )}
        {e.tipo === "envio" && (p.status === "pago" || p.status === "em_separacao") && (
          <p className={styles.nota}>Gere a etiqueta no <a href="https://web.superfrete.com" target="_blank" rel="noopener noreferrer" className={styles.ligacao}>SuperFrete</a> ({e.servico}) e cole o código acima. O cliente vê o rastreio na página do pedido.</p>
        )}
        <div className={styles.botoes}>
          <a href={zap} target="_blank" rel="noopener noreferrer" className={ui.botaoSec}>Chamar no WhatsApp</a>
          <button type="button" className={ui.botaoSec} onClick={copiarLink}>{copiado ? "Link copiado" : "Copiar link do pedido"}</button>
          <a href={p.linkCliente} target="_blank" rel="noopener noreferrer" className={ui.botaoSec}>Ver como o cliente vê</a>
        </div>
      </section>

      {editando ? (
        <form className={styles.secao} onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); f.set("id", p.id); enviar(editarPedidoAction, f, () => setEditando(false)); }}>
          <h3 className={styles.titulo}>Corrigir dados</h3>
          <div className={ui.grade2}>
            <label className={ui.campo}><span className={ui.rotulo}>Nome completo</span><input name="nome" defaultValue={c.nome} className={ui.input} maxLength={120} required /></label>
            <label className={ui.campo}><span className={ui.rotulo}>CPF</span><input name="cpf" defaultValue={mascCpf(c.cpf)} className={ui.input} inputMode="numeric" required /></label>
            <label className={ui.campo}><span className={ui.rotulo}>E-mail</span><input name="email" type="email" defaultValue={c.email} className={ui.input} required /></label>
            <label className={ui.campo}><span className={ui.rotulo}>WhatsApp com DDD</span><input name="whatsapp" type="tel" defaultValue={mascZap(c.whatsapp)} className={ui.input} required /></label>
            {e.tipo !== "retirada" && (<>
              <label className={ui.campo}><span className={ui.rotulo}>CEP</span><input name="cep" defaultValue={mascCep(e.cep)} className={ui.input} inputMode="numeric" required /></label>
              <label className={ui.campo}><span className={ui.rotulo}>Rua</span><input name="logradouro" defaultValue={e.logradouro} className={ui.input} required /></label>
              <label className={ui.campo}><span className={ui.rotulo}>Número</span><input name="numero" defaultValue={e.numero} className={ui.input} required /></label>
              <label className={ui.campo}><span className={ui.rotulo}>Complemento</span><input name="complemento" defaultValue={e.complemento} className={ui.input} /></label>
              <label className={ui.campo}><span className={ui.rotulo}>Bairro</span><input name="bairro" defaultValue={e.bairro} className={ui.input} required /></label>
              <label className={ui.campo}><span className={ui.rotulo}>Cidade</span><input name="cidade" defaultValue={e.cidade} className={ui.input} required /></label>
              <label className={ui.campo}><span className={ui.rotulo}>UF</span><input name="uf" defaultValue={e.uf} className={ui.input} maxLength={2} required /></label>
            </>)}
          </div>
          {e.tipo !== "retirada" && <p className={styles.nota}>Mudar o endereço não recalcula o frete. Se a cidade mudar, combine a diferença com o cliente.</p>}
          {aviso.erro && <p className={`${ui.aviso} ${ui.avisoErro}`}>{aviso.erro}</p>}
          <div className={styles.botoes}>
            <button type="submit" className={ui.botao} disabled={ocupado}>{ocupado ? "Salvando…" : "Salvar dados"}</button>
            <button type="button" className={ui.botaoSec} onClick={() => { setEditando(false); setAviso({}); }}>Cancelar</button>
          </div>
        </form>
      ) : (
        <section className={styles.secao}>
          <div className={styles.cabSecao}>
            <h3 className={styles.titulo}>Cliente e entrega</h3>
            <button type="button" className={ui.botaoSec} onClick={() => { setAviso({}); setEditando(true); }}>Editar</button>
          </div>
          <dl className={styles.dados}>
            <dt>Nome</dt><dd>{c.nome}</dd>
            <dt>CPF</dt><dd>{mascCpf(c.cpf)}</dd>
            <dt>E-mail</dt><dd>{c.email}</dd>
            <dt>WhatsApp</dt><dd>{mascZap(c.whatsapp)}</dd>
            <dt>Entrega</dt><dd>{e.servico}{e.prazoDias ? ` · até ${e.prazoDias} dias úteis` : ""}</dd>
            <dt>Endereço</dt><dd>{endereco}</dd>
            {p.rastreio && <><dt>Rastreio</dt><dd><a href={`https://rastreio.superfrete.com/#/tracking/${encodeURIComponent(p.rastreio)}`} target="_blank" rel="noopener noreferrer" className={styles.ligacao}>{p.rastreio}</a></dd></>}
          </dl>
        </section>
      )}

      <section className={styles.secao}>
        <h3 className={styles.titulo}>Pagamento</h3>
        <dl className={styles.dados}>
          <dt>Forma</dt><dd>{p.metodo === "pix" ? (p.pixAutomatico ? "Pix automático (Mercado Pago)" : "Pix na chave da loja") : `Cartão em ${p.parcelas}x (Mercado Pago)`}</dd>
          <dt>Situação</dt><dd>{p.rotulo}</dd>
          <dt>Pedido feito</dt><dd>{dataHora(p.criadoEm)}</dd>
          {p.informadoEm && <><dt>Cliente avisou</dt><dd>{dataHora(p.informadoEm)}</dd></>}
          {p.pagoEm && <><dt>Pago</dt><dd>{dataHora(p.pagoEm)}</dd></>}
          {p.enviadoEm && <><dt>Enviado</dt><dd>{dataHora(p.enviadoEm)}</dd></>}
          {p.mpId && <><dt>Código no Mercado Pago</dt><dd>{p.mpId}</dd></>}
        </dl>
        {p.comprovante === "pdf" && <a className={ui.botaoSec} href={`/api/admin/comprovante/${p.codigo}`} target="_blank" rel="noopener noreferrer">Abrir comprovante (PDF)</a>}
        {p.comprovante === "imagem" && (
          <a href={`/api/admin/comprovante/${p.codigo}`} target="_blank" rel="noopener noreferrer" className={styles.comprovante}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/admin/comprovante/${p.codigo}`} alt="Comprovante de pagamento" />
          </a>
        )}
      </section>

      <section className={styles.secao}>
        <h3 className={styles.titulo}>Itens</h3>
        <ul className={ui.itens} aria-label="Itens do pedido">
          {p.itens.map((i, k) => (
            <li key={k} className={ui.item}>
              {i.foto ? <Image src={i.foto} alt="" width={56} height={56} unoptimized className={ui.itemFoto} /> : <span className={ui.itemFoto} aria-hidden="true" />}
              <span className={ui.itemTexto}><b>{i.nome}</b><small>{i.rotulo} · {i.quantidade} × {brl(i.precoCentavos)}</small></span>
              <b className={ui.itemTotal}>{brl(i.quantidade * i.precoCentavos)}</b>
            </li>
          ))}
        </ul>
        <dl className={ui.totais}>
          <div><dt>Subtotal</dt><dd>{brl(p.subtotalCentavos)}</dd></div>
          {p.descontoCentavos > 0 && <div><dt>Cupom {p.cupom}</dt><dd>−{brl(p.descontoCentavos)}</dd></div>}
          <div><dt>Frete</dt><dd>{p.freteCentavos ? brl(p.freteCentavos) : "grátis"}</dd></div>
          <div className={ui.totalFinal}><dt>Total</dt><dd>{brl(p.totalCentavos)}</dd></div>
        </dl>
      </section>

      <section className={styles.secao}>
        <h3 className={styles.titulo}>E-mails</h3>
        {!p.emailConfigurado && <p className={styles.falta}>O envio de e-mail ainda não está configurado: nenhum e-mail chega ao cliente nem à loja. Avise o cliente pelo WhatsApp.</p>}
        {p.emails.length > 0
          ? <ul className={ui.eventos}>{p.emails.map((m, k) => <li key={k}><time>{dataHora(m.quando)}</time><span>{m.texto}</span></li>)}</ul>
          : p.emailConfigurado && <p className={styles.nota}>Nenhum e-mail registrado neste pedido.</p>}
      </section>

      <form className={styles.secao} onSubmit={(ev) => { ev.preventDefault(); agir("nota", undefined, { observacao: String(new FormData(ev.currentTarget).get("observacao") ?? "") }); }}>
        <label className={ui.campo}>
          <span className={styles.titulo}>Anotação interna</span>
          <textarea key={p.anotacao} name="observacao" defaultValue={p.anotacao} className={ui.input} placeholder="Só você vê." maxLength={1000} />
        </label>
        <div className={styles.botoes}><button type="submit" className={ui.botaoSec} disabled={ocupado}>Salvar anotação</button></div>
      </form>

      <details className={styles.secao}>
        <summary className={styles.resumo}>Histórico ({p.historico.length})</summary>
        <ul className={ui.eventos}>
          {p.historico.map((h, k) => <li key={k}><time>{dataHora(h.quando)}</time><span>{h.texto}</span><span className={styles.quem}>{h.quem}</span></li>)}
        </ul>
      </details>

      {(p.acoes.cancelar || p.acoes.reembolsar) && (
        <section className={styles.secao} aria-label="Encerrar pedido">
          <div className={styles.botoes}>
            {p.acoes.cancelar && <button type="button" className={ui.botaoPerigo} disabled={ocupado} onClick={() => agir("cancelar", `Cancelar o pedido #${p.numero}? As peças voltam para o estoque e não dá para desfazer.`)}>Cancelar pedido (devolve ao estoque)</button>}
            {p.acoes.reembolsar && <button type="button" className={ui.botaoPerigo} disabled={ocupado} onClick={() => agir("reembolsar", `Marcar o pedido #${p.numero} como reembolsado? Isto não devolve o dinheiro: faça o estorno no banco ou no Mercado Pago.`)}>Marcar como reembolsado</button>}
          </div>
        </section>
      )}
    </div>
  );
}
