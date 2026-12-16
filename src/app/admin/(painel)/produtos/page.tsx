import Link from "next/link";
import { Pagina, Paginacao, Vazio, css } from "@/components/AdminUI/AdminUI";
import ApagarCatalogo from "@/components/ApagarCatalogo/ApagarCatalogo";
import ProdutoLinha, { type VariacaoLinha } from "@/components/ProdutoLinha/ProdutoLinha";
import { q } from "@/lib/db";
import s from "./produtos.module.css";

const POR_PAGINA = 24;

type Linha = { id: string; nome: string; categoria: string; ativo: boolean; foto: string | null; variacoes: { id: string; rotulo: string; preco: number | null; promo: number | null; estoque: number }[] };
const reais = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

/** Monta o endereço da lista mantendo categoria e busca. */
const endereco = (o: { cat?: string | null; q?: string; pg?: number }) => {
  const p = new URLSearchParams();
  if (o.q) p.set("q", o.q);
  if (o.cat) p.set("cat", o.cat);
  if (o.pg && o.pg > 1) p.set("pg", String(o.pg));
  const qs = p.toString();
  return `/admin/produtos${qs ? `?${qs}` : ""}`;
};

export default async function Produtos({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; q?: string; cat?: string; pg?: string }> }) {
  const { ok, erro, q: busca, cat, pg } = await searchParams;
  const termo = (busca ?? "").replace(/[%_\\]/g, "").trim().slice(0, 60);
  const cats = await q<{ slug: string; titulo: string }>("select slug, titulo from categorias order by ordem, criado_em");
  const filtroCat = cats.find((c) => c.slug === cat)?.slug ?? null;
  const onde = "($1::text is null or c.slug = $1) and ($2 = '' or p.nome ilike '%' || $2 || '%')";

  const [{ n: total }] = await q<{ n: number }>(`select count(*)::int as n from produtos p join categorias c on c.id = p.categoria_id where ${onde}`, [filtroCat, termo]);
  const [{ n: noCatalogo }] = await q<{ n: number }>("select count(*)::int as n from produtos");
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pagina = Math.min(Math.max(1, Number.parseInt(pg ?? "1", 10) || 1), paginas);
  const linhas = await q<Linha>(
    `select p.id, p.nome, c.titulo as categoria, p.ativo,
       (select url from produto_fotos f where f.produto_id = p.id order by f.ordem, f.id limit 1) as foto,
       (select json_agg(json_build_object('id', v.id, 'rotulo', v.rotulo, 'preco', v.preco_centavos, 'promo', v.preco_promo_centavos, 'estoque', v.estoque) order by v.ordem, v.rotulo)
          from variacoes v where v.produto_id = p.id and v.ativo) as variacoes
     from produtos p join categorias c on c.id = p.categoria_id
     where ${onde}
     order by c.ordem, p.ordem, p.nome limit ${POR_PAGINA} offset ${(pagina - 1) * POR_PAGINA}`, [filtroCat, termo]);

  return (
    <Pagina titulo="Produtos" sub={`${total} ${total === 1 ? "produto" : "produtos"} ${filtroCat || termo ? "neste filtro" : "no catálogo"}.`} ok={ok} erro={erro}
      acoes={<><Link href="/admin/produtos/rapido" className={css.botao}>+ Cadastro rápido</Link><Link href="/admin/produtos/novo" className={css.botaoSec}>Cadastro completo</Link></>}>
      <form className={css.ferramentas} role="search">
        <input name="q" defaultValue={termo} placeholder="Buscar pelo nome…" className={css.input} aria-label="Buscar produto" enterKeyHint="search" type="search" />
        {filtroCat && <input type="hidden" name="cat" value={filtroCat} />}
        <button className={css.botaoSec} type="submit">Buscar</button>
        {termo && <Link href={endereco({ cat: filtroCat })} className={css.botaoSec}>Limpar</Link>}
      </form>
      <div className={css.filtros}>
        <Link href={endereco({ q: termo })} className={`${css.filtro} ${!filtroCat ? css.filtroAtivo : ""}`}>Todas</Link>
        {cats.map((c) => <Link key={c.slug} href={endereco({ cat: c.slug, q: termo })} className={`${css.filtro} ${filtroCat === c.slug ? css.filtroAtivo : ""}`}>{c.titulo}</Link>)}
      </div>
      {linhas.length === 0 ? <Vazio>{noCatalogo === 0 ? "Nenhum produto ainda. Comece pelo cadastro rápido." : "Nenhum produto encontrado."}</Vazio> : (<>
        <ul className={`${s.lista}`} aria-label="Lista de produtos">
          {linhas.map((l) => {
            const variacoes: VariacaoLinha[] = (l.variacoes ?? []).map((v) => ({ id: v.id, rotulo: v.rotulo, preco: reais(v.preco), promo: reais(v.promo), estoque: v.estoque }));
            return <ProdutoLinha key={l.id} produto={{ id: l.id, nome: l.nome, categoria: l.categoria, ativo: l.ativo, foto: l.foto, variacoes: variacoes.length ? variacoes : [{ id: null, rotulo: "Único", preco: "", promo: "", estoque: 0 }] }} />;
          })}
        </ul>
        <Paginacao pagina={pagina} total={total} porPagina={POR_PAGINA} href={(n) => endereco({ cat: filtroCat, q: termo, pg: n })} />
      </>)}
      {noCatalogo > 0 && <ApagarCatalogo total={noCatalogo} />}
    </Pagina>
  );
}
