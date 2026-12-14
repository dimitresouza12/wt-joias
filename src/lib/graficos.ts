/** Auxiliares dos gráficos do painel (SVG feito à mão: sem biblioteca, renderizado no servidor). */

export type Ponto = { x: number; y: number };

/** Curva suave que passa pelos pontos sem "estourar" além deles (interpolação monotônica de Fritsch-Carlson). */
export function curvaSuave(p: Ponto[]): string {
  if (p.length === 0) return "";
  if (p.length === 1) return `M${p[0].x},${p[0].y}`;
  const n = p.length;
  const dx = Array.from({ length: n - 1 }, (_, i) => p[i + 1].x - p[i].x);
  const m = Array.from({ length: n - 1 }, (_, i) => (p[i + 1].y - p[i].y) / dx[i]);
  const t = new Array<number>(n);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], h = Math.hypot(a, b);
    if (h > 3) { t[i] = (3 * a * m[i]) / h; t[i + 1] = (3 * b * m[i]) / h; }
  }
  let d = `M${p[0].x},${p[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const c = dx[i] / 3;
    d += ` C${p[i].x + c},${p[i].y + t[i] * c} ${p[i + 1].x - c},${p[i + 1].y - t[i + 1] * c} ${p[i + 1].x},${p[i + 1].y}`;
  }
  return d;
}

/** Teto "redondo" para o eixo (1, 2, 2,5, 5 × 10^k) e as linhas de grade. */
export function escalaBonita(max: number, linhas = 4): { teto: number; passos: number[] } {
  if (max <= 0) return { teto: linhas * 100, passos: Array.from({ length: linhas + 1 }, (_, i) => i * 100) };
  const bruto = max / linhas;
  const mag = Math.pow(10, Math.floor(Math.log10(bruto)));
  const f = bruto / mag;
  const passo = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  return { teto: passo * linhas, passos: Array.from({ length: linhas + 1 }, (_, i) => i * passo) };
}

/** Valor curto para eixos: R$ 850, R$ 1,2 mil, R$ 15 mil. Entrada em centavos. */
export function compacto(centavos: number): string {
  const r = centavos / 100;
  if (r >= 1000) return `R$ ${(r / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `R$ ${r.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
}

export const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
