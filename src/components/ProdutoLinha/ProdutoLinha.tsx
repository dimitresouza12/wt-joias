"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apagarProdutoAction, salvarProdutoRapidoAction } from "@/app/admin/acoes";
import ui from "@/components/AdminUI/AdminUI.module.css";
import Icone from "@/components/Icone/Icone";
import TrocarFoto from "@/components/TrocarFoto/TrocarFoto";
import { brl, parseReais } from "@/lib/util";
import styles from "./ProdutoLinha.module.css";

export type VariacaoLinha = { id: string | null; rotulo: string; preco: string; promo: string; estoque: number };
export type ProdutoLinhaDados = { id: string; nome: string; categoria: string; ativo: boolean; foto: string | null; variacoes: VariacaoLinha[] };

type Dados = { nome: string; ativo: boolean; variacoes: VariacaoLinha[] };

const igual = (a: VariacaoLinha[], b: VariacaoLinha[]) =>
  a.length === b.length && a.every((x, i) => x.id === b[i].id && x.rotulo.trim() === b[i].rotulo.trim() && x.preco.trim() === b[i].preco.trim() && x.promo.trim() === b[i].promo.trim() && x.estoque === b[i].estoque);

/** O que a peça mostra na lista: preço normal, ou o riscado e a promoção, ou "sob consulta". */
function Preco({ v }: { v: VariacaoLinha }) {
  const p = parseReais(v.preco) ?? 0, r = parseReais(v.promo) ?? 0;
  if (p <= 0) return <span className={styles.consulta}>Sem preço</span>;
  return r > 0 && r < p ? <span className={styles.preco}><s>{brl(p)}</s> {brl(r)}</span> : <span className={styles.preco}>{brl(p)}</span>;
}

/**
 * Uma peça na lista de produtos: mostra foto, nome, situação e, por tamanho, preço e estoque. O lápis abre um cartão de edição
 * rápida (nome, se aparece na loja e, por tamanho, preço, promoção e estoque). Nada vai para a loja antes de salvar.
 */
export default function ProdutoLinha({ produto }: { produto: ProdutoLinhaDados }) {
  const router = useRouter();
  const janela = useRef<HTMLDialogElement>(null);
  const lapis = useRef<HTMLButtonElement>(null);
  const ultimo = useRef<HTMLInputElement>(null);
  const [base, setBase] = useState<Dados>({ nome: produto.nome, ativo: produto.ativo, variacoes: produto.variacoes });
  const [nome, setNome] = useState(produto.nome);
  const [ativo, setAtivo] = useState(produto.ativo);
  const [vars, setVars] = useState(produto.variacoes);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [erroLinha, setErroLinha] = useState("");
  const [, iniciar] = useTransition();

  const sujo = nome.trim() !== base.nome.trim() || ativo !== base.ativo || !igual(vars, base.variacoes);
  const tem = base.variacoes.some((v) => (parseReais(v.preco) ?? 0) > 0);
  const total = base.variacoes.reduce((s, v) => s + v.estoque, 0);
  const situacao = !base.ativo ? ["Oculto", "selo_neutro"] : !tem ? ["Sob consulta", "selo_neutro"] : total === 0 ? ["Esgotado", "selo_vermelho"] : ["Na loja", "selo_verde"];
  const promoErro = (v: VariacaoLinha) => { const p = parseReais(v.preco) ?? 0, r = parseReais(v.promo); return r != null && r > 0 && (p === 0 || r >= p); };

  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(""), 4000); return () => clearTimeout(t); }, [aviso]);

  const abrir = () => {
    setNome(base.nome); setAtivo(base.ativo); setVars(base.variacoes); setErro(""); setAviso("");
    janela.current?.showModal();
  };
  const fechar = () => janela.current?.close();
  const mudar = (i: number, parcial: Partial<VariacaoLinha>) => { setErro(""); setVars((x) => x.map((v, j) => (j === i ? { ...v, ...parcial } : v))); };

  async function apagar() {
    if (apagando || !confirm(`Apagar “${base.nome}” de vez? As fotos, os preços e o estoque dessa peça se perdem.`)) return;
    setApagando(true);
    setErroLinha("");
    try {
      const r = await apagarProdutoAction(produto.id);
      if (!r.ok) { setErroLinha(r.erro ?? "Não consegui apagar."); setApagando(false); return; }
      iniciar(() => router.refresh());
    } catch {
      setErroLinha("Não consegui apagar. Tente de novo.");
      setApagando(false);
    }
  }

  async function salvar(e?: React.FormEvent) {
    e?.preventDefault();
    if (!sujo || salvando) return;
    setSalvando(true);
    setErro("");
    try {
      const r = await salvarProdutoRapidoAction({ id: produto.id, nome, ativo, variacoes: vars.map((v) => ({ id: v.id, rotulo: v.rotulo, preco: v.preco, promo: v.promo, estoque: v.estoque })) });
      if (!r.ok) { setErro(r.erro); return; }
      const novas = vars.map((v, i) => ({ ...v, id: r.ids[i] }));
      setBase({ nome: nome.trim(), ativo, variacoes: novas });
      setAviso("Salvo na loja.");
      fechar();
      iniciar(() => router.refresh());
    } catch {
      setErro("Não consegui salvar. Tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <li className={`${styles.linha} ${apagando ? styles.saindo : ""}`} aria-busy={apagando}>
      <div className={styles.foto}><TrocarFoto produtoId={produto.id} nome={base.nome} foto={produto.foto} tamanho={76} /></div>

      <div className={styles.info}>
        <div className={styles.topo}>
          <h3 className={styles.nome}>{base.nome}</h3>
          <span className={`${ui.selo} ${ui[situacao[1]]}`}>{situacao[0]}</span>
        </div>
        <p className={styles.cat}>{produto.categoria}</p>
      </div>

      <ul className={styles.tamanhos} aria-label={`Tamanhos de ${base.nome}`}>
        {base.variacoes.map((v, i) => (
          <li key={v.id ?? `n-${i}`} className={styles.tam}>
            <span className={styles.tamNome}>{v.rotulo}</span>
            <Preco v={v} />
            {(parseReais(v.preco) ?? 0) > 0 && <span className={`${styles.estoque} ${v.estoque === 0 ? styles.zerado : ""}`}>{v.estoque === 0 ? "esgotado" : `${v.estoque} em estoque`}</span>}
          </li>
        ))}
      </ul>

      <div className={styles.lado}>
        {aviso && <span className={styles.aviso} role="status">{aviso}</span>}
        {erroLinha && <span className={styles.erro} role="alert">{erroLinha}</span>}
        <button ref={lapis} type="button" className={styles.lapis} onClick={abrir} aria-label={`Editar ${base.nome}`} title="Edição rápida"><Icone nome="lapis" tamanho={20} /></button>
        <button type="button" className={styles.lixeira} onClick={apagar} disabled={apagando} aria-label={`Apagar ${base.nome}`} title="Apagar produto"><Icone nome="lixeira" tamanho={20} /></button>
      </div>

      <dialog ref={janela} className={styles.janela} aria-labelledby={`t-${produto.id}`} onClick={(e) => { if (e.target === janela.current) fechar(); }} onClose={() => lapis.current?.focus()}>
        <form className={styles.form} onSubmit={salvar}>
          <header className={styles.cab}>
            <h2 id={`t-${produto.id}`} className={styles.titulo}>Edição rápida</h2>
            <button type="button" className={styles.fechar} onClick={fechar} aria-label="Fechar"><Icone nome="fechar" tamanho={20} /></button>
          </header>

          <div className={styles.corpo}>
            <label className={styles.campo}><span className={styles.rot}>Nome</span>
              <input value={nome} onChange={(e) => { setErro(""); setNome(e.target.value); }} maxLength={120} className={styles.input} name="nome" autoComplete="off" />
            </label>
            <label className={styles.mostrar}><input type="checkbox" checked={ativo} onChange={(e) => { setErro(""); setAtivo(e.target.checked); }} /> Mostrar na loja</label>

            <div className={styles.lista}>
              {vars.map((v, i) => (
                <div key={v.id ?? `novo-${i}`} className={styles.edTam}>
                  <label className={`${styles.campo} ${styles.celRotulo}`}><span className={styles.rot}>Tamanho</span>
                    <input value={v.rotulo} onChange={(e) => mudar(i, { rotulo: e.target.value })} maxLength={40} className={styles.input} name={`rotulo-${i}`} autoComplete="off" placeholder="Ex.: 60 cm" ref={i === vars.length - 1 ? ultimo : undefined} />
                  </label>
                  <label className={styles.campo}><span className={styles.rot}>Preço (R$)</span>
                    <input value={v.preco} onChange={(e) => mudar(i, { preco: e.target.value })} inputMode="decimal" className={styles.input} name={`preco-${i}`} placeholder="sob consulta" autoComplete="off" />
                  </label>
                  <label className={styles.campo}><span className={styles.rot}>Promoção</span>
                    <input value={v.promo} onChange={(e) => mudar(i, { promo: e.target.value })} inputMode="decimal" className={`${styles.input} ${promoErro(v) ? styles.erroCampo : ""}`} name={`promo-${i}`} placeholder="—" aria-invalid={promoErro(v)} autoComplete="off" />
                  </label>
                  <div className={styles.campo}><span className={styles.rot}>Estoque</span>
                    <div className={styles.passo}>
                      <button type="button" onClick={() => mudar(i, { estoque: Math.max(0, v.estoque - 1) })} aria-label={`Menos um em ${v.rotulo || "tamanho"}`} disabled={v.estoque <= 0}><Icone nome="menos" tamanho={16} /></button>
                      <input type="number" min={0} value={v.estoque} onChange={(e) => mudar(i, { estoque: Math.max(0, Math.trunc(Number(e.target.value)) || 0) })} aria-label={`Estoque de ${v.rotulo || "tamanho"}`} name={`estoque-${i}`} />
                      <button type="button" onClick={() => mudar(i, { estoque: v.estoque + 1 })} aria-label={`Mais um em ${v.rotulo || "tamanho"}`}><Icone nome="mais" tamanho={16} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className={styles.extras}>
              <button type="button" className={styles.link} onClick={() => { setErro(""); setVars((x) => [...x, { id: null, rotulo: "", preco: "", promo: "", estoque: 0 }]); setTimeout(() => ultimo.current?.focus(), 0); }}>
                <Icone nome="mais" tamanho={16} /> Adicionar tamanho
              </button>
              <Link href={`/admin/produtos/${produto.id}`} className={styles.link}>Mais opções (fotos, descrição)</Link>
            </div>
            {erro && <p className={styles.erro} role="alert">{erro}</p>}
          </div>

          <footer className={styles.rodape}>
            <button type="button" className={ui.botaoSec} onClick={fechar}>Cancelar</button>
            <button type="submit" className={ui.botao} disabled={!sujo || salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
          </footer>
        </form>
      </dialog>
    </li>
  );
}
