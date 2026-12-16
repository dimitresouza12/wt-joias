"use client";

import { useRef } from "react";
import Icone from "@/components/Icone/Icone";
import styles from "./EspecificacoesEditor.module.css";

export type Especificacao = { rotulo: string; valor: string };

/** Sugestões que o lojista toca para adicionar; o exemplo mostra como o valor costuma ser escrito. */
const SUGESTOES: { rotulo: string; exemplo: string }[] = [
  { rotulo: "Largura", exemplo: "4 mm" },
  { rotulo: "Comprimento", exemplo: "60 cm" },
  { rotulo: "Espessura", exemplo: "1,5 mm" },
  { rotulo: "Peso", exemplo: "12 g" },
  { rotulo: "Fecho", exemplo: "Gaveta" },
  { rotulo: "Banho", exemplo: "Ouro 18k" },
  { rotulo: "Garantia", exemplo: "6 meses" },
];
const MAX = 20;
const exemploDe = (rotulo: string) => SUGESTOES.find((s) => s.rotulo.toLowerCase() === rotulo.trim().toLowerCase())?.exemplo ?? "Ex.: 4 mm";

/**
 * Ficha técnica da peça. Cada linha tem nome e valor com rótulo sempre visível (o texto cinza dentro do campo é só exemplo),
 * as sugestões entram com um toque e a linha que ficou pela metade avisa que não vai para a loja.
 */
export default function EspecificacoesEditor({ valor, onChange }: { valor: Especificacao[]; onChange: (v: Especificacao[]) => void }) {
  const lista = useRef<HTMLDivElement>(null);
  const usadas = new Set(valor.map((e) => e.rotulo.trim().toLowerCase()));
  const completas = valor.filter((e) => e.rotulo.trim() && e.valor.trim()).length;
  const pela = (e: Especificacao) => (!!e.rotulo.trim() !== !!e.valor.trim()) || (!e.rotulo.trim() && !e.valor.trim());
  const incompletas = valor.filter(pela).length;

  const focar = (i: number, campo: "rotulo" | "valor") =>
    setTimeout(() => lista.current?.querySelector<HTMLInputElement>(`input[name="espec-${campo}-${i}"]`)?.focus(), 0);
  const adicionar = (rotulo = "") => {
    if (valor.length >= MAX) return;
    onChange([...valor, { rotulo, valor: "" }]);
    focar(valor.length, rotulo ? "valor" : "rotulo");
  };
  const mudar = (i: number, parcial: Partial<Especificacao>) => onChange(valor.map((e, j) => (j === i ? { ...e, ...parcial } : e)));

  return (
    <section className={styles.bloco} aria-labelledby="espec-titulo">
      <header className={styles.cab}>
        <h2 id="espec-titulo" className={styles.titulo}>Especificações</h2>
        <span className={styles.contagem}>{completas} na ficha</span>
      </header>
      <p className={styles.dica}>A ficha técnica que o cliente vê ao abrir a peça na loja. Só entram as linhas com nome e valor preenchidos.</p>

      {valor.length === 0 && <p className={styles.vazio}>Nenhuma especificação ainda. Toque numa sugestão abaixo ou crie a sua.</p>}

      <div ref={lista} className={styles.lista}>
        {valor.map((e, i) => (
          <div key={i} className={`${styles.linha} ${pela(e) ? styles.pela : ""}`}>
            <label className={styles.campo}><span className={styles.rot}>Nome</span>
              <input className={styles.input} name={`espec-rotulo-${i}`} value={e.rotulo} onChange={(ev) => mudar(i, { rotulo: ev.target.value })} placeholder="Ex.: Largura" maxLength={60} list="espec-sugestoes" autoComplete="off" />
            </label>
            <label className={styles.campo}><span className={styles.rot}>Valor</span>
              <input className={styles.input} name={`espec-valor-${i}`} value={e.valor} onChange={(ev) => mudar(i, { valor: ev.target.value })} placeholder={exemploDe(e.rotulo)} maxLength={200} autoComplete="off" />
            </label>
            <button type="button" className={styles.remover} onClick={() => onChange(valor.filter((_, j) => j !== i))} aria-label={`Remover ${e.rotulo.trim() || "especificação"}`} title="Remover"><Icone nome="lixeira" tamanho={20} /></button>
          </div>
        ))}
      </div>
      <datalist id="espec-sugestoes">{SUGESTOES.map((s) => <option key={s.rotulo} value={s.rotulo} />)}</datalist>

      {incompletas > 0 && (
        <p className={styles.aviso} role="status">
          {incompletas === 1 ? "1 linha está incompleta e não vai aparecer na loja." : `${incompletas} linhas estão incompletas e não vão aparecer na loja.`} Preencha o nome e o valor, ou remova.
        </p>
      )}

      <div className={styles.acoes}>
        {SUGESTOES.filter((s) => !usadas.has(s.rotulo.toLowerCase())).slice(0, 6).map((s) => (
          <button key={s.rotulo} type="button" className={styles.chip} onClick={() => adicionar(s.rotulo)} disabled={valor.length >= MAX}>
            <Icone nome="mais" tamanho={14} /> {s.rotulo}
          </button>
        ))}
        <button type="button" className={styles.outra} onClick={() => adicionar()} disabled={valor.length >= MAX}>Outra especificação</button>
      </div>
    </section>
  );
}
