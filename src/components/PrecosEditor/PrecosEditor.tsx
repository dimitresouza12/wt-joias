"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { salvarPrecosAction } from "@/app/admin/acoes";
import Icone from "@/components/Icone/Icone";
import PreviewPeca from "@/components/PreviewPeca/PreviewPeca";
import { parseReais, parsePromo, temValor } from "@/lib/util";
import CampoPromo from "@/components/CampoPromo/CampoPromo";
import styles from "./PrecosEditor.module.css";

export type ProdutoEditor = {
  id: string;
  nome: string;
  categoria: string;
  detalhe: string;
  descricao: string;
  ativo: boolean;
  foto: string | null;
  especificacoes: { rotulo: string; valor: string }[];
  variacoes: { id: string; rotulo: string; preco: string; promo: string; estoque: number; ativo: boolean }[];
};

type Valor = { preco: string; promo: string; estoque: number };

/** Editor de preço, promoção e estoque, com a prévia de como cada peça fica na loja enquanto você digita. */
export default function PrecosEditor({ produtos, voltar }: { produtos: ProdutoEditor[]; voltar: string }) {
  const inicial = useMemo(() => {
    const m: Record<string, Valor> = {};
    for (const p of produtos) for (const v of p.variacoes) m[v.id] = { preco: v.preco, promo: v.promo, estoque: v.estoque };
    return m;
  }, [produtos]);
  const [valores, setValores] = useState(inicial);
  const [foco, setFoco] = useState(produtos[0]?.id ?? "");
  const [sheet, setSheet] = useState(false);

  const mudou = (id: string) => {
    const a = valores[id], b = inicial[id];
    return a.preco.trim() !== b.preco.trim() || a.promo.trim() !== b.promo.trim() || a.estoque !== b.estoque;
  };
  const alteradas = Object.keys(valores).filter(mudou);
  const set = (id: string, parcial: Partial<Valor>) => setValores((v) => ({ ...v, [id]: { ...v[id], ...parcial } }));
  const descartar = () => setValores(inicial);

  const ativo = produtos.find((p) => p.id === foco) ?? produtos[0];
  const preview = ativo && {
    nome: ativo.nome, detalhe: ativo.detalhe, descricao: ativo.descricao, foto: ativo.foto, ativo: ativo.ativo, categoria: ativo.categoria, especificacoes: ativo.especificacoes,
    variacoes: ativo.variacoes.map((v) => ({ rotulo: v.rotulo, ativo: v.ativo, preco: valores[v.id].preco, promo: valores[v.id].promo, estoque: valores[v.id].estoque })),
  };

  const erroPromo = (id: string) => {
    const p = parseReais(valores[id].preco) ?? 0;
    if (!temValor(valores[id].promo)) return false;
    const r = parsePromo(valores[id].promo, p);
    return r === null || (r > 0 && (p === 0 || r >= p));
  };

  return (
    <form action={salvarPrecosAction} className={styles.form}>
      <input type="hidden" name="voltar" value={voltar} />
      <div className={styles.grade}>
        <div className={styles.lista}>
          {produtos.map((p) => {
            const sujo = p.variacoes.some((v) => mudou(v.id));
            const tem = p.variacoes.some((v) => (parseReais(valores[v.id].preco) ?? 0) > 0);
            const total = p.variacoes.reduce((s, v) => s + valores[v.id].estoque, 0);
            return (
              <section key={p.id} className={`${styles.produto} ${p.id === foco ? styles.foco : ""} ${sujo ? styles.sujo : ""}`} onFocusCapture={() => setFoco(p.id)} onClick={() => setFoco(p.id)}>
                <header className={styles.cab}>
                  <div className={styles.thumb}>{p.foto ? <Image src={p.foto} alt="" width={52} height={52} unoptimized /> : <Icone nome="produtos" />}</div>
                  <div className={styles.titulo}>
                    <b>{p.nome}</b>
                    <small>{p.categoria}{!p.ativo && " · oculto na loja"}</small>
                  </div>
                  <span className={`${styles.selo} ${!tem ? styles.seloCinza : total === 0 ? styles.seloVermelho : total <= 2 ? styles.seloOuro : styles.seloVerde}`}>
                    {!tem ? "sob consulta" : total === 0 ? "esgotado" : `${total} em estoque`}
                  </span>
                </header>
                <div className={styles.linhas}>
                  <div className={`${styles.linha} ${styles.linhaTitulo}`} aria-hidden="true"><span>Opção</span><span>Preço (R$)</span><span>Promoção</span><span>Estoque</span></div>
                  {p.variacoes.map((v) => {
                    const x = valores[v.id];
                    return (
                      <div key={v.id} className={`${styles.linha} ${mudou(v.id) ? styles.linhaMudou : ""} ${!v.ativo ? styles.inativa : ""}`}>
                        <span className={styles.rotulo}>{v.rotulo}{!v.ativo && <em> (inativa)</em>}</span>
                        <label className={styles.celula}><span className={styles.rot}>Preço</span>
                          <input name={`preco_${v.id}`} value={x.preco} onChange={(e) => set(v.id, { preco: e.target.value })} inputMode="decimal" placeholder="sob consulta" className={styles.input} aria-label={`Preço de ${p.nome} ${v.rotulo}`} />
                        </label>
                        <label className={styles.celula}><span className={styles.rot}>Promoção</span>
                          <CampoPromo name={`promo_${v.id}`} value={x.promo} onChange={(promo) => set(v.id, { promo })} preco={x.preco} className={`${styles.input} ${erroPromo(v.id) ? styles.erro : ""}`} rotulo={`Promoção de ${p.nome} ${v.rotulo}`} invalido={erroPromo(v.id)} />
                        </label>
                        <div className={styles.celula}><span className={styles.rot}>Estoque</span>
                          <div className={styles.passo}>
                            <button type="button" onClick={() => set(v.id, { estoque: Math.max(0, x.estoque - 1) })} aria-label="Menos um" disabled={x.estoque <= 0}><Icone nome="menos" tamanho={16} /></button>
                            <input name={`estoque_${v.id}`} type="number" min={0} value={x.estoque} onChange={(e) => set(v.id, { estoque: Math.max(0, Math.trunc(Number(e.target.value)) || 0) })} aria-label={`Estoque de ${p.nome} ${v.rotulo}`} />
                            <button type="button" onClick={() => set(v.id, { estoque: x.estoque + 1 })} aria-label="Mais um"><Icone nome="mais" tamanho={16} /></button>
                          </div>
                        </div>
                        {x.estoque > 0 && <button type="button" className={styles.esgotar} onClick={() => set(v.id, { estoque: 0 })} aria-label={`Esgotar ${p.nome} ${v.rotulo}`}>Esgotar</button>}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <aside className={styles.previa} aria-label="Prévia na loja">
          <h2 className={styles.previaTitulo}><Icone nome="olho" tamanho={16} /> Como fica no site</h2>
          {preview && <PreviewPeca key={ativo.id} dados={preview} />}
        </aside>
      </div>

      <div className={styles.barra} role="region" aria-label="Salvar alterações">
        <span className={styles.contagem}>{alteradas.length === 0 ? "Nenhuma alteração" : <><b>{alteradas.length}</b> {alteradas.length === 1 ? "linha alterada" : "linhas alteradas"}</>}</span>
        <button type="button" className={styles.previaBtn} onClick={() => setSheet(true)}><Icone nome="olho" tamanho={16} /> Prévia</button>
        <button type="button" className={styles.descartar} onClick={descartar} disabled={alteradas.length === 0}>Descartar</button>
        <button type="submit" className={styles.salvar} disabled={alteradas.length === 0}>Salvar e publicar na loja</button>
      </div>

      {sheet && preview && (
        <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Prévia na loja" onClick={() => setSheet(false)}>
          <div className={styles.sheetCaixa} onClick={(e) => e.stopPropagation()}>
            <button type="button" className={styles.sheetFechar} onClick={() => setSheet(false)} aria-label="Fechar prévia"><Icone nome="fechar" /></button>
            <PreviewPeca key={`m-${ativo.id}`} dados={preview} />
          </div>
        </div>
      )}
    </form>
  );
}
