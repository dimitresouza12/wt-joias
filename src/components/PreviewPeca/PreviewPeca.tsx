"use client";

import { useState } from "react";
import Image from "next/image";
import Preco from "@/components/Preco/Preco";
import IconeWhats from "@/components/IconeWhats/IconeWhats";
import Icone from "@/components/Icone/Icone";
import { brl, parseReais, parsePromo } from "@/lib/util";
import styles from "./PreviewPeca.module.css";

export type PreviewVariacao = { rotulo: string; preco: string; promo: string; estoque: number; ativo: boolean };
export type PreviewDados = {
  nome: string;
  detalhe: string;
  descricao?: string;
  foto?: string | null;
  variacoes: PreviewVariacao[];
  especificacoes?: { rotulo: string; valor: string }[];
  ativo?: boolean;
  categoria?: string;
};

/** Calcula o que o site mostraria para esta peça, com as mesmas regras da vitrine. */
function resolver(d: PreviewDados) {
  const vs = d.variacoes
    .filter((v) => v.ativo)
    .map((v) => {
      const preco = parseReais(v.preco) ?? 0;
      const promo = parsePromo(v.promo, preco) ?? 0;
      const emPromo = promo > 0 && promo < preco;
      return { rotulo: v.rotulo || "Único", efetivo: emPromo ? promo : preco, original: emPromo ? preco : null, estoque: v.estoque };
    })
    .filter((v) => v.efetivo > 0);
  const aVenda = vs.length > 0;
  return {
    vs, aVenda,
    barata: aVenda ? vs.reduce((a, b) => (b.efetivo < a.efetivo ? b : a)) : null,
    esgotado: aVenda && vs.every((v) => v.estoque <= 0),
  };
}

/** Prévia fiel de como a peça aparece na loja: no catálogo (card) e ao abrir a peça (janela de compra). */
export default function PreviewPeca({ dados }: { dados: PreviewDados }) {
  const [aba, setAba] = useState<"card" | "janela">("card");
  const r = resolver(dados);
  const oculta = dados.ativo === false;
  const [opc, setOpc] = useState(0);
  const sel = r.vs[Math.min(opc, Math.max(0, r.vs.length - 1))];
  const foto = dados.foto;

  const imagem = foto
    ? <Image src={foto} alt="" fill sizes="320px" unoptimized className={styles.img} />
    : <span className={styles.semFoto}><Icone nome="produtos" tamanho={30} /><small>sem foto</small></span>;

  return (
    <div className={styles.raiz}>
      <div className={styles.abas} role="tablist" aria-label="Tipo de prévia">
        <button type="button" role="tab" aria-selected={aba === "card"} className={`${styles.aba} ${aba === "card" ? styles.abaOn : ""}`} onClick={() => setAba("card")}><Icone nome="grade" tamanho={15} /> No catálogo</button>
        <button type="button" role="tab" aria-selected={aba === "janela"} className={`${styles.aba} ${aba === "janela" ? styles.abaOn : ""}`} onClick={() => setAba("janela")}><Icone nome="celular" tamanho={15} /> Ao abrir a peça</button>
      </div>

      <div className={styles.navegador}>
        <div className={styles.barra}><i /><i /><i /><span>wtjoias.com.br</span></div>
        <div className={styles.pagina}>
          {oculta && <p className={styles.oculta}><Icone nome="alerta" tamanho={15} /> Produto oculto: não aparece na loja.</p>}

          {aba === "card" ? (
            <>
              {dados.categoria && <p className={styles.cat}>{dados.categoria}</p>}
              <article className={styles.card}>
                <div className={styles.foto}>
                  {imagem}
                  {r.esgotado && <span className={styles.overlay}>Esgotado</span>}
                </div>
                <h4 className={styles.nome}>{dados.nome || "Nome do produto"}</h4>
                {dados.detalhe && <p className={styles.detalhe}>{dados.detalhe}</p>}
                {r.barata
                  ? <Preco centavos={r.barata.efetivo} original={r.barata.original} aPartirDe={new Set(r.vs.map((v) => v.efetivo)).size > 1} />
                  : <p className={styles.consulta}>Sob consulta · sem preço cadastrado</p>}
                <span className={`${styles.botaoCard} ${r.aVenda && !r.esgotado ? "" : styles.botaoCardOff}`}>
                  {r.aVenda ? (r.esgotado ? "Esgotado" : "Adicionar ao carrinho") : <IconeWhats tamanho={16} />}
                </span>
              </article>
            </>
          ) : (
            <article className={styles.janela}>
              <div className={styles.jfoto}>{imagem}</div>
              <div className={styles.jinfo}>
                <h4 className={styles.jnome}>{dados.nome || "Nome do produto"}</h4>
                {dados.detalhe && <p className={styles.detalhe}>{dados.detalhe}</p>}
                {r.aVenda ? (
                  <p className={styles.jpreco}>{sel?.original && <s>{brl(sel.original)}</s>}{brl(sel?.efetivo ?? 0)}</p>
                ) : <p className={styles.consulta}>Sem preço: a peça abre o WhatsApp.</p>}
                {dados.descricao && <p className={styles.desc}>{dados.descricao}</p>}
                {r.vs.length > 1 && (
                  <div className={styles.opcoes}>
                    {r.vs.map((v, i) => (
                      <button key={`${v.rotulo}-${i}`} type="button" disabled={v.estoque <= 0} className={`${styles.opcao} ${i === opc ? styles.opcaoOn : ""}`} onClick={() => setOpc(i)}>{v.rotulo}{v.estoque <= 0 ? " · esgotado" : ""}</button>
                    ))}
                  </div>
                )}
                {!!dados.especificacoes?.filter((e) => e.rotulo && e.valor).length && (
                  <dl className={styles.specs}>
                    {dados.especificacoes!.filter((e) => e.rotulo && e.valor).map((e) => <div key={e.rotulo}><dt>{e.rotulo}</dt><dd>{e.valor}</dd></div>)}
                  </dl>
                )}
                {r.aVenda && (
                  <>
                    <span className={styles.comprar}>{r.esgotado || (sel && sel.estoque <= 0) ? "Esgotado" : `Adicionar ao carrinho · ${brl(sel?.efetivo ?? 0)}`}</span>
                    {sel && sel.estoque > 0 && sel.estoque <= 3 && <p className={styles.aviso}>Últimas {sel.estoque} {sel.estoque === 1 ? "unidade" : "unidades"}.</p>}
                  </>
                )}
              </div>
            </article>
          )}
        </div>
      </div>
      <p className={styles.nota}>Atualiza enquanto você digita. Só vai para a loja depois de salvar.</p>
    </div>
  );
}
