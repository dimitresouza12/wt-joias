"use client";

import { useEffect, useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { gruposDoCartao, type Bandeira } from "@/lib/cartao";
import styles from "./CartaoVisual.module.css";

export type DadosCartaoVisual = {
  digitos: string;        // o que dá para mostrar (no Mercado Pago, só o começo do número)
  numeroCompleto: boolean;
  nome: string;
  validade: string;       // "MM/AA" (vazio enquanto não se sabe)
  validadeOk: boolean;
  cvv: number;            // quantos dígitos do código já foram preenchidos
  bandeira: Bandeira;     // define o logotipo, a cor e o agrupamento do número
  virado: boolean;        // mostra o verso (foco no CVV)
  banco: string;          // banco do cliente, quando o Mercado Pago informa
};

const texto = (t: string, x: number, y: number, tam: number, extra?: React.SVGProps<SVGTextElement>) => (
  <text x={x} y={y} fontSize={tam} fontWeight="800" fill="#fff" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" {...extra}>{t}</text>
);

/** Logotipos desenhados em SVG (sem imagem de fora, para aparecerem na hora). */
const LOGOS: Record<Exclude<Bandeira, "">, React.ReactNode> = {
  visa: texto("VISA", 40, 34, 30, { fontStyle: "italic", letterSpacing: 1 }),
  master: (<><circle cx="30" cy="22" r="18" fill="#eb001b" /><circle cx="52" cy="22" r="18" fill="#f79e1b" /><path d="M41 7.7a18 18 0 0 1 0 28.6a18 18 0 0 1 0-28.6z" fill="#ff5f00" />{texto("mastercard", 41, 49, 10)}</>),
  elo: (<><g fill="none" strokeWidth="5" strokeLinecap="round"><path d="M8 18a14 14 0 0 1 12-9" stroke="#ffcb05" /><path d="M24 39a14 14 0 0 1-16-7" stroke="#ef4123" /><path d="M29 16a14 14 0 0 1 0 17" stroke="#00a4e0" /></g>{texto("elo", 56, 35, 30)}</>),
  amex: (<><rect x="6" y="3" width="68" height="44" rx="5" fill="#016fd0" />{texto("AMERICAN", 40, 22, 11.5)}{texto("EXPRESS", 40, 37, 11.5)}</>),
  hipercard: texto("Hipercard", 40, 31, 18, { fontStyle: "italic" }),
  diners: (<>{texto("Diners Club", 40, 25, 13)}{texto("INTERNATIONAL", 40, 37, 8)}</>),
};

const Logo = ({ bandeira }: { bandeira: Bandeira }) => (
  <span className={styles.bandeira} data-logo data-marca={bandeira || undefined}>
    {bandeira && <svg viewBox="0 0 82 52" focusable="false">{LOGOS[bandeira]}</svg>}
  </span>
);
const semMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Cartão em 3D que vai sendo "impresso" enquanto a pessoa digita. Só enfeite: os campos de verdade ficam abaixo dele. */
export default function CartaoVisual({ digitos, numeroCompleto, nome, validade, validadeOk, cvv, bandeira, virado, banco }: DadosCartaoVisual) {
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

  // Reconheceu a bandeira: a cor dela se espalha pelo cartão e o logotipo entra.
  useGSAP(() => {
    if (!bandeira || semMovimento()) return;
    gsap.fromTo("[data-tinta]", { clipPath: "circle(0% at 100% 0%)" }, { clipPath: "circle(150% at 100% 0%)", duration: 0.9, ease: "power3.out" });
    gsap.fromTo("[data-logo]", { y: -24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out" });
  }, { scope: cena, dependencies: [bandeira] });

  function inclinar(e: React.PointerEvent) {
    if (semMovimento()) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(inclina.current, { rotationY: x * 18, rotationX: -y * 14, duration: 0.6, ease: "power3.out", overwrite: "auto" });
  }
  const soltar = () => gsap.to(inclina.current, { rotationY: 0, rotationX: 0, duration: 0.8, ease: "power3.out", overwrite: "auto" });

  const tamanhos = gruposDoCartao(bandeira);
  const padrao = tamanhos.reduce((s, n) => s + n, 0);
  if (digitos.length > padrao) tamanhos.push(digitos.length - padrao);
  const grupos = tamanhos.map((n, g) => ({ n, inicio: tamanhos.slice(0, g).reduce((s, x) => s + x, 0) }));
  const tinta = bandeira ? <span key={bandeira} data-tinta={bandeira} className={styles.tinta} /> : null;

  return (
    <div ref={cena} className={`${styles.cena} tema-escuro`} onPointerMove={inclinar} onPointerLeave={soltar} aria-hidden="true">
      <div ref={inclina} className={styles.inclina}>
        <div ref={cartao} className={styles.cartao}>
          <div className={`${styles.face} ${styles.frente}`}>
            {tinta}
            <div className={styles.topo}>
              <span className={styles.banco}>{banco}</span>
              <Logo bandeira={bandeira} />
            </div>
            <span className={styles.chip} />
            <div className={styles.numero}>
              {grupos.map(({ n, inicio }) => (
                <span key={inicio} className={styles.grupo}>
                  {Array.from({ length: n }, (_, i) => {
                    const d = digitos[inicio + i];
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
            {tinta}
            <span className={styles.tarja} />
            <div className={styles.assinatura}>
              <span />
              <b>{cvv ? "•".repeat(cvv) : "CVV"}</b>
            </div>
            <div className={styles.baseVerso}>
              <span className={styles.banco}>{banco}</span>
              <Logo bandeira={bandeira} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
