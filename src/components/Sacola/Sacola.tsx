"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useCarrinho } from "@/context/CarrinhoContext";
import { brl } from "@/lib/util";
import styles from "./Sacola.module.css";

type Verificada = { variacaoId: string; disponivel: boolean; motivo?: string; precoCentavos: number; estoque: number };

/** Barra da sacola no pé da página e a gaveta com as peças, quantidades e o caminho para finalizar. */
export default function Sacola() {
  const pathname = usePathname();
  const { items: cotacao, sacola, sacolaPronta, sacolaQtd, sacolaTotalCentavos, alterarQtd, removerSacola, atualizarSacola, gavetaAberta, abrirGaveta, fecharGaveta } = useCarrinho();
  const barra = useRef<HTMLDivElement>(null);
  const gaveta = useRef<HTMLDivElement>(null);
  const fundo = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<Record<string, Verificada>>({});
  const [verificando, setVerificando] = useState(false);

  const escondida = pathname.startsWith("/admin") || pathname.startsWith("/checkout") || pathname.startsWith("/pedido");
  const visivel = sacolaPronta && sacolaQtd > 0 && !escondida;

  // Entrada e saída da barra.
  useGSAP(() => {
    const b = barra.current;
    if (!b) return;
    gsap.fromTo(b, { y: 32, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: "power3.out" });
  }, { dependencies: [visivel], scope: barra });

  // Confere preço e estoque atuais toda vez que a gaveta abre.
  const verificar = useCallback(async () => {
    if (!sacola.length) return;
    setVerificando(true);
    try {
      const r = await fetch("/api/carrinho", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ linhas: sacola.map((l) => ({ variacaoId: l.variacaoId, quantidade: l.quantidade })) }) });
      if (!r.ok) return;
      const j = (await r.json()) as { linhas: Verificada[] };
      setEstado(Object.fromEntries(j.linhas.map((l) => [l.variacaoId, l])));
      atualizarSacola(j.linhas.filter((l) => l.disponivel).map((l) => ({ variacaoId: l.variacaoId, precoCentavos: l.precoCentavos, max: l.estoque })));
    } finally {
      setVerificando(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sacola.length, atualizarSacola]);

  // A gaveta existe enquanto "gavetaAberta" for verdadeiro; fechar anima a saída e só então desmonta.
  const fechar = useCallback(() => {
    gsap.to(gaveta.current, { xPercent: 100, duration: 0.6, ease: "power3.out" });
    gsap.to(fundo.current, { opacity: 0, duration: 0.6, ease: "power3.out", onComplete: fecharGaveta });
  }, [fecharGaveta]);

  useEffect(() => {
    if (!gavetaAberta) return;
    const t = window.setTimeout(verificar, 0); // fora do efeito em si, para não encadear renderizações
    return () => window.clearTimeout(t);
  }, [gavetaAberta, verificar]);

  useEffect(() => {
    if (!gavetaAberta) return;
    gsap.fromTo(fundo.current, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "power3.out" });
    gsap.fromTo(gaveta.current, { xPercent: 100 }, { xPercent: 0, duration: 0.7, ease: "power3.out" });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [gavetaAberta, fechar]);

  const algumaIndisponivel = sacola.some((l) => estado[l.variacaoId] && !estado[l.variacaoId].disponivel);
  const empilhada = cotacao.length > 0;

  return (
    <>
      {visivel && (
        <div ref={barra} className={`${styles.barra} ${empilhada ? styles.empilhada : ""}`}>
          <button type="button" className={styles.resumo} onClick={abrirGaveta} aria-label="Abrir sacola">
            <span className={styles.contador}>{sacolaQtd}</span>
            <span className={styles.texto}>
              <span className={styles.titulo}>Sua sacola</span>
              <span className={styles.total}>{brl(sacolaTotalCentavos)}</span>
            </span>
          </button>
          <Link href="/checkout" className={styles.finalizar}>Finalizar compra</Link>
        </div>
      )}

      {gavetaAberta && (
        <div ref={fundo} className={styles.fundo} onClick={fechar} role="dialog" aria-modal="true" aria-label="Sua sacola">
          <aside ref={gaveta} className={styles.gaveta} onClick={(e) => e.stopPropagation()}>
            <header className={styles.topo}>
              <h2 className={styles.h2}>Sua sacola</h2>
              <button type="button" className={styles.fechar} onClick={fechar} aria-label="Fechar sacola">✕</button>
            </header>

            <ul className={styles.lista} data-lenis-prevent>
              {sacola.length === 0 && <li className={styles.vazia}>Sua sacola está vazia.</li>}
              {sacola.map((l) => {
                const e = estado[l.variacaoId];
                const indisponivel = e && !e.disponivel;
                return (
                  <li key={l.variacaoId} className={`${styles.linha} ${indisponivel ? styles.linhaOff : ""}`}>
                    <div className={styles.foto}><Image src={l.foto} alt="" fill sizes="72px" style={{ objectFit: "cover" }} /></div>
                    <div className={styles.dados}>
                      <span className={styles.nome}>{l.nome}</span>
                      <span className={styles.rotulo}>{l.rotulo}</span>
                      <span className={styles.preco}>{brl(l.precoCentavos)}</span>
                      {e?.motivo && <span className={styles.alerta}>{e.motivo}</span>}
                      {!indisponivel && (
                        <div className={styles.qtd} role="group" aria-label={`Quantidade de ${l.nome}`}>
                          <button type="button" onClick={() => alterarQtd(l.variacaoId, l.quantidade - 1)} disabled={l.quantidade <= 1} aria-label="Diminuir">−</button>
                          <output>{l.quantidade}</output>
                          <button type="button" onClick={() => alterarQtd(l.variacaoId, l.quantidade + 1)} disabled={l.quantidade >= Math.min(l.max, 10)} aria-label="Aumentar">+</button>
                        </div>
                      )}
                    </div>
                    <button type="button" className={styles.remover} onClick={() => removerSacola(l.variacaoId)} aria-label={`Remover ${l.nome}`}>Remover</button>
                  </li>
                );
              })}
            </ul>

            <footer className={styles.rodape}>
              {sacola.length > 0 && (
                <>
                  <p className={styles.subtotal}><span>Subtotal</span><b>{brl(sacolaTotalCentavos)}</b></p>
                  <p className={styles.nota}>O frete é calculado na próxima etapa.</p>
                </>
              )}
              {algumaIndisponivel && <p className={styles.alerta}>Remova as peças indisponíveis para continuar.</p>}
              {sacola.length > 0 && (algumaIndisponivel || verificando
                ? <button type="button" className={styles.ir} disabled>{verificando ? "Conferindo estoque…" : "Finalizar compra"}</button>
                : <Link href="/checkout" className={styles.ir} onClick={fecharGaveta}>Finalizar compra</Link>)}
              <button type="button" className={styles.continuar} onClick={fechar}>{sacola.length ? "Continuar comprando" : "Ver as peças"}</button>
            </footer>
          </aside>
        </div>
      )}
    </>
  );
}
