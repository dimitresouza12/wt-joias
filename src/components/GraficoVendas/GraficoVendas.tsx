import type { DiaVenda } from "@/lib/dashboard";
import { compacto, curvaSuave, diaMes, escalaBonita } from "@/lib/graficos";
import { brl } from "@/lib/util";
import styles from "./GraficoVendas.module.css";

type Medidas = { L: number; A: number; PE: number; PD: number; PT: number; PB: number; rotulos: number };
// Dois desenhos do mesmo gráfico: o largo (computador) e o estreito (celular), que cabe na tela sem rolar para o lado.
const LARGO: Medidas = { L: 800, A: 290, PE: 64, PD: 14, PT: 18, PB: 34, rotulos: 6 };
const ESTREITO: Medidas = { L: 360, A: 260, PE: 46, PD: 10, PT: 16, PB: 30, rotulos: 4 };

function Desenho({ serie, m, id, classe }: { serie: DiaVenda[]; m: Medidas; id: string; classe: string }) {
  const { L, A, PE, PD, PT, PB } = m;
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
  const ultimo = pontos[n - 1];
  const faixa = n <= 1 ? largura : largura / (n - 1);

  return (
    <svg className={`${styles.svg} ${classe}`} viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Gráfico do faturamento por dia">

      {passos.map((p) => (
        <g key={p}>
          <line className={styles.grade} x1={PE} x2={L - PD} y1={y(p)} y2={y(p)} />
          <text className={styles.eixoY} x={PE - 8} y={y(p) + 4} textAnchor="end">{compacto(p)}</text>
        </g>
      ))}

      {serie.map((d, i) => i % passoX === 0 && (
        <text key={d.dia} className={styles.eixoX} x={x(i)} y={A - 8} textAnchor="middle">{diaMes(d.dia)}</text>
      ))}

      {area && <path d={area} className={styles.area} />}
      <path d={linha} className={styles.linha} />

      {ultimo && (
        <g>
          <circle cx={ultimo.x} cy={ultimo.y} r="4.5" className={styles.ponto} />
        </g>
      )}

      {serie.map((d, i) => (
        <g key={`h${d.dia}`} className={styles.coluna}>
          <rect className={styles.hit} x={x(i) - faixa / 2} y={PT} width={faixa} height={altura} />
          <line className={styles.guia} x1={x(i)} x2={x(i)} y1={PT} y2={PT + altura} />
          <circle className={styles.marca} cx={x(i)} cy={y(d.receita)} r="4" />
          <title>{`${diaMes(d.dia)}: ${brl(d.receita)} · ${d.pedidos} ${d.pedidos === 1 ? "pedido" : "pedidos"}`}</title>
        </g>
      ))}
    </svg>
  );
}

/** Faturamento por dia: área com curva suave, grade e dica ao passar o mouse em cada dia. No celular, mostra também o melhor dia em texto (o toque não abre dica). */
export default function GraficoVendas({ serie }: { serie: DiaVenda[] }) {
  const melhor = serie.reduce<DiaVenda | null>((a, d) => (d.receita > (a?.receita ?? 0) ? d : a), null);
  return (
    <div className={styles.caixa}>
      <Desenho serie={serie} m={LARGO} id="largo" classe={styles.largo} />
      <Desenho serie={serie} m={ESTREITO} id="estreito" classe={styles.estreito} />
      {melhor && (
        <p className={styles.melhor}>
          Melhor dia: <b>{diaMes(melhor.dia)}</b> · {brl(melhor.receita)} em {melhor.pedidos} {melhor.pedidos === 1 ? "pedido" : "pedidos"}
        </p>
      )}
    </div>
  );
}
