"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useCarrinho } from "@/context/CarrinhoContext";
import Icone from "@/components/Icone/Icone";
import IconeWhats from "@/components/IconeWhats/IconeWhats";
import Preco from "@/components/Preco/Preco";
import SeletorVariacao from "@/components/SeletorVariacao/SeletorVariacao";
import type { CategoriaVitrine, PecaVitrine } from "@/lib/catalogo";
import styles from "./Galeria.module.css";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

export type Peca = PecaVitrine;
export type Categoria = CategoriaVitrine;

type Props = {
  sectionTitle?: string;
  sectionEyebrow?: string;
  sectionBody?: string;
  categorias: Categoria[];
  semJuros?: number;
};

/* ── Lightbox ──────────────────────────────────────────────────────── */
function Lightbox({
  images,
  alt,
  initialIndex,
  onClose,
}: {
  images: string[];
  alt: string;
  initialIndex: number;
  onClose: () => void;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const imgRef     = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(initialIndex);
  const multi = images.length > 1;

  const prev = useCallback(() => setIndex((i) => (i - 1 + images.length) % images.length), [images.length]);
  const next = useCallback(() => setIndex((i) => (i + 1) % images.length), [images.length]);

  /* Entrada GSAP */
  useEffect(() => {
    const overlay = overlayRef.current;
    const img     = imgRef.current;
    if (!overlay || !img) return;
    gsap.fromTo(overlay, { opacity: 0 },                { opacity: 1,  duration: 0.32, ease: "power3.out" });
    gsap.fromTo(img,     { scale: 0.88, opacity: 0 },   { scale: 1, opacity: 1, duration: 0.42, ease: "power3.out" });
  }, []);

  /* ESC fecha, setas navegam */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (multi && e.key === "ArrowRight") next();
      if (multi && e.key === "ArrowLeft") prev();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, multi, next, prev]);

  return (
    <div ref={overlayRef} className={`${styles.lightboxOverlay} tema-escuro`} onClick={onClose} role="dialog" aria-modal>
      <div
        ref={imgRef}
        className={styles.lightboxImgWrap}
        onClick={(e) => e.stopPropagation()}
      >
        <Image
          src={images[index]}
          alt={alt}
          fill
          sizes="(max-width: 768px) 100vw, 90vw"
          style={{ objectFit: "contain" }}
          priority
        />

        {multi && (
          <>
            <button className={`${styles.lightboxNav} ${styles.lightboxPrev}`} onClick={prev} aria-label="Foto anterior">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
            </button>
            <button className={`${styles.lightboxNav} ${styles.lightboxNext}`} onClick={next} aria-label="Próxima foto">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
            <div className={styles.lightboxDots}>
              {images.map((_, i) => (
                <span key={i} className={`${styles.lightboxDot} ${i === index ? styles.lightboxDotActive : ""}`} />
              ))}
            </div>
          </>
        )}
      </div>
      <button className={styles.lightboxClose} onClick={onClose} aria-label="Fechar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>
  );
}

/* ── Galeria principal ─────────────────────────────────────────────── */
export default function Galeria({
  sectionTitle = "CATÁLOGO ATUAL",
  sectionEyebrow = "Peças disponíveis",
  sectionBody = "Peças fotografadas no nosso showroom. Toque na peça para escolher o comprimento e comprar com Pix ou cartão.",
  categorias,
  semJuros = 1,
}: Props) {
  const root = useRef<HTMLElement>(null);
  const [activeGroup, setActiveGroup] = useState<string>("todos");
  const [lightbox, setLightbox] = useState<{ images: string[]; alt: string; index: number } | null>(null);
  const [selecionada, setSelecionada] = useState<Peca | null>(null);

  const openLightbox  = useCallback(
    (images: string[], alt: string, index: number) => setLightbox({ images, alt, index }),
    []
  );
  const closeLightbox = useCallback(() => setLightbox(null), []);

  const groups: { key: string; label: string }[] = [
    { key: "todos", label: "TODOS" },
    ...Array.from(
      new Map(
        categorias
          .filter((c) => c.group)
          .map((c) => [c.group!, c.group!])
      ).entries()
    ).map(([key]) => ({
      key,
      label: key.toUpperCase(),
    })),
  ];

  const visible = activeGroup === "todos"
    ? categorias
    : categorias.filter((c) => c.group === activeGroup);

  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [activeGroup]);

  useGSAP(
    () => {
      const section = root.current;
      if (!section) return;

      const header = section.querySelector<HTMLElement>(`.${styles.header}`);

      gsap.set(header, { opacity: 0, y: 36 });
      gsap.to(header, {
        opacity: 1, y: 0, duration: 0.85, ease: "power3.out", force3D: true,
        scrollTrigger: { trigger: section, start: "top 82%", toggleActions: "play none none none" },
      });
    },
    { scope: root },
  );

  return (
    <>
      {selecionada && <SeletorVariacao peca={selecionada} semJuros={semJuros} onClose={() => setSelecionada(null)} />}

      {lightbox && (
        <Lightbox
          images={lightbox.images}
          alt={lightbox.alt}
          initialIndex={lightbox.index}
          onClose={closeLightbox}
        />
      )}

      <section ref={root} className={styles.section} id="catalogo">
        <div className={styles.inner}>
          <div className={styles.header}>
            <span className={styles.eyebrow}>{sectionEyebrow}</span>
            <h2 className={styles.title}>{sectionTitle}</h2>
            <p className={styles.body}>{sectionBody}</p>
          </div>

          {groups.length > 1 && (
            <div className={styles.filterBar}>
              {groups.map((g) => (
                <button
                  key={g.key}
                  className={`${styles.filterBtn} ${activeGroup === g.key ? styles.filterActive : ""}`}
                  onClick={() => setActiveGroup(g.key)}
                >
                  {g.label}
                </button>
              ))}
            </div>
          )}

          {categorias.length === 0 && <p className={styles.semPecas}>Estamos atualizando o catálogo. Fale com a gente pelo WhatsApp para ver as peças disponíveis.</p>}

          {visible.map((cat) => (
            <CategoryBlock
              key={cat.id}
              cat={cat}
              initialCount={cat.initialCount ?? 8}
              onExpand={openLightbox}
              onComprar={setSelecionada}
              semJuros={semJuros}
            />
          ))}
        </div>
      </section>
    </>
  );
}

/* ── CategoryBlock ─────────────────────────────────────────────────── */
function CategoryBlock({
  cat,
  initialCount,
  onExpand,
  onComprar,
  semJuros,
}: {
  semJuros: number;
  cat: Categoria;
  initialCount: number;
  onExpand: (images: string[], alt: string, index: number) => void;
  onComprar: (p: Peca) => void;
}) {
  const blockRef = useRef<HTMLDivElement>(null);
  const extraRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);

  const initialPecas = cat.pecas.slice(0, initialCount);
  const extraPecas   = cat.pecas.slice(initialCount);
  const hasMore      = extraPecas.length > 0;

  /* Animação de entrada dos itens iniciais */
  useGSAP(
    () => {
      const block = blockRef.current;
      if (!block) return;

      const blockHeader = block.querySelector<HTMLElement>(`.${styles.blockHeader}`);
      const items = block.querySelectorAll<HTMLElement>(`.${styles.initialGrid} .${styles.item}`);

      gsap.set(blockHeader, { opacity: 0, y: 32 });
      gsap.set(items, { opacity: 0, y: 40 });

      gsap.to(blockHeader, {
        opacity: 1, y: 0, duration: 0.8, ease: "power3.out", force3D: true,
        onComplete: () => gsap.set(blockHeader, { clearProps: "will-change" }),
        scrollTrigger: { trigger: block, start: "top 78%", toggleActions: "play none none none" },
      });

      ScrollTrigger.batch(Array.from(items), {
        start: "top 88%",
        onEnter: (batch) =>
          gsap.to(batch, {
            opacity: 1, y: 0, duration: 0.75, stagger: 0.08,
            ease: "power3.out", force3D: true,
            onComplete: () => gsap.set(batch, { clearProps: "will-change" }),
          }),
        once: true,
      });
    },
    { scope: blockRef },
  );

  /* Animação dos itens extras ao expandir */
  useEffect(() => {
    if (!expanded || !extraRef.current) return;
    const items = extraRef.current.querySelectorAll<HTMLElement>(`.${styles.item}`);
    gsap.fromTo(
      items,
      { opacity: 0, y: 44 },
      {
        opacity: 1, y: 0, duration: 0.75, stagger: 0.07, ease: "power3.out", force3D: true,
        onComplete: () => ScrollTrigger.refresh(),
      }
    );
  }, [expanded]);

  return (
    <div ref={blockRef} id={cat.id} className={styles.block}>
      <div className={styles.blockHeader}>
        <span className={styles.blockEyebrow}>{cat.eyebrow}</span>
        <h3 className={styles.blockTitle}>{cat.title}</h3>
        <p className={styles.blockDesc}>{cat.description}</p>
      </div>

      <div className={`${styles.grid} ${styles.initialGrid}`}>
        {initialPecas.map((p, i) => (
          <PecaCard key={`${cat.id}-init-${i}`} p={p} group={cat.group} onExpand={onExpand} onComprar={onComprar} semJuros={semJuros} />
        ))}
      </div>

      {expanded && extraPecas.length > 0 && (
        <div ref={extraRef} className={`${styles.grid} ${styles.extraGrid}`}>
          {extraPecas.map((p, i) => (
            <PecaCard key={`${cat.id}-extra-${i}`} p={p} group={cat.group} onExpand={onExpand} onComprar={onComprar} semJuros={semJuros} />
          ))}
        </div>
      )}

      {hasMore && (
        <div className={styles.verMaisWrap}>
          <button
            className={styles.verMaisBtn}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded
              ? "Ver menos"
              : `Ver mais ${extraPecas.length} opções disponíveis`}
            <span className={`${styles.verMaisArrow} ${expanded ? styles.arrowUp : ""}`}>↓</span>
          </button>
        </div>
      )}
    </div>
  );
}

/* ── PecaCard ──────────────────────────────────────────────────────── */
function PecaCard({
  p,
  group,
  onExpand,
  onComprar,
  semJuros,
}: {
  semJuros: number;
  p: Peca;
  group?: string;
  onExpand: (images: string[], alt: string, index: number) => void;
  onComprar: (p: Peca) => void;
}) {
  const images = p.images && p.images.length > 0 ? p.images : [p.src];
  const multi  = images.length > 1;

  const { toggle, isSelected, addSacola, abrirGaveta } = useCarrinho();
  const selected = isSelected(p.ctaHref);
  const barata = p.aVenda ? p.variacoes.reduce((a, b) => (b.precoCentavos < a.precoCentavos ? b : a)) : null;
  // "a partir de" só quando os tamanhos têm preços diferentes
  const variaPreco = new Set(p.variacoes.map((v) => v.precoCentavos)).size > 1;

  // Uma opção só: vai direto para o carrinho. Várias: abre a peça para escolher.
  function porNoCarrinho() {
    if (p.variacoes.length > 1) return onComprar(p);
    const [v] = p.variacoes;
    addSacola({ variacaoId: v.id, produtoSlug: p.slug, nome: p.name, rotulo: v.rotulo, precoCentavos: v.precoCentavos, precoCheioCentavos: v.precoOriginalCentavos, quantidade: 1, foto: images[0], max: v.estoque });
    abrirGaveta();
  }

  const scrollerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const handleScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth === 0) return;
    setActive(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  const goTo = useCallback((i: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }, []);

  return (
    <div className={styles.item}>
      <div className={`${styles.itemImgWrap} ${selected ? styles.itemImgWrapSelected : ""}`}>
        <div
          ref={scrollerRef}
          className={styles.itemScroller}
          onScroll={multi ? handleScroll : undefined}
        >
          {images.map((src, i) => {
            const foto = (
              <Image
                src={src}
                alt={p.alt}
                fill
                sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
                className={styles.itemImg}
                style={{ objectFit: "cover" }}
                priority={i === 0}
              />
            );
            return p.aVenda ? (
              <button key={src} type="button" className={styles.itemSlide} onClick={() => onComprar(p)} aria-label={`Ver e comprar ${p.name}`}>
                {foto}
              </button>
            ) : (
              <a key={src} href={p.ctaHref} target="_blank" rel="noopener noreferrer" className={styles.itemSlide} aria-label={`Perguntar sobre ${p.name} no WhatsApp`}>
                {foto}
              </a>
            );
          })}
        </div>

        {p.esgotado && <span className={styles.selo}>Esgotado</span>}

        {/* Selecionar várias peças sem preço para mandar numa mensagem só */}
        {!p.aVenda && <button
          className={`${styles.selectBtn} ${selected ? styles.selectBtnActive : ""}`}
          onClick={() =>
            toggle({ id: p.ctaHref, name: p.name, detail: p.detail, group })
          }
          aria-label={selected ? `Remover ${p.name} da seleção` : `Selecionar ${p.name}`}
          aria-pressed={selected}
        >
          {selected ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
          )}
        </button>}

        {multi && (
          <>
            <button
              className={`${styles.carouselNav} ${styles.carouselPrev}`}
              onClick={(e) => { e.preventDefault(); goTo((active - 1 + images.length) % images.length); }}
              aria-label="Foto anterior"
              tabIndex={-1}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
            </button>
            <button
              className={`${styles.carouselNav} ${styles.carouselNext}`}
              onClick={(e) => { e.preventDefault(); goTo((active + 1) % images.length); }}
              aria-label="Próxima foto"
              tabIndex={-1}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>

            <div className={styles.dots}>
              {images.map((_, i) => (
                <button
                  key={i}
                  className={`${styles.dot} ${i === active ? styles.dotActive : ""}`}
                  onClick={(e) => { e.preventDefault(); goTo(i); }}
                  aria-label={`Ver foto ${i + 1} de ${p.name}`}
                />
              ))}
            </div>
          </>
        )}

        {/* Botão expandir — fora do link para não conflitar */}
        <button
          className={`${styles.expandBtn} ${p.aVenda ? styles.expandVenda : ""}`}
          onClick={() => onExpand(images, p.alt, active)}
          aria-label="Ver em tela cheia"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 3 21 3 21 9"/>
            <polyline points="9 21 3 21 3 15"/>
            <line x1="21" y1="3" x2="14" y2="10"/>
            <line x1="3" y1="21" x2="10" y2="14"/>
          </svg>
        </button>
      </div>

      <div className={styles.itemMeta}>
        <span className={styles.itemName}>{p.name}</span>
        {/* sempre renderizado: o subgrid alinha as linhas dos cards */}
        <span className={styles.itemDetail}>{p.detail}</span>
        <div className={styles.itemPreco}>
          {barata
            ? <Preco centavos={barata.precoCentavos} original={barata.precoOriginalCentavos} aPartirDe={variaPreco} semJuros={semJuros} />
            : <span className={styles.consulta}>Preço sob consulta</span>}
        </div>
        {p.aVenda ? (
          <button type="button" className={styles.comprar} onClick={porNoCarrinho} disabled={p.esgotado} aria-label={`Adicionar ao carrinho: ${p.name}`}>
            {p.esgotado ? "Esgotado" : <><Icone nome="pedidos" tamanho={17} /><span>Adicionar<span className={styles.longo}> ao carrinho</span></span></>}
          </button>
        ) : (
          <a className={styles.consultar} href={p.ctaHref} target="_blank" rel="noopener noreferrer" aria-label={`Consultar ${p.name} pelo WhatsApp`}>
            <IconeWhats tamanho={20} />
          </a>
        )}
      </div>
    </div>
  );
}
