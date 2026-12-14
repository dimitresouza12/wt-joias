"use client";

import { useRef, useState } from "react";
import { duplicarProdutoAction, excluirProdutoAction, salvarProdutoAction } from "@/app/admin/acoes";
import Icone from "@/components/Icone/Icone";
import PreviewPeca from "@/components/PreviewPeca/PreviewPeca";
import { enviarFoto } from "@/lib/imagem-cliente";
import styles from "./ProdutoForm.module.css";

export type ProdutoInicial = {
  id?: string;
  nome: string;
  categoriaId: string;
  detalhe: string;
  descricao: string;
  tagWhatsapp: string;
  ativo: boolean;
  destaque: boolean;
  fotos: { url: string; alt: string }[];
  especificacoes: { rotulo: string; valor: string }[];
  variacoes: { id?: string; rotulo: string; preco: string; promo: string; estoque: number; pesoG: string; ativo: boolean }[];
};

type Props = { inicial: ProdutoInicial; categorias: { id: string; titulo: string }[] };

/** Formulário completo de produto: dados, fotos (envio, ordem, capa), especificações e variações. */
export default function ProdutoForm({ inicial, categorias }: Props) {
  const [p, setP] = useState<ProdutoInicial>(inicial);
  const [enviando, setEnviando] = useState(false);
  const [erroFoto, setErroFoto] = useState("");
  const arq = useRef<HTMLInputElement>(null);
  const [sheet, setSheet] = useState(false);
  const set = <K extends keyof ProdutoInicial>(k: K, v: ProdutoInicial[K]) => setP((x) => ({ ...x, [k]: v }));

  async function enviarFotos(lista: FileList | null) {
    if (!lista?.length) return;
    setErroFoto("");
    setEnviando(true);
    const novas: { url: string; alt: string }[] = [];
    for (const f of Array.from(lista)) {
      try {
        novas.push({ url: await enviarFoto(f), alt: "" });
      } catch (e) {
        setErroFoto(`${f.name}: ${e instanceof Error ? e.message : "não foi possível enviar"}`);
      }
    }
    setP((x) => ({ ...x, fotos: [...x.fotos, ...novas].slice(0, 12) }));
    setEnviando(false);
    if (arq.current) arq.current.value = "";
  }

  const mover = <T,>(lista: T[], de: number, para: number): T[] => {
    if (para < 0 || para >= lista.length) return lista;
    const c = [...lista];
    c.splice(para, 0, c.splice(de, 1)[0]);
    return c;
  };

  const dados = JSON.stringify({
    ...p,
    id: p.id,
    variacoes: p.variacoes.map((v) => ({ ...v, estoque: Number(v.estoque) || 0 })),
  });

  const preview = {
    nome: p.nome, detalhe: p.detalhe, descricao: p.descricao, foto: p.fotos[0]?.url ?? null, ativo: p.ativo,
    categoria: categorias.find((c) => c.id === p.categoriaId)?.titulo, especificacoes: p.especificacoes,
    variacoes: p.variacoes.map((v) => ({ rotulo: v.rotulo, preco: v.preco, promo: v.promo, estoque: Number(v.estoque) || 0, ativo: v.ativo })),
  };

  return (
    <div className={styles.layout}>
      <div className={styles.coluna}>
      <form action={salvarProdutoAction} className={styles.form}>
        <input type="hidden" name="dados" value={dados} />
        <input type="hidden" name="voltar" value={p.id ? `/admin/produtos/${p.id}` : "/admin/produtos/novo"} />

        <section className={styles.bloco}>
          <h2 className={styles.titulo}>Dados do produto</h2>
          <div className={styles.grade}>
            <label className={styles.campo}>
              <span>Nome</span>
              <input className={styles.input} value={p.nome} onChange={(e) => set("nome", e.target.value)} maxLength={120} required placeholder="Ex.: Cordão Cartier 5mm" />
            </label>
            <label className={styles.campo}>
              <span>Categoria</span>
              <select className={styles.input} value={p.categoriaId} onChange={(e) => set("categoriaId", e.target.value)} required>
                <option value="">Escolha…</option>
                {categorias.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
              </select>
            </label>
          </div>
          <label className={styles.campo}>
            <span>Linha de destaque</span>
            <input className={styles.input} value={p.detalhe} onChange={(e) => set("detalhe", e.target.value)} maxLength={120} placeholder="Ex.: Banhada a ouro 18k" />
            <small>Aparece abaixo do nome no catálogo.</small>
          </label>
          <label className={styles.campo}>
            <span>Descrição</span>
            <textarea className={styles.input} value={p.descricao} onChange={(e) => set("descricao", e.target.value)} maxLength={2000} rows={4} placeholder="Conte o que torna esta peça especial: acabamento, fecho, ocasião…" />
          </label>
          <div className={styles.grade}>
            <label className={styles.check}><input type="checkbox" checked={p.ativo} onChange={(e) => set("ativo", e.target.checked)} /> Mostrar na loja</label>
            <label className={styles.check}><input type="checkbox" checked={p.destaque} onChange={(e) => set("destaque", e.target.checked)} /> Marcar como destaque</label>
          </div>
        </section>

        <section className={styles.bloco}>
          <h2 className={styles.titulo}>Fotos</h2>
          <p className={styles.dica}>A primeira foto é a capa. Use as setas para mudar a ordem. Fotos quadradas ficam melhores.</p>
          <ul className={styles.fotos}>
            {p.fotos.map((f, i) => (
              <li key={f.url} className={styles.foto}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt="" className={styles.img} />
                {i === 0 && <span className={styles.capa}>Capa</span>}
                <div className={styles.fotoAcoes}>
                  <button type="button" onClick={() => set("fotos", mover(p.fotos, i, i - 1))} disabled={i === 0} aria-label="Mover para antes">←</button>
                  <button type="button" onClick={() => set("fotos", mover(p.fotos, i, i + 1))} disabled={i === p.fotos.length - 1} aria-label="Mover para depois">→</button>
                  <button type="button" onClick={() => set("fotos", p.fotos.filter((_, j) => j !== i))} aria-label="Remover foto">✕</button>
                </div>
              </li>
            ))}
            {p.fotos.length < 12 && (
              <li>
                <button type="button" className={styles.adicionar} onClick={() => arq.current?.click()} disabled={enviando}>
                  {enviando ? "Enviando…" : "+ Adicionar fotos"}
                </button>
              </li>
            )}
          </ul>
          <input ref={arq} type="file" accept="image/*" multiple hidden data-teste="fotos-produto" onChange={(e) => enviarFotos(e.target.files)} />
          {erroFoto && <p className={styles.erro} role="alert">{erroFoto}</p>}
        </section>

        <section className={styles.bloco}>
          <h2 className={styles.titulo}>Variações, preço e estoque</h2>
          <p className={styles.dica}>Uma linha para cada opção que o cliente escolhe (ex.: 50 cm, 60 cm, 70 cm). Sem preço, a peça aparece como “sob consulta”.</p>
          {p.variacoes.map((v, i) => {
            const alt = (campo: Partial<typeof v>) => set("variacoes", p.variacoes.map((x, j) => (j === i ? { ...x, ...campo } : x)));
            return (
              <div key={v.id ?? `n${i}`} className={styles.variacao}>
                <label className={styles.campo}><span>Opção</span><input className={styles.input} value={v.rotulo} onChange={(e) => alt({ rotulo: e.target.value })} maxLength={40} placeholder="60 cm" /></label>
                <label className={styles.campo}><span>Preço (R$)</span><input className={styles.input} inputMode="decimal" value={v.preco} onChange={(e) => alt({ preco: e.target.value })} placeholder="129,90" /></label>
                <label className={styles.campo}><span>Promoção (R$)</span><input className={styles.input} inputMode="decimal" value={v.promo} onChange={(e) => alt({ promo: e.target.value })} placeholder="—" /></label>
                <label className={styles.campo}><span>Estoque</span><input className={styles.input} type="number" min={0} value={v.estoque} onChange={(e) => alt({ estoque: Number(e.target.value) })} /></label>
                <label className={styles.campo}><span>Peso (g)</span><input className={styles.input} type="number" min={0} value={v.pesoG} onChange={(e) => alt({ pesoG: e.target.value })} placeholder="opcional" /></label>
                <div className={styles.varAcoes}>
                  <label className={styles.check}><input type="checkbox" checked={v.ativo} onChange={(e) => alt({ ativo: e.target.checked })} /> Ativa</label>
                  {p.variacoes.length > 1 && <button type="button" className={styles.remover} onClick={() => set("variacoes", p.variacoes.filter((_, j) => j !== i))}>Remover</button>}
                </div>
              </div>
            );
          })}
          <button type="button" className={styles.botaoSec} onClick={() => set("variacoes", [...p.variacoes, { rotulo: "", preco: "", promo: "", estoque: 0, pesoG: "", ativo: true }])}>+ Adicionar variação</button>
        </section>

        <section className={styles.bloco}>
          <h2 className={styles.titulo}>Especificações</h2>
          <p className={styles.dica}>Detalhes técnicos que aparecem na ficha da peça (ex.: Largura · 4 mm, Fecho · Gaveta, Garantia · 6 meses).</p>
          {p.especificacoes.map((e, i) => (
            <div key={i} className={styles.espec}>
              <input className={styles.input} value={e.rotulo} onChange={(ev) => set("especificacoes", p.especificacoes.map((x, j) => (j === i ? { ...x, rotulo: ev.target.value } : x)))} placeholder="Largura" aria-label="Nome da especificação" maxLength={60} />
              <input className={styles.input} value={e.valor} onChange={(ev) => set("especificacoes", p.especificacoes.map((x, j) => (j === i ? { ...x, valor: ev.target.value } : x)))} placeholder="4 mm" aria-label="Valor" maxLength={200} />
              <button type="button" className={styles.remover} onClick={() => set("especificacoes", p.especificacoes.filter((_, j) => j !== i))} aria-label="Remover especificação">✕</button>
            </div>
          ))}
          {p.especificacoes.length < 20 && <button type="button" className={styles.botaoSec} onClick={() => set("especificacoes", [...p.especificacoes, { rotulo: "", valor: "" }])}>+ Adicionar especificação</button>}
        </section>

        <section className={styles.bloco}>
          <h2 className={styles.titulo}>WhatsApp</h2>
          <label className={styles.campo}>
            <span>Etiqueta da conversa</span>
            <input className={styles.input} value={p.tagWhatsapp} onChange={(e) => set("tagWhatsapp", e.target.value)} maxLength={40} placeholder="#QueroCorrente" />
            <small>Vai no fim da mensagem de “quero saber o valor” para você saber de onde veio o contato.</small>
          </label>
        </section>

        <div className={styles.barra}>
          <button type="button" className={styles.previaBtn} onClick={() => setSheet(true)}><Icone nome="olho" tamanho={16} /> Prévia</button>
          <button type="submit" className={styles.salvar}>Salvar e publicar na loja</button>
        </div>
      </form>

      {p.id && (
        <div className={styles.perigo}>
          <form action={duplicarProdutoAction}>
            <input type="hidden" name="id" value={p.id} />
            <button type="submit" className={styles.botaoSec}>Duplicar produto</button>
          </form>
          <form action={excluirProdutoAction} onSubmit={(e) => { if (!confirm("Excluir este produto de vez? Os pedidos antigos continuam guardados.")) e.preventDefault(); }}>
            <input type="hidden" name="id" value={p.id} />
            <button type="submit" className={styles.excluir}>Excluir produto</button>
          </form>
        </div>
      )}
      </div>

      <aside className={styles.previa} aria-label="Prévia na loja">
        <h2 className={styles.previaTitulo}><Icone nome="olho" tamanho={16} /> Como fica no site</h2>
        <PreviewPeca dados={preview} />
      </aside>

      {sheet && (
        <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Prévia na loja" onClick={() => setSheet(false)}>
          <div className={styles.sheetCaixa} onClick={(e) => e.stopPropagation()}>
            <button type="button" className={styles.sheetFechar} onClick={() => setSheet(false)} aria-label="Fechar prévia"><Icone nome="fechar" /></button>
            <PreviewPeca dados={preview} />
          </div>
        </div>
      )}
    </div>
  );
}
