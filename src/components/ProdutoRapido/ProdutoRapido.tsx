"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { salvarProdutoAction } from "@/app/admin/acoes";
import Icone from "@/components/Icone/Icone";
import { enviarFoto } from "@/lib/imagem-cliente";
import { parseReais } from "@/lib/util";
import styles from "./ProdutoRapido.module.css";

type Foto = { id: number; previa: string; url?: string; erro?: string };
type Props = { categorias: { id: string; titulo: string }[]; categoriaPadrao?: string };

function Publicar({ pronto, enviando }: { pronto: boolean; enviando: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={styles.publicar} disabled={!pronto || pending || enviando}>
      {pending ? "Publicando…" : enviando ? "Enviando foto…" : "Publicar na loja"}
    </button>
  );
}

/** Cadastro de produto em 30 segundos, pensado para o celular: foto da câmera, nome, preço e estoque. */
export default function ProdutoRapido({ categorias, categoriaPadrao }: Props) {
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [nome, setNome] = useState("");
  const [categoriaId, setCategoriaId] = useState(categoriaPadrao ?? categorias[0]?.id ?? "");
  const [preco, setPreco] = useState("");
  const [estoque, setEstoque] = useState(1);
  const [mostrar, setMostrar] = useState(true);
  const [descricao, setDescricao] = useState("");
  const proximo = useRef(1);

  async function adicionar(lista: FileList | null) {
    if (!lista?.length) return;
    for (const arquivo of Array.from(lista).slice(0, 6 - fotos.length)) {
      const id = proximo.current++;
      setFotos((f) => [...f, { id, previa: URL.createObjectURL(arquivo) }]);
      try {
        const url = await enviarFoto(arquivo);
        setFotos((f) => f.map((x) => (x.id === id ? { ...x, url } : x)));
      } catch (e) {
        setFotos((f) => f.map((x) => (x.id === id ? { ...x, erro: e instanceof Error ? e.message : "Falha no envio" } : x)));
      }
    }
  }

  const enviando = fotos.some((f) => !f.url && !f.erro);
  // parseReais ignora letras ("12x" viraria R$ 12,00): aqui o preço só vale se for um número de verdade.
  const precoOk = preco.trim() === "" || (/^\s*(R\$\s*)?\d+([.,]\d{1,2})?\s*$|^\s*(R\$\s*)?\d{1,3}(\.\d{3})+(,\d{1,2})?\s*$/.test(preco) && parseReais(preco) !== null);
  const pronto = nome.trim().length >= 2 && !!categoriaId && precoOk;

  const dados = JSON.stringify({
    nome: nome.trim(),
    categoriaId,
    detalhe: "Banhada a ouro 18k",
    descricao: descricao.trim(),
    tagWhatsapp: "",
    ativo: mostrar,
    destaque: false,
    fotos: fotos.filter((f) => f.url).map((f) => ({ url: f.url!, alt: `${nome.trim()} banhada a ouro 18k` })),
    especificacoes: [],
    variacoes: [{ rotulo: "Único", preco, promo: "", estoque, pesoG: "", ativo: true }],
  });

  return (
    <form action={salvarProdutoAction} className={styles.form}>
      <input type="hidden" name="dados" value={dados} />
      <input type="hidden" name="depois" value="rapido" />
      <input type="hidden" name="voltar" value="/admin/produtos/rapido" />

      <section className={styles.bloco} aria-labelledby="t-foto">
        <h2 id="t-foto" className={styles.titulo}><span>1</span> Foto da peça</h2>
        <div className={styles.fotoBotoes}>
          <label className={`${styles.botaoFoto} ${styles.camera}`}>
            <Icone nome="camera" tamanho={28} />
            <b>Tirar foto</b>
            <small>abre a câmera</small>
            <input type="file" accept="image/*" capture="environment" className={styles.arquivo} onChange={(e) => { void adicionar(e.target.files); e.target.value = ""; }} data-teste="camera" />
          </label>
          <label className={styles.botaoFoto}>
            <Icone nome="galeria" tamanho={28} />
            <b>Da galeria</b>
            <small>escolher fotos</small>
            <input type="file" accept="image/*" multiple className={styles.arquivo} onChange={(e) => { void adicionar(e.target.files); e.target.value = ""; }} data-teste="galeria" />
          </label>
        </div>

        {fotos.length > 0 && (
          <ul className={styles.fotos} aria-label="Fotos escolhidas">
            {fotos.map((f, i) => (
              <li key={f.id} className={styles.foto}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.previa} alt={`Foto ${i + 1}`} />
                {i === 0 && <span className={styles.capa}>Capa</span>}
                {!f.url && !f.erro && <span className={styles.estado} role="status">Enviando…</span>}
                {f.erro && <span className={`${styles.estado} ${styles.estadoErro}`} role="alert">{f.erro}</span>}
                <button type="button" className={styles.remover} onClick={() => setFotos((x) => x.filter((y) => y.id !== f.id))} aria-label={`Remover foto ${i + 1}`}><Icone nome="fechar" tamanho={18} /></button>
              </li>
            ))}
          </ul>
        )}
        <p className={styles.dica}>A primeira foto é a capa. As fotos são reduzidas no próprio celular para enviar rápido.</p>
      </section>

      <section className={styles.bloco} aria-labelledby="t-dados">
        <h2 id="t-dados" className={styles.titulo}><span>2</span> Dados</h2>
        <label className={styles.campo}>
          <span>Nome da peça</span>
          <input className={styles.input} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} autoComplete="off" enterKeyHint="next" placeholder="Ex.: Cordão Cartier 5mm" />
        </label>
        <label className={styles.campo}>
          <span>Categoria</span>
          <select className={styles.input} value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
          </select>
        </label>
        <div className={styles.dois}>
          <label className={styles.campo}>
            <span>Preço (R$)</span>
            <input className={`${styles.input} ${!precoOk ? styles.erro : ""}`} value={preco} onChange={(e) => setPreco(e.target.value)} inputMode="decimal" autoComplete="off" placeholder="129,90" aria-invalid={!precoOk} />
            {!precoOk && <small className={styles.msgErro}>Use só números, como 129,90.</small>}
          </label>
          <div className={styles.campo}>
            <span id="rot-est">Estoque</span>
            <div className={styles.passo} role="group" aria-labelledby="rot-est">
              <button type="button" onClick={() => setEstoque((n) => Math.max(0, n - 1))} aria-label="Menos um" disabled={estoque <= 0}><Icone nome="menos" tamanho={22} /></button>
              <input type="number" inputMode="numeric" min={0} value={estoque} onChange={(e) => setEstoque(Math.max(0, Math.trunc(Number(e.target.value)) || 0))} aria-label="Quantidade em estoque" />
              <button type="button" onClick={() => setEstoque((n) => n + 1)} aria-label="Mais um"><Icone nome="mais" tamanho={22} /></button>
            </div>
          </div>
        </div>
        <small className={styles.dica}>Sem preço, a peça aparece na loja como “sob consulta” (cliente chama no WhatsApp).</small>

        <details className={styles.mais}>
          <summary>Adicionar descrição (opcional)</summary>
          <label className={styles.campo}>
            <span>Descrição</span>
            <textarea className={styles.input} rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={2000} />
          </label>
        </details>

        <label className={styles.check}>
          <input type="checkbox" checked={mostrar} onChange={(e) => setMostrar(e.target.checked)} />
          <span>Mostrar na loja agora</span>
        </label>
      </section>

      <div className={styles.barra}>
        <Publicar pronto={pronto} enviando={enviando} />
      </div>
    </form>
  );
}
