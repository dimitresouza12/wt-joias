"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import Preco from "@/components/Preco/Preco";
import { useCarrinho } from "@/context/CarrinhoContext";
import type { PecaVitrine } from "@/lib/catalogo";
import { brl } from "@/lib/util";
import styles from "./SeletorVariacao.module.css";

type Props = { peca: PecaVitrine; semJuros?: number; onClose: () => void };

/** Janela da peça: fotos, preço, ficha técnica, escolha de opção e quantidade, "Adicionar ao carrinho". */
export default function SeletorVariacao({ peca, semJuros = 1, onClose }: Props) {
  const { addSacola, abrirGaveta } = useCarrinho();
  const overlay = useRef<HTMLDivElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const primeiraDisponivel = peca.variacoes.find((v) => v.estoque > 0) ?? peca.variacoes[0];
  const [varId, setVarId] = useState(primeiraDisponivel?.id ?? "");
  const [qtd, setQtd] = useState(1);
  const [foto, setFoto] = useState(0);
  const [adicionado, setAdicionado] = useState(false);

  const v = peca.variacoes.find((x) => x.id === varId) ?? primeiraDisponivel;
  const max = Math.max(0, Math.min(v?.estoque ?? 0, 10));

  useGSAP(() => {
    gsap.fromTo(overlay.current, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "power3.out" });
    gsap.fromTo(painel.current, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" });
  }, { scope: overlay });

  const fechar = useCallback(() => {
    gsap.to(painel.current, { opacity: 0, y: 28, duration: 0.6, ease: "power3.out" });
    gsap.to(overlay.current, { opacity: 0, duration: 0.6, ease: "power3.out", onComplete: onClose });
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    document.addEventListener("keydown", onKey);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = antes; };
  }, [fechar]);

  function adicionar() {
    if (!v || max < 1) return;
    addSacola({
      variacaoId: v.id, produtoSlug: peca.slug, nome: peca.name, rotulo: v.rotulo, precoCentavos: v.precoCentavos, precoCheioCentavos: v.precoOriginalCentavos,
      quantidade: qtd, foto: peca.images[0], max: v.estoque,
    });
    setAdicionado(true);
    window.setTimeout(() => { fechar(); abrirGaveta(); }, 500);
  }

  const esgotado = !v || v.estoque <= 0;
  const poucas = !esgotado && v.estoque <= 3;

  return (
    <div ref={overlay} className={styles.overlay} onClick={fechar} role="dialog" aria-modal="true" aria-label={peca.name}>
      <div ref={painel} className={styles.painel} onClick={(e) => e.stopPropagation()} data-lenis-prevent>
        <button className={styles.fechar} onClick={fechar} aria-label="Fechar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
        </button>

        <div className={styles.galeria}>
          <div className={styles.foto}>
            <Image src={peca.images[foto] ?? peca.images[0]} alt={peca.alt} fill sizes="(max-width: 800px) 92vw, 440px" className={styles.img} style={{ objectFit: "cover" }} priority />
          </div>
          {peca.images.length > 1 && (
            <div className={styles.miniaturas}>
              {peca.images.map((src, i) => (
                <button key={src} className={`${styles.mini} ${i === foto ? styles.miniAtiva : ""}`} onClick={() => setFoto(i)} aria-label={`Ver foto ${i + 1}`}>
                  <Image src={src} alt="" fill sizes="64px" style={{ objectFit: "cover" }} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.info}>
          <h2 className={styles.nome}>{peca.name}</h2>
          {peca.detail && <p className={styles.detalhe}>{peca.detail}</p>}

          {v && <Preco centavos={v.precoCentavos} original={v.precoOriginalCentavos} semJuros={semJuros} grande />}

          {peca.descricao && <p className={styles.descricao}>{peca.descricao}</p>}

          {peca.variacoes.length > 1 && (
            <fieldset className={styles.grupo}>
              <legend className={styles.rotulo}>Opção</legend>
              <div className={styles.opcoes} role="radiogroup">
                {peca.variacoes.map((x) => (
                  <button key={x.id} type="button" role="radio" aria-checked={x.id === varId} disabled={x.estoque <= 0}
                    className={`${styles.opcao} ${x.id === varId ? styles.opcaoAtiva : ""}`} onClick={() => { setVarId(x.id); setQtd(1); }}>
                    {x.rotulo}{x.estoque <= 0 ? " · esgotado" : ""}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {peca.especificacoes.length > 0 && (
            <dl className={styles.specs}>
              {peca.especificacoes.map((e) => (<div key={e.rotulo} className={styles.spec}><dt>{e.rotulo}</dt><dd>{e.valor}</dd></div>))}
            </dl>
          )}

          <div className={styles.compra}>
            {!esgotado && (
              <div className={styles.qtd} role="group" aria-label="Quantidade">
                <button type="button" onClick={() => setQtd((q) => Math.max(1, q - 1))} disabled={qtd <= 1} aria-label="Diminuir">−</button>
                <output aria-live="polite">{qtd}</output>
                <button type="button" onClick={() => setQtd((q) => Math.min(max, q + 1))} disabled={qtd >= max} aria-label="Aumentar">+</button>
              </div>
            )}
            <button type="button" className={styles.adicionar} onClick={adicionar} disabled={esgotado || adicionado}>
              {esgotado ? "Esgotado" : adicionado ? "Adicionado ✓" : `Adicionar ao carrinho · ${v ? brl(v.precoCentavos * qtd) : ""}`}
            </button>
          </div>
          {poucas && <p className={styles.aviso}>{v!.estoque === 1 ? "Última unidade." : `Últimas ${v!.estoque} unidades.`}</p>}

          <a href={peca.ctaHref} target="_blank" rel="noopener noreferrer" className={styles.whats}>Prefiro tirar dúvidas no WhatsApp →</a>
        </div>
      </div>
    </div>
  );
}
