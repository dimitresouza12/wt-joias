import Link from "next/link";
import { Pagina, Vazio, css } from "@/components/AdminUI/AdminUI";
import PrecosEditor, { type ProdutoEditor } from "@/components/PrecosEditor/PrecosEditor";
import ZerarEstoque from "@/components/ZerarEstoque/ZerarEstoque";
import { q } from "@/lib/db";

const fmt = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
const LIMITE = 120;

type Linha = {
  id: string; nome: string; categoria: string; detalhe: string; descricao: string; ativo: boolean; foto: string | null;
  especificacoes: { rotulo: string; valor: string }[];
  variacoes: { id: string; rotulo: string; preco: number | null; promo: number | null; estoque: number; ativo: boolean }[];
};

/** Preço, promoção e estoque de várias peças de uma vez, com a prévia de como cada uma fica na loja. */
export default async function Precos({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; cat?: string; so?: string; q?: string }> }) {
  const { ok, erro, cat, so, q: busca } = await searchParams;
  const cats = await q<{ slug: string; titulo: string }>("select slug, titulo from categorias order by ordem, criado_em");
  const filtroCat = cats.find((c) => c.slug === cat)?.slug ?? null;
  const filtro = so === "sem_preco" || so === "estoque_baixo" ? so : "";
  const termo = (busca ?? "").trim().slice(0, 60);
  const [estoque] = await q<{ itens: number; unidades: number }>("select count(*)::int as itens, coalesce(sum(estoque), 0)::int as unidades from variacoes where estoque > 0");

  const linhas = await q<Linha>(
    `select p.id, p.nome, c.titulo as categoria, p.detalhe, p.descricao, p.ativo, p.especificacoes,
       (select url from produto_fotos f where f.produto_id = p.id order by f.ordem, f.id limit 1) as foto,
       (select json_agg(json_build_object('id', v.id, 'rotulo', v.rotulo, 'preco', v.preco_centavos, 'promo', v.preco_promo_centavos, 'estoque', v.estoque, 'ativo', v.ativo) order by v.ordem, v.rotulo)
          from variacoes v where v.produto_id = p.id) as variacoes
     from produtos p join categorias c on c.id = p.categoria_id
     where ($1::text is null or c.slug = $1)
       and ($2 = '' or p.nome ilike '%' || $2 || '%')
       and ($3 <> 'sem_preco' or not exists (select 1 from variacoes v where v.produto_id = p.id and v.preco_centavos > 0))
       and ($3 <> 'estoque_baixo' or exists (select 1 from variacoes v where v.produto_id = p.id and v.ativo and v.preco_centavos > 0 and v.estoque <= 2))
     order by c.ordem, p.ordem, p.nome limit ${LIMITE}`, [filtroCat, termo, filtro]);

  const produtos: ProdutoEditor[] = linhas.filter((l) => l.variacoes?.length).map((l) => ({
    id: l.id, nome: l.nome, categoria: l.categoria, detalhe: l.detalhe, descricao: l.descricao, ativo: l.ativo, foto: l.foto,
    especificacoes: Array.isArray(l.especificacoes) ? l.especificacoes : [],
    variacoes: l.variacoes.map((v) => ({ id: v.id, rotulo: v.rotulo, preco: fmt(v.preco), promo: fmt(v.promo), estoque: v.estoque, ativo: v.ativo })),
  }));

  const href = (c: string | null, s: string, b = termo) => {
    const ps = [c && `cat=${c}`, s && `so=${s}`, b && `q=${encodeURIComponent(b)}`].filter(Boolean).join("&");
    return `/admin/precos${ps ? `?${ps}` : ""}`;
  };
  const voltar = href(filtroCat, filtro);

  return (
    <Pagina titulo="Preços e estoque" sub="Edite aqui e veja ao lado como a peça fica na loja. Só vai para o site quando você salva." ok={ok} erro={erro}>
      <form className={css.linha} style={{ marginBottom: "0.9rem", flexWrap: "nowrap" }}>
        <input name="q" defaultValue={termo} placeholder="Buscar pelo nome…" className={css.input} style={{ maxWidth: 320, minWidth: 0, flex: 1 }} aria-label="Buscar produto" />
        {filtroCat && <input type="hidden" name="cat" value={filtroCat} />}
        {filtro && <input type="hidden" name="so" value={filtro} />}
        <button className={css.botaoSec} type="submit">Buscar</button>
      </form>
      <div className={css.filtros}>
        <Link href={href(null, filtro)} className={`${css.filtro} ${!filtroCat ? css.filtroAtivo : ""}`}>Todas</Link>
        {cats.map((c) => <Link key={c.slug} href={href(c.slug, filtro)} className={`${css.filtro} ${filtroCat === c.slug ? css.filtroAtivo : ""}`}>{c.titulo}</Link>)}
      </div>
      <div className={css.filtros}>
        <Link href={href(filtroCat, "")} className={`${css.filtro} ${!filtro ? css.filtroAtivo : ""}`}>Tudo</Link>
        <Link href={href(filtroCat, "sem_preco")} className={`${css.filtro} ${filtro === "sem_preco" ? css.filtroAtivo : ""}`}>Só sem preço</Link>
        <Link href={href(filtroCat, "estoque_baixo")} className={`${css.filtro} ${filtro === "estoque_baixo" ? css.filtroAtivo : ""}`}>Estoque baixo (2 ou menos)</Link>
      </div>
      {produtos.length === 0 ? <Vazio>Nada para mostrar com esse filtro.</Vazio> : (
        <>
          {linhas.length >= LIMITE && <p className={css.alerta}>Mostrando os {LIMITE} primeiros produtos. Filtre por categoria ou busque pelo nome para ver os outros.</p>}
          <PrecosEditor key={`${filtroCat}-${filtro}-${termo}`} produtos={produtos} voltar={voltar} />
        </>
      )}
      {estoque.itens > 0 && <ZerarEstoque unidades={estoque.unidades} itens={estoque.itens} />}
    </Pagina>
  );
}
