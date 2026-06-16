"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./MarcaNumeros.module.css";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

const STATS = [
  { value: 18,  suffix: "K",  label: "Banho de ouro\nem cada peça"         },
  { value: 500, suffix: "+",  label: "Clientes atendidos\nem todo o Brasil" },
  { value: 100, suffix: "%",  label: "Fotos reais\nsem filtro ou edição"   },
  { value: 24,  suffix: "h",  label: "Atendimento\ndireto no WhatsApp"      },
];

export default function MarcaNumeros() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = root.current;
      if (!section) return;

      const eyebrow   = section.querySelector<HTMLElement>(`.${styles.eyebrow}`);
      const topLine   = section.querySelector<HTMLElement>(`.${styles.topLine}`);
      const botLine   = section.querySelector<HTMLElement>(`.${styles.botLine}`);
      const statement = section.querySelector<HTMLElement>(`.${styles.statement}`);
      const statEls   = Array.from(section.querySelectorAll<HTMLElement>(`.${styles.stat}`));
      const numEls    = Array.from(section.querySelectorAll<HTMLElement>(`.${styles.num}`));
      const vlines    = Array.from(section.querySelectorAll<HTMLElement>(`.${styles.vline}`));

      gsap.set([eyebrow, topLine, statement, botLine], { opacity: 0, y: 28 });
      gsap.set(statEls, { opacity: 0, y: 44 });
      gsap.set(vlines,  { opacity: 0, scaleY: 0 });

      const tl = gsap.timeline({
        scrollTrigger: { trigger: section, start: "top 74%", toggleActions: "play none none none" },
        defaults: { ease: "power3.out", force3D: true },
      });

      tl.to(eyebrow, { opacity: 1, y: 0, duration: 0.7 })
        .to(topLine,  { opacity: 1, y: 0, duration: 0.65 }, "-=0.3")
        .to(statEls,  { opacity: 1, y: 0, duration: 0.8, stagger: 0.1 }, "-=0.3")
        .to(vlines,   { opacity: 1, scaleY: 1, duration: 0.55, stagger: 0.08, ease: "power2.out" }, "-=0.6")
        .to(botLine,  { opacity: 1, y: 0, duration: 0.65 }, "-=0.3")
        .to(statement, { opacity: 1, y: 0, duration: 0.85 }, "-=0.4");

      numEls.forEach((el) => {
        const target = parseInt(el.dataset.target ?? "0", 10);
        const obj    = { val: 0 };
        gsap.to(obj, {
          val:      target,
          duration: 1.9,
          ease:     "power2.out",
          delay:    0.55,
          scrollTrigger: { trigger: section, start: "top 74%", toggleActions: "play none none none" },
          onUpdate: () => { el.textContent = Math.round(obj.val).toString(); },
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className={styles.section} id="marca">
      <div className={styles.glow}   aria-hidden />
      <div className={styles.noise}  aria-hidden />

      <div className={styles.inner}>
        <span className={styles.eyebrow}>Números que provam o padrão WT Joias</span>

        <div className={styles.topLine} aria-hidden />

        <div className={styles.statsRow}>
          {STATS.map((s, i) => (
            <div key={`stat-${i}`} className={styles.statGroup}>
              <div className={styles.stat}>
                <div className={styles.numWrap}>
                  <span className={styles.num} data-target={s.value}>
                    {s.value}
                  </span>
                  <span className={styles.suffix}>{s.suffix}</span>
                </div>
                <p className={styles.label}>{s.label}</p>
              </div>
              {i < STATS.length - 1 && (
                <span className={styles.vline} aria-hidden />
              )}
            </div>
          ))}
        </div>

        <div className={styles.botLine} aria-hidden />

        <p className={styles.statement}>
          CADA PEÇA É BANHADA A OURO 18K GENUÍNO.{" "}
          <span className={styles.statementGold}>SUA CONFIANÇA, NOSSA ENTREGA.</span>
        </p>
      </div>
    </section>
  );
}
