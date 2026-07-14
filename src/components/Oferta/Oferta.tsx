"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./Oferta.module.css";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

type Passo = { number: string; title: string; text: string };

type Props = {
  eyebrow?: string;
  body?: string;
  ctaLabel?: string;
  ctaHref: string;
  passos?: Passo[];
};

const DEFAULT_PASSOS: Passo[] = [
  {
    number: "01",
    title: "Escolha a Corrente",
    text: "Selecione o modelo de corrente banhada a ouro 18k que mais combina com o seu estilo.",
  },
  {
    number: "02",
    title: "Escolha o Pingente",
    text: "Some o pingente ideal para compor o conjunto — crucifixos, medalhas ou peças cravejadas.",
  },
  {
    number: "03",
    title: "Ganhe 20% na Pulseira",
    text: "Feche o visual com a pulseira combinando e leve com 20% de desconto garantido.",
  },
];

export default function Oferta({
  eyebrow = "Oferta Por Tempo Limitado",
  body = "Monte o conjunto completo: na compra de uma corrente e um pingente, a pulseira combinando sai com 20% de desconto. Peças banhadas a ouro 18k, estoque limitado.",
  ctaLabel = "GARANTIR MINHA OFERTA NO WHATSAPP",
  ctaHref,
  passos = DEFAULT_PASSOS,
}: Props) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = root.current;
      if (!section) return;

      const badge  = section.querySelector<HTMLElement>(`.${styles.badge}`);
      const title  = section.querySelector<HTMLElement>(`.${styles.title}`);
      const body_  = section.querySelector<HTMLElement>(`.${styles.body}`);
      const steps  = section.querySelectorAll<HTMLElement>(`.${styles.step}`);
      const ctaWrap = section.querySelector<HTMLElement>(`.${styles.ctaWrap}`);

      gsap.set(badge,   { opacity: 0, y: 28 });
      gsap.set(title,   { opacity: 0, y: 40 });
      gsap.set(body_,   { opacity: 0, y: 32 });
      gsap.set(steps,   { opacity: 0, y: 36 });
      gsap.set(ctaWrap, { opacity: 0, y: 32 });

      const tl = gsap.timeline({
        scrollTrigger: { trigger: section, start: "top 78%", toggleActions: "play none none none" },
        defaults: { ease: "power3.out", force3D: true },
      });

      tl.to(badge,   { opacity: 1, y: 0, duration: 0.7 })
        .to(title,   { opacity: 1, y: 0, duration: 0.9 },  "-=0.45")
        .to(body_,   { opacity: 1, y: 0, duration: 0.75 }, "-=0.55")
        .to(steps,   { opacity: 1, y: 0, duration: 0.8, stagger: 0.12 }, "-=0.4")
        .to(ctaWrap, { opacity: 1, y: 0, duration: 0.7 },  "-=0.35");

      const glow = gsap.fromTo(
        badge,
        { boxShadow: "0 0 18px rgba(201,162,76,0.15)" },
        { boxShadow: "0 0 40px rgba(201,162,76,0.4)", duration: 2.4, ease: "sine.inOut", yoyo: true, repeat: -1 },
      );

      return () => { glow.kill(); };
    },
    { scope: root },
  );

  return (
    <section ref={root} className={styles.section} id="oferta">
      <div className={styles.inner}>
        <div className={styles.header}>
          <span className={styles.badge}>{eyebrow}</span>
          <h2 className={styles.title}>
            CORRENTE + PINGENTE = <span className={styles.accent}>PULSEIRA COM 20% OFF</span>
          </h2>
          <p className={styles.body}>{body}</p>
        </div>

        <div className={styles.grid}>
          {passos.map((p) => (
            <div key={p.number} className={styles.step}>
              <span className={styles.number}>{p.number}</span>
              <h3 className={styles.stepTitle}>{p.title}</h3>
              <p className={styles.stepText}>{p.text}</p>
            </div>
          ))}
        </div>

        <div className={styles.ctaWrap}>
          <a
            href={ctaHref}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.cta}
          >
            {ctaLabel}
            <span className={styles.ctaArrow} aria-hidden>→</span>
          </a>
        </div>
      </div>
    </section>
  );
}
