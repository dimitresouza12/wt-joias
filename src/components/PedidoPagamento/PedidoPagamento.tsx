"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import CartaoForm from "@/components/CartaoForm/CartaoForm";
import ContagemPix from "@/components/ContagemPix/ContagemPix";
import { guardarCompra } from "@/lib/compras-cliente";
import type { PedidoPublico, Status } from "@/lib/pedidos";
import { brl } from "@/lib/util";
import styles from "./PedidoPagamento.module.css";

type Resposta = {
  pedido: PedidoPublico;
  /** A loja consegue mandar e-mail? Sem isso a página não promete aviso. */
  email: boolean;
  pix: { payload: string; qr: string; automatico: boolean } | null;
  pagamento: { pix: boolean; cartao: { modo: "mp" | "sandbox"; publicKey: string | null; parcelasMax: number; semJuros: number } | null } | null;
};

const TITULO: Record<Status, string> = {
  aguardando_pagamento: "Falta só o pagamento",
  pagamento_informado: "Estamos conferindo o seu pagamento",
  pago: "Pagamento confirmado!",
  em_separacao: "Estamos preparando o seu pedido",
  enviado: "Seu pedido foi enviado",
  entregue: "Pedido entregue",
  expirado: "Este pedido expirou",
  cancelado: "Pedido cancelado",
  reembolsado: "Pedido reembolsado",
};

const ETAPAS: { de: Status[]; rotulo: string }[] = [
  { de: ["aguardando_pagamento", "pagamento_informado"], rotulo: "Pedido recebido" },
  { de: ["pago", "em_separacao"], rotulo: "Pago" },
  { de: ["enviado"], rotulo: "Enviado" },
  { de: ["entregue"], rotulo: "Entregue" },
];

const PENDENTES: Status[] = ["aguardando_pagamento", "pagamento_informado"];
/** Tempo para a pessoa ler que o pagamento caiu antes de ir para "Minhas compras". */
const SEGUNDOS_ATE_AS_COMPRAS = 6;

const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" });

/** Acompanhamento do pedido: pagamento (Pix ou cartão), situação e rastreio. Atualiza sozinho enquanto espera o pagamento. */
export default function PedidoPagamento({ codigo, whatsapp }: { codigo: string; whatsapp: string }) {
  const raiz = useRef<HTMLDivElement>(null);
  const [r, setR] = useState<Resposta | null>(null);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState("");
  // Se o cartão não passou no checkout, o motivo vem junto para cá.
  const [avisoCartao] = useState(() => {
    try { return sessionStorage.getItem(`wt_cartao_${codigo}`) ?? ""; } catch { return ""; }
  });
  useEffect(() => { if (avisoCartao) sessionStorage.removeItem(`wt_cartao_${codigo}`); }, [avisoCartao, codigo]);

  // Recarrega quando "rodada" muda (a cada 6 s enquanto pendente, e depois de cada ação do cliente).
  const [rodada, setRodada] = useState(0);
  const carregar = useCallback(() => setRodada((n) => n + 1), []);
  const router = useRouter();
  // Só vale para quem viu o pagamento cair com a página aberta; abrir um pedido já pago não muda de tela.
  const situacaoAnterior = useRef<Status | null>(null);
  const [acabouDePagar, setAcabouDePagar] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch(`/api/pedidos/${codigo}`, { cache: "no-store" })
      .then(async (resp) => ({ ok: resp.ok, j: await resp.json() }))
      .then(({ ok, j }) => {
        if (!ativo) return;
        if (!ok) { setErro(j.erro ?? "Pedido não encontrado."); return; }
        setR(j); setErro("");
        guardarCompra(codigo);
        const agora = (j as Resposta).pedido.status;
        if (situacaoAnterior.current && PENDENTES.includes(situacaoAnterior.current) && agora === "pago") setAcabouDePagar(true);
        situacaoAnterior.current = agora;
      })
      .catch(() => { /* sem rede: tenta de novo na próxima rodada */ });
    return () => { ativo = false; };
  }, [codigo, rodada]);

  const pendente = r?.pedido.status === "aguardando_pagamento" || r?.pedido.status === "pagamento_informado";
  useEffect(() => {
    if (!pendente) return;
    const id = window.setInterval(carregar, 6000);
    // Voltando do app do banco a página confere na hora, sem esperar a próxima rodada.
    const voltou = () => { if (document.visibilityState === "visible") carregar(); };
    document.addEventListener("visibilitychange", voltou);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", voltou); };
  }, [pendente, carregar]);

  const numeroPago = acabouDePagar ? r?.pedido.numero : undefined;
  useEffect(() => {
    if (!numeroPago) return;
    const id = window.setTimeout(() => router.push(`/minhas-compras?pago=${numeroPago}`), SEGUNDOS_ATE_AS_COMPRAS * 1000);
    return () => window.clearTimeout(id);
  }, [numeroPago, router]);

  useGSAP(() => {
    gsap.fromTo(raiz.current?.querySelectorAll("[data-entra]") ?? [], { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.12, ease: "power3.out" });
  }, { scope: raiz, dependencies: [!!r] });

  async function copiar() {
    if (!r?.pix) return;
    try { await navigator.clipboard.writeText(r.pix.payload); } catch {
      const t = document.createElement("textarea"); t.value = r.pix.payload; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setCopiado(true); window.setTimeout(() => setCopiado(false), 2500);
  }

  async function jaPaguei() {
    setEnviando(true); setMsg("");
    try {
      const fd = new FormData();
      if (arquivo) fd.append("comprovante", arquivo);
      const resp = await fetch(`/api/pedidos/${codigo}/informar`, { method: "POST", body: fd });
      const j = await resp.json();
      if (!resp.ok) { setMsg(j.erro ?? "Não foi possível avisar."); return; }
      carregar();
    } catch { setMsg("Sem conexão. Tente de novo."); } finally { setEnviando(false); }
  }

  async function trocarMetodo(metodo: "pix" | "cartao") {
    await fetch(`/api/pedidos/${codigo}/metodo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ metodo }) });
    carregar();
  }

  if (erro) return <div className={styles.centro}><h1 className={styles.h1}>Pedido não encontrado</h1><p>{erro}</p><Link href="/" className={styles.botao}>Voltar à loja</Link></div>;
  if (!r) return <div className={styles.centro}>Carregando pedido…</div>;

  const p = r.pedido;
  const etapaAtual = ETAPAS.findIndex((e) => e.de.includes(p.status));
  const encerrado = p.status === "expirado" || p.status === "cancelado" || p.status === "reembolsado";
  const zap = `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Olá! Sobre o meu pedido #${p.numero} da WT Joias.`)}`;

  return (
    <div ref={raiz} className={styles.pagina}>
      <p className={styles.num} data-entra>Pedido #{p.numero}</p>
      <h1 className={styles.h1} data-entra>{TITULO[p.status]}{p.status === "aguardando_pagamento" ? "" : ""}</h1>
      {p.status === "pago" && <p className={styles.sub} data-entra>Obrigado, {p.nome}! {r.email ? "Você receberá um e-mail a cada novidade." : "Acompanhe o andamento em Minhas compras."}</p>}

      {!encerrado && (
        <ol className={styles.etapas} data-entra aria-label="Andamento do pedido">
          {ETAPAS.map((e, i) => <li key={e.rotulo} className={`${styles.etapa} ${i <= etapaAtual ? styles.etapaOn : ""}`}><span>{i < etapaAtual || p.status === "entregue" ? "✓" : i + 1}</span>{e.rotulo}</li>)}
        </ol>
      )}

      {acabouDePagar && (
        <section className={styles.bloco} role="status">
          <h2 className={styles.h2}>Tudo certo</h2>
          <p>Recebemos o seu pagamento de {brl(p.totalCentavos)}. Você vai para Minhas compras em instantes.</p>
          <Link href={`/minhas-compras?pago=${p.numero}`} className={styles.botao}>Ver minhas compras</Link>
        </section>
      )}

      {/* ── Pagamento pendente ── */}
      {pendente && p.metodo === "pix" && r.pix && (
        <section className={styles.bloco} data-entra>
          <h2 className={styles.h2}>Pague com Pix</h2>
          <p className={styles.valor}>{brl(p.totalCentavos)}</p>
          {p.expiraEm && p.status === "aguardando_pagamento" && <ContagemPix ate={p.expiraEm} onFim={carregar} />}
          <div className={styles.pix}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.pix.qr} alt="QR Code do Pix" width={220} height={220} className={styles.qr} />
            <ol className={styles.passos}>
              <li>Abra o app do seu banco e escolha <b>Pix</b>.</li>
              <li>Leia o QR Code ou use o <b>Pix copia e cola</b>.</li>
              <li>Confira o valor de <b>{brl(p.totalCentavos)}</b> e pague.</li>
              <li>{r.pix.automatico ? "Pronto. Esta página confirma sozinha em poucos segundos." : <>Volte aqui e toque em <b>“Já paguei”</b>.</>}</li>
            </ol>
          </div>
          <div className={styles.codigo}>
            <code>{r.pix.payload}</code>
            <button type="button" className={styles.copiar} onClick={copiar}>{copiado ? "Copiado ✓" : "Copiar código"}</button>
          </div>
          {p.expiraEm && p.status === "aguardando_pagamento" && <p className={styles.nota}>Reservamos as suas peças até {quando(p.expiraEm)}.</p>}

          {r.pix.automatico ? (
            <p className={styles.ok} role="status">Aguardando o pagamento…</p>
          ) : p.status === "aguardando_pagamento" ? (
            <div className={styles.ja}>
              <label className={styles.arq}>
                <span>Comprovante (opcional)</span>
                <input type="file" accept="image/*,application/pdf" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
              </label>
              {msg && <p className={styles.erro} role="alert">{msg}</p>}
              <button type="button" className={styles.botao} onClick={jaPaguei} disabled={enviando}>{enviando ? "Enviando…" : "Já paguei"}</button>
            </div>
          ) : (
            <p className={styles.ok} role="status">Recebemos o seu aviso{p.comprovante ? " e o comprovante" : ""}. {r.email ? "Assim que o Pix for conferido, você recebe um e-mail. " : ""}Esta página atualiza sozinha.</p>
          )}
          {r.pagamento?.cartao && p.status === "aguardando_pagamento" && <button type="button" className={styles.trocar} onClick={() => trocarMetodo("cartao")}>Prefiro pagar no cartão</button>}
        </section>
      )}

      {pendente && p.metodo === "pix" && !r.pix && (
        <section className={styles.bloco} data-entra>
          <h2 className={styles.h2}>Pague com Pix</h2>
          <p role="status">Estamos gerando o seu QR Code. Esta página atualiza sozinha; se demorar, fale com a gente no WhatsApp.</p>
        </section>
      )}

      {pendente && p.metodo === "cartao" && (
        <section className={styles.bloco} data-entra>
          <h2 className={styles.h2}>Pague com cartão</h2>
          {p.status === "pagamento_informado" ? (
            <p className={styles.ok} role="status">Estamos confirmando o seu pagamento. Não precisa pagar de novo{r.email ? ": você recebe um e-mail assim que for aprovado" : ""}. Esta página atualiza sozinha.</p>
          ) : r.pagamento?.cartao ? (
            <CartaoForm codigo={codigo} totalCentavos={p.totalCentavos} modo={r.pagamento.cartao.modo} publicKey={r.pagamento.cartao.publicKey}
              parcelasMax={r.pagamento.cartao.parcelasMax} semJuros={r.pagamento.cartao.semJuros} erroInicial={avisoCartao || (p.cartaoRecusado ? "O último cartão não foi aprovado. Tente outro ou pague no Pix." : "")}
              onAprovado={carregar} onTrocarParaPix={r.pagamento.pix ? () => trocarMetodo("pix") : undefined} />
          ) : (
            <>
              <p>O cartão não está disponível agora.</p>
              <button type="button" className={styles.botao} onClick={() => trocarMetodo("pix")}>Pagar no Pix</button>
            </>
          )}
        </section>
      )}

      {p.status === "enviado" && (
        <section className={styles.bloco} data-entra>
          <h2 className={styles.h2}>Acompanhe a entrega</h2>
          {p.rastreio ? (
            <>
              <p>Código de rastreio: <b>{p.rastreio}</b></p>
              <a className={styles.botao} href={`https://rastreio.superfrete.com/#/tracking/${encodeURIComponent(p.rastreio)}`} target="_blank" rel="noopener noreferrer">Rastrear o pedido</a>
            </>
          ) : <p>O pedido saiu para entrega. Qualquer dúvida, é só chamar no WhatsApp.</p>}
        </section>
      )}

      {(p.status === "expirado" || p.status === "cancelado") && (
        <section className={styles.bloco} data-entra>
          <p>{p.status === "expirado" ? "O prazo para pagar acabou e as peças voltaram para a vitrine." : "Este pedido foi cancelado."} Se ainda quiser, é só fazer um novo pedido.</p>
          <Link href="/#catalogo" className={styles.botao}>Voltar ao catálogo</Link>
        </section>
      )}

      {/* ── Resumo ── */}
      <section className={styles.bloco} data-entra>
        <h2 className={styles.h2}>Resumo do pedido</h2>
        <ul className={styles.itens}>
          {p.itens.map((i, k) => (
            <li key={k} className={styles.item}>
              <div className={styles.foto}>{i.foto && <Image src={i.foto} alt="" fill sizes="56px" style={{ objectFit: "cover" }} />}</div>
              <span><b>{i.nome}</b><small>{i.rotulo} · {i.quantidade} un.</small></span>
              <span>{brl(i.precoCentavos * i.quantidade)}</span>
            </li>
          ))}
        </ul>
        <dl className={styles.totais}>
          <div><dt>Subtotal</dt><dd>{brl(p.subtotalCentavos)}</dd></div>
          {p.descontoCentavos > 0 && <div><dt>Cupom {p.cupom}</dt><dd>−{brl(p.descontoCentavos)}</dd></div>}
          <div><dt>{p.entregaTipo === "retirada" ? "Retirada" : "Frete"}{p.freteServico && p.entregaTipo !== "retirada" ? ` (${p.freteServico})` : ""}</dt><dd>{p.freteCentavos ? brl(p.freteCentavos) : "Grátis"}</dd></div>
          <div className={styles.totalLinha}><dt>Total</dt><dd>{brl(p.totalCentavos)}</dd></div>
        </dl>
        {p.entregaTipo !== "retirada" && p.cidade && <p className={styles.nota}>Entrega em {p.cidade}/{p.uf}.</p>}
      </section>

      <p className={styles.ajuda} data-entra>Dúvidas? <a href={zap} target="_blank" rel="noopener noreferrer" className={styles.link}>Fale com a gente no WhatsApp</a> · <Link href="/minhas-compras" className={styles.link}>Minhas compras</Link></p>
    </div>
  );
}
