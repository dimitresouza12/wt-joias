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

/** Logotipos desenhados em SVG (sem imagem de fora, para aparecerem na hora). São traços próprios, no estilo de cada marca. */
const LOGOS: Record<Exclude<Bandeira, "">, React.ReactNode> = {
  visa: (<>
    {texto("VISA", 41, 36, 31, { fontStyle: "italic", fontWeight: 900, letterSpacing: 0.5, fontFamily: "'Arial Black', Arial, Helvetica, sans-serif" })}
    <path d="M9 14c9-6 20-8 34-6" fill="none" stroke="#f7b600" strokeWidth="3.2" strokeLinecap="round" />
  </>),
  master: (<><circle cx="29" cy="21" r="17" fill="#eb001b" /><circle cx="53" cy="21" r="17" fill="#f79e1b" /><path d="M41 6.9a17 17 0 0 1 0 28.2a17 17 0 0 1 0-28.2z" fill="#ff5f00" />{texto("mastercard", 41, 49, 9.5, { fontWeight: 600, letterSpacing: 0.3 })}</>),
  elo: (<><g fill="none" strokeWidth="5.5" strokeLinecap="round"><path d="M7 19a15 15 0 0 1 13-10" stroke="#ffcb05" /><path d="M23 40a15 15 0 0 1-17-8" stroke="#ef4123" /><path d="M30 17a15 15 0 0 1 0 18" stroke="#00a4e0" /></g>{texto("elo", 58, 36, 31, { fontWeight: 900, letterSpacing: -1 })}</>),
  amex: (<><rect x="6" y="3" width="68" height="44" rx="5" fill="#016fd0" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />{texto("AMERICAN", 40, 22, 11.5, { letterSpacing: 0.4 })}{texto("EXPRESS", 40, 37, 11.5, { letterSpacing: 0.4 })}</>),
  hipercard: texto("Hipercard", 40, 31, 18, { fontStyle: "italic", fontWeight: 900 }),
  diners: (<><circle cx="40" cy="19" r="15" fill="none" stroke="#fff" strokeWidth="3" /><path d="M40 4v30" stroke="#fff" strokeWidth="2.5" />{texto("Diners Club", 40, 46, 9.5, { fontWeight: 700 })}</>),
};

/** Chip com os contatos de um chip de verdade. */
const Chip = () => (
  <svg className={styles.chip} viewBox="0 0 52 38" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="wt-chip" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f7e6a8" /><stop offset="0.35" stopColor="#c9a24c" /><stop offset="0.6" stopColor="#f3dc9a" /><stop offset="1" stopColor="#a67c2c" />
      </linearGradient>
    </defs>
    <rect x="0.5" y="0.5" width="51" height="37" rx="6.5" fill="url(#wt-chip)" stroke="rgba(70,48,8,0.55)" />
    <g fill="none" stroke="rgba(70,48,8,0.62)" strokeWidth="1">
      <path d="M0 12.5h16v13H0M52 12.5H36v13h16M16 0v12.5M36 0v12.5M16 25.5V38M36 25.5V38" />
      <rect x="16" y="12.5" width="20" height="13" rx="3" />
    </g>
  </svg>
);

/** Ícone de pagamento por aproximação. */
const Aproximacao = () => (
  <svg className={styles.aproxima} viewBox="0 0 24 28" aria-hidden="true" focusable="false">
    <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 9.5q3.6 4.5 0 9" /><path d="M9.5 6q6.2 8 0 16" /><path d="M15 2.5q8.6 11.5 0 23" /></g>
  </svg>
);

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
    gsap.to(cena.current, { "--lx": `${(x + 0.5) * 100}%`, "--ly": `${(y + 0.5) * 100}%`, "--brilho": 1, duration: 0.6, ease: "power3.out", overwrite: "auto" });
  }
  const soltar = () => {
    gsap.to(inclina.current, { rotationY: 0, rotationX: 0, duration: 0.8, ease: "power3.out", overwrite: "auto" });
    gsap.to(cena.current, { "--lx": "30%", "--ly": "0%", "--brilho": 0, duration: 0.8, ease: "power3.out", overwrite: "auto" });
  };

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
              <Aproximacao />
            </div>
            <Chip />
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
              <div className={styles.dados}>
                <span className={styles.validade}>
                  <small>VÁLIDO<br />ATÉ</small>
                  <span className={validadeOk && !validade ? styles.cheio : ""}>{validade || (validadeOk ? "••/••" : "MM/AA")}</span>
                </span>
                <span className={styles.titular}>{nome.trim() || "SEU NOME"}</span>
              </div>
              <Logo bandeira={bandeira} />
            </div>
          </div>
          <div className={`${styles.face} ${styles.verso}`}>
            {tinta}
            <span className={styles.tarja} />
            <div className={styles.assinatura}>
              <span><i>{nome.trim() ? nome.trim().split(" ")[0] : ""}</i></span>
              <b>{cvv ? "•".repeat(cvv) : "CVV"}</b>
            </div>
            <div className={styles.baseVerso}>
              <p className={styles.legal}>{banco ? `${banco}. ` : ""}Uso pessoal e intransferível. Em caso de perda ou roubo, avise o seu banco.</p>
              <span className={styles.holo} />
              <Logo bandeira={bandeira} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
