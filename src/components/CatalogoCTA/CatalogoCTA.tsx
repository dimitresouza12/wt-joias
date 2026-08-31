"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./CatalogoCTA.module.css";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

type Props = {
  eyebrow?: string;
  ctaLabel?: string;
  ctaHref: string;
};

export default function CatalogoCTA({
  eyebrow = "Gostou do que viu?",
  ctaLabel = "VER CATÁLOGO COMPLETO NO WHATSAPP",
  ctaHref,
}: Props) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = root.current;
      if (!section) return;

      const eyebrowEl = section.querySelector<HTMLElement>(`.${styles.eyebrow}`);
      const ctaEl      = section.querySelector<HTMLElement>(`.${styles.cta}`);

      gsap.set([eyebrowEl, ctaEl], { opacity: 0, y: 32 });

      gsap.to([eyebrowEl, ctaEl], {
        opacity: 1, y: 0, duration: 0.75, stagger: 0.1, ease: "power3.out", force3D: true,
        scrollTrigger: { trigger: section, start: "top 85%", toggleActions: "play none none none" },
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className={styles.section}>
      <span className={styles.eyebrow}>{eyebrow}</span>
      <a
        href={ctaHref}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.cta}
      >
        <span className={styles.ctaInner}>
          {ctaLabel}
          <span className={styles.ctaArrow} aria-hidden>→</span>
        </span>
      </a>
    </section>
  );
}
