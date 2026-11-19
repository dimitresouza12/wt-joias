"use client";

import { useRef, useState, useCallback } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import styles from "./AnuncioBanner.module.css";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

const ITEMS = [
  "✦ CORRENTE + PINGENTE = PULSEIRA COM 20% OFF",
  "OFERTA POR TEMPO LIMITADO",
  "✦ BANHADO A OURO 18K GENUÍNO",
  "CORRENTES · PINGENTES · PULSEIRAS · BRACELETES",
  "✦ ENVIO SEGURO PARA TODO O BRASIL",
  "ACABAMENTO ESPELHADO PREMIUM",
  "✦ ATENDIMENTO DIRETO PELO WHATSAPP",
  "MODELOS EXCLUSIVOS EM ESTOQUE",
  "✦ FOTOS REAIS DAS PEÇAS — SEM FILTRO",
  "QUALIDADE QUE SE VÊ E SE SENTE",
];

type Props = { ctaHref: string };

export default function AnuncioBanner({ ctaHref }: Props) {
  const root     = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  const dismiss = useCallback(() => {
    const el = root.current;
    if (!el) return;
    gsap.to(el, {
      height: 0,
      opacity: 0,
      duration: 0.5,
      ease: "power3.in",
      onComplete: () => {
        // Zera a variável CSS para HUD e filterBar se ajustarem
        document.documentElement.style.setProperty("--banner-h", "0px");
        setGone(true);
      },
    });
  }, []);

  useGSAP(
    () => {
      const track = trackRef.current;
      if (!track) return;
      const ticker = gsap.to(track, {
        xPercent: -50,
        duration: 26,
        ease: "none",
        repeat: -1,
      });
      return () => { ticker.kill(); };
    },
    { scope: root },
  );

  if (gone) return null;

  return (
    <div ref={root} className={`${styles.banner} tema-escuro`}>
      <a
        href={ctaHref}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.link}
        aria-label="Ver catálogo WT Joias no WhatsApp"
      >
        <div ref={trackRef} className={styles.track}>
          {[...ITEMS, ...ITEMS].map((item, i) => (
            <span key={i} className={styles.item}>
              <span className={styles.dot} aria-hidden>·</span>
              <span className={item.startsWith("✦") ? styles.accent : styles.text}>
                {item}
              </span>
            </span>
          ))}
        </div>
      </a>
      <button className={styles.close} onClick={dismiss} aria-label="Fechar anúncio">
        ✕
      </button>
    </div>
  );
}
