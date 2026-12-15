"use client";

import { useRef, useCallback } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import IconeWhats from "@/components/IconeWhats/IconeWhats";
import styles from "./WhatsAppButton.module.css";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

type Props = {
  phone: string;
  message?: string;
};

export default function WhatsAppButton({
  phone,
  message = "Olá! Acessei o site da WT Joias e gostaria de cotar uma peça em ouro 18k.",
}: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const magnetRef  = useRef<HTMLAnchorElement>(null);
  const ringRef    = useRef<HTMLSpanElement>(null);

  const href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

  useGSAP(
    () => {
      const wrapper = wrapperRef.current;
      const ring    = ringRef.current;
      if (!wrapper || !ring) return;

      gsap.set(wrapper, { opacity: 0, y: 24 });
      const entrance = gsap.to(wrapper, {
        opacity: 1, y: 0, duration: 0.7, ease: "power3.out",
        scrollTrigger: {
          trigger: "#conceito",
          start: "top 85%",
          toggleActions: "play none none reverse",
        },
      });

      /* anel dourado pulsante — sine.inOut como pedido no briefing */
      const pulse = gsap.fromTo(
        ring,
        { opacity: 0, scale: 1 },
        {
          opacity: 0.65,
          scale: 1.1,
          duration: 2,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        },
      );

      return () => {
        entrance.scrollTrigger?.kill();
        entrance.kill();
        pulse.kill();
      };
    },
    { scope: wrapperRef },
  );

  /* Magnetic effect */
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      const btn = magnetRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width  / 2)) * 0.3;
      const dy = (e.clientY - (rect.top  + rect.height / 2)) * 0.3;
      gsap.to(btn, { x: dx, y: dy, duration: 0.3, ease: "power2.out" });
    },
    [],
  );

  const handleMouseLeave = useCallback(() => {
    gsap.to(magnetRef.current, { x: 0, y: 0, duration: 0.55, ease: "power3.out" });
  }, []);

  return (
    <div ref={wrapperRef} className={styles.wrapper}>
      {/* Anel dourado pulsante — fora do botão para não ser clipado */}
      <span ref={ringRef} className={styles.ring} aria-hidden />

      <a
        ref={magnetRef}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.button}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        aria-label="Falar com a WT Joias no WhatsApp"
      >
        <IconeWhats tamanho={26} />
      </a>
    </div>
  );
}
