"use client";

import { useEffect, useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import styles from "./CartaoVisual.module.css";

export type DadosCartaoVisual = {
  digitos: string;        // o que dá para mostrar (no Mercado Pago, só o começo do número)
  numeroCompleto: boolean;
  nome: string;
  validade: string;       // "MM/AA" (vazio enquanto não se sabe)
  validadeOk: boolean;
  cvv: number;            // quantos dígitos do código já foram preenchidos
  bandeira: string;       // id do Mercado Pago: visa, master, elo, amex, hipercard…
  virado: boolean;        // mostra o verso (foco no CVV)
};

const BANDEIRAS: Record<string, string> = { visa: "VISA", master: "mastercard", amex: "AMEX", elo: "elo", hipercard: "Hipercard" };
const semMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Cartão em 3D que vai sendo "impresso" enquanto a pessoa digita. Só enfeite: os campos de verdade ficam abaixo dele. */
export default function CartaoVisual({ digitos, numeroCompleto, nome, validade, validadeOk, cvv, bandeira, virado }: DadosCartaoVisual) {
  const cena = useRef<HTMLDivElement>(null);
  const inclina = useRef<HTMLDivElement>(null);
  const cartao = useRef<HTMLDivElement>(null);
  const anteriores = useRef(0);

  useGSAP(() => {
    if (semMovimento()) return;
    gsap.fromTo(inclina.current, { opacity: 0, y: 32, rotationY: -28, rotationX: 12 }, { opacity: 1, y: 0, rotationY: 0, rotationX: 0, duration: 0.9, ease: "power3.out" });
  }, { scope: cena });

  useEffect(() => {
    gsap.to(cartao.current, { rotationY: virado ? 180 : 0, duration: semMovimento() ? 0 : 0.8, ease: "power3.out" });
  }, [virado]);

  // Cada dígito novo "cai" no cartão.
  useEffect(() => {
    const novos = cena.current?.querySelectorAll<HTMLElement>("[data-digito]");
    if (novos && digitos.length > anteriores.current && !semMovimento()) {
      gsap.fromTo(Array.from(novos).slice(anteriores.current, digitos.length), { y: -24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out", stagger: 0.04 });
    }
    anteriores.current = digitos.length;
  }, [digitos]);

  function inclinar(e: React.PointerEvent) {
    if (semMovimento()) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(inclina.current, { rotationY: x * 18, rotationX: -y * 14, duration: 0.6, ease: "power3.out", overwrite: "auto" });
  }
  const soltar = () => gsap.to(inclina.current, { rotationY: 0, rotationX: 0, duration: 0.8, ease: "power3.out", overwrite: "auto" });

  const posicoes = Math.max(16, digitos.length);
  const grupos = Array.from({ length: Math.ceil(posicoes / 4) }, (_, g) => g);
  const marca = BANDEIRAS[bandeira] ?? "";

  return (
    <div ref={cena} className={`${styles.cena} tema-escuro`} onPointerMove={inclinar} onPointerLeave={soltar} aria-hidden="true">
      <div ref={inclina} className={styles.inclina}>
        <div ref={cartao} className={styles.cartao}>
          <div className={`${styles.face} ${styles.frente}`}>
            <div className={styles.topo}>
              <span className={styles.loja}>WT JOIAS</span>
              <span className={styles.bandeira}>{marca}</span>
            </div>
            <span className={styles.chip} />
            <div className={styles.numero}>
              {grupos.map((g) => (
                <span key={g} className={styles.grupo}>
                  {Array.from({ length: Math.min(4, posicoes - g * 4) }, (_, i) => {
                    const d = digitos[g * 4 + i];
                    return d
                      ? <span key={i} data-digito className={styles.digito}>{d}</span>
                      : <span key={i} className={`${styles.digito} ${numeroCompleto ? styles.cheio : styles.falta}`}>•</span>;
                  })}
                </span>
              ))}
            </div>
            <div className={styles.base}>
              <span className={styles.titular}><small>Titular</small>{nome.trim() || "SEU NOME"}</span>
              <span className={styles.validade}><small>Validade</small><span className={validadeOk && !validade ? styles.cheio : ""}>{validade || (validadeOk ? "••/••" : "MM/AA")}</span></span>
            </div>
          </div>
          <div className={`${styles.face} ${styles.verso}`}>
            <span className={styles.tarja} />
            <div className={styles.assinatura}>
              <span />
              <b>{cvv ? "•".repeat(cvv) : "CVV"}</b>
            </div>
            <div className={styles.baseVerso}>
              <span className={styles.loja}>WT JOIAS</span>
              <span className={styles.bandeira}>{marca}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
