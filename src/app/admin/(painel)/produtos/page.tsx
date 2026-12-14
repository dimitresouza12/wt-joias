import Image from "next/image";
import Link from "next/link";
import { Pagina, Paginacao, Selo, Vazio, css } from "@/components/AdminUI/AdminUI";
import TrocarFoto from "@/components/TrocarFoto/TrocarFoto";
import { q } from "@/lib/db";
import { brl } from "@/lib/util";
import s from "./produtos.module.css";

const POR_PAGINA = 24;

type Linha = { id: string; nome: string; categoria: string; ativo: boolean; foto: string | null; minimo: number | null; maximo: number | null; estoque: number; variacoes: number };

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
  const cats = await q<{ slug: string; titulo: string }>("select slug, titulo from categorias order by ordem, criado_em");
  const filtroCat = cats.find((c) => c.slug === cat)?.slug ?? null;
  const termo = (busca ?? "").replace(/[%_\\]/g, "").trim().slice(0, 60);
  const onde = "($1::text is null or c.slug = $1) and ($2 = '' or p.nome ilike '%' || $2 || '%')";

  const [{ n: total }] = await q<{ n: number }>(`select count(*)::int as n from produtos p join categorias c on c.id = p.categoria_id where ${onde}`, [filtroCat, termo]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pagina = Math.min(Math.max(1, Number.parseInt(pg ?? "1", 10) || 1), paginas);
  const linhas = await q<Linha>(
    `select p.id, p.nome, c.titulo as categoria, p.ativo,
       (select url from produto_fotos f where f.produto_id = p.id order by f.ordem, f.id limit 1) as foto,
       (select min(coalesce(nullif(v.preco_promo_centavos,0), v.preco_centavos)) from variacoes v where v.produto_id = p.id and v.ativo and v.preco_centavos > 0)::int as minimo,
       (select max(v.preco_centavos) from variacoes v where v.produto_id = p.id and v.ativo and v.preco_centavos > 0)::int as maximo,
       (select coalesce(sum(v.estoque),0) from variacoes v where v.produto_id = p.id and v.ativo)::int as estoque,
       (select count(*) from variacoes v where v.produto_id = p.id)::int as variacoes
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
      {linhas.length === 0 ? <Vazio>Nenhum produto encontrado.</Vazio> : (<>
        <ul className={s.cartoes} aria-label="Lista de produtos">
          {linhas.map((l) => (
            <li key={l.id} className={s.cartao}>
              <TrocarFoto produtoId={l.id} nome={l.nome} foto={l.foto} />
              <div className={s.corpo}>
                <Link className={s.nome} href={`/admin/produtos/${l.id}`}>{l.nome}</Link>
                <span className={s.cat}>{l.categoria}</span>
                <div className={s.meta}>
                  <span className={s.preco}>{l.minimo == null ? <Selo>Sob consulta</Selo> : l.minimo === l.maximo ? brl(l.minimo) : `a partir de ${brl(l.minimo)}`}</span>
                  {l.minimo != null && <span>{l.estoque} em estoque</span>}
                  {l.ativo ? (l.minimo != null && l.estoque === 0 ? <Selo tom="vermelho">Esgotado</Selo> : <Selo tom="verde">Na loja</Selo>) : <Selo>Oculto</Selo>}
                </div>
                <div className={s.acoes}>
                  <Link href={`/admin/produtos/${l.id}`} className={s.acao}>Editar</Link>
                  <Link href={`/admin/precos?q=${encodeURIComponent(l.nome)}`} className={`${s.acao} ${s.acaoOuro}`}>Preço e estoque</Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className={`${css.tabelaWrap} ${s.tabelaWide}`} tabIndex={0} role="region" aria-label="Tabela (role para os lados)">
          <table className={css.tabela}>
            <thead><tr><th></th><th>Produto</th><th>Preço</th><th className={css.num}>Estoque</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.id}>
                  <td className={s.colFoto}>{l.foto && <Image src={l.foto} alt="" width={44} height={44} unoptimized className={css.thumb} />}</td>
                  <td><Link className={css.linkLinha} href={`/admin/produtos/${l.id}`}>{l.nome}</Link><br /><small style={{ color: "var(--muted)" }}>{l.categoria}</small></td>
                  <td>{l.minimo == null ? <Selo>Sob consulta</Selo> : l.minimo === l.maximo ? brl(l.minimo) : `${brl(l.minimo)} a ${brl(l.maximo!)}`}</td>
                  <td className={css.num}>{l.minimo == null ? "—" : l.estoque}</td>
                  <td>{l.ativo ? (l.minimo != null && l.estoque === 0 ? <Selo tom="vermelho">Esgotado</Selo> : <Selo tom="verde">Na loja</Selo>) : <Selo>Oculto</Selo>}</td>
                  <td className={css.num}><Link className={css.linkLinha} href={`/admin/precos?q=${encodeURIComponent(l.nome)}`}>Preço e estoque</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginacao pagina={pagina} total={total} porPagina={POR_PAGINA} href={(n) => endereco({ cat: filtroCat, q: termo, pg: n })} />
      </>)}
    </Pagina>
  );
}
