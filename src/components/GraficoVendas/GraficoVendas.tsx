"use client";

import { useState } from "react";
import type { DiaVenda } from "@/lib/dashboard";
import { compacto, curvaSuave, diaMes, escalaBonita } from "@/lib/graficos";
import { brl } from "@/lib/util";
import styles from "./GraficoVendas.module.css";

type Medidas = { L: number; A: number; PE: number; PD: number; PT: number; PB: number; rotulos: number };
// Dois desenhos do mesmo gráfico: o largo (computador) e o estreito (celular), que cabe na tela sem rolar para o lado.
const LARGO: Medidas = { L: 800, A: 300, PE: 64, PD: 16, PT: 22, PB: 34, rotulos: 6 };
const ESTREITO: Medidas = { L: 360, A: 270, PE: 46, PD: 12, PT: 22, PB: 30, rotulos: 4 };

function Desenho({ serie, m, id, classe, melhor }: { serie: DiaVenda[]; m: Medidas; id: string; classe: string; melhor: number }) {
  const { L, A, PE, PD, PT, PB } = m;
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const n = serie.length;
  const maxReal = Math.max(0, ...serie.map((d) => d.receita));
  const { teto, passos } = escalaBonita(maxReal, 4);
  const largura = L - PE - PD, altura = A - PT - PB;
  const x = (i: number) => PE + (n <= 1 ? largura / 2 : (i * largura) / (n - 1));
  const y = (v: number) => PT + altura - (v / teto) * altura;
  const pontos = serie.map((d, i) => ({ x: x(i), y: y(d.receita) }));
  const linha = curvaSuave(pontos);
  const area = n > 1 ? `${linha} L${x(n - 1)},${PT + altura} L${x(0)},${PT + altura} Z` : "";
  const passoX = Math.max(1, Math.round(n / m.rotulos));

  // Sem ninguém apontando, a dica fica no melhor dia (e no celular, onde não há "passar o mouse", ela vira o toque).
  const ativo = escolhido ?? (melhor >= 0 ? melhor : null);
  const dia = ativo != null ? serie[ativo] : null;
  const px = ativo != null ? pontos[ativo] : null;

  function apontar(e: React.PointerEvent<SVGSVGElement>) {
    if (n === 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - r.left) * L) / r.width;
    const i = n <= 1 ? 0 : Math.round(((vx - PE) / largura) * (n - 1));
    setEscolhido(Math.min(n - 1, Math.max(0, i)));
  }

  const esq = px ? (px.x / L) * 100 : 0;
  const lado = esq < 22 ? styles.dicaEsq : esq > 78 ? styles.dicaDir : "";

  return (
    <div className={`${styles.desenho} ${classe}`}>
      <div className={styles.quadro}>
      <svg className={styles.svg} viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Gráfico do faturamento por dia"
        onPointerMove={apontar} onPointerDown={apontar} onPointerLeave={(e) => { if (e.pointerType === "mouse") setEscolhido(null); }}>
        <defs>
          <linearGradient id={`grad-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" className={styles.gradTopo} />
            <stop offset="100%" className={styles.gradBase} />
          </linearGradient>
        </defs>

        {passos.map((p) => (
          <g key={p}>
            <line className={styles.grade} x1={PE} x2={L - PD} y1={y(p)} y2={y(p)} />
            <text className={styles.eixoY} x={PE - 8} y={y(p) + 4} textAnchor="end">{compacto(p)}</text>
          </g>
        ))}

        {serie.map((d, i) => i % passoX === 0 && (
          <text key={d.dia} className={styles.eixoX} x={x(i)} y={A - 8} textAnchor="middle">{diaMes(d.dia)}</text>
        ))}

        {area && <path d={area} fill={`url(#grad-${id})`} />}
        <path d={linha} className={styles.linha} />

        {px && (
          <g>
            <line className={styles.guia} x1={px.x} x2={px.x} y1={PT} y2={PT + altura} />
            <circle className={styles.anel} cx={px.x} cy={px.y} r="9" />
            <circle className={styles.ponto} cx={px.x} cy={px.y} r="4.5" />
          </g>
        )}
      </svg>

      {dia && px && (
        <div className={`${styles.dica} ${lado}`} style={{ left: `${esq}%`, top: `${(px.y / A) * 100}%` }} aria-hidden="true">
          <small>{diaMes(dia.dia)} · {dia.pedidos} {dia.pedidos === 1 ? "pedido" : "pedidos"}</small>
          <b>{brl(dia.receita)}</b>
        </div>
      )}
      </div>
    </div>
  );
}

/**
 * Faturamento por dia: área com degradê suave sob a linha de ouro, grade fina e uma dica que acompanha o mouse ou o dedo.
 * Fica fixa no melhor dia enquanto ninguém aponta. O texto "Melhor dia" abaixo serve de resumo para leitor de tela.
 */
export default function GraficoVendas({ serie }: { serie: DiaVenda[] }) {
  const iMelhor = serie.reduce((a, d, i) => (d.receita > (a < 0 ? 0 : serie[a].receita) ? i : a), -1);
  const melhor = iMelhor >= 0 ? serie[iMelhor] : null;
  return (
    <div className={styles.caixa}>
      <Desenho serie={serie} m={LARGO} id="largo" classe={styles.largo} melhor={iMelhor} />
      <Desenho serie={serie} m={ESTREITO} id="estreito" classe={styles.estreito} melhor={iMelhor} />
      {melhor && (
        <p className={styles.melhor}>
          Melhor dia: <b>{diaMes(melhor.dia)}</b> · {brl(melhor.receita)} em {melhor.pedidos} {melhor.pedidos === 1 ? "pedido" : "pedidos"}
        </p>
      )}
    </div>
  );
}
