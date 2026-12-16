import { q } from "./db";
import { categoriasIniciais } from "@/data/catalogo-inicial";
import { cotarPeca } from "./util";

/** Formato do catálogo que vai para a vitrine (o que o navegador precisa, nada de dado interno). */
export type Especificacao = { rotulo: string; valor: string };
export type VariacaoVitrine = {
  id: string;
  rotulo: string;
  precoCentavos: number;          // preço efetivo (promoção, se houver)
  precoOriginalCentavos: number | null; // preço cheio quando há promoção
  estoque: number;
};
export type PecaVitrine = {
  id: string;
  slug: string;
  src: string;                    // primeira foto
  images: string[];
  alt: string;
  name: string;
  detail: string;
  descricao: string;
  especificacoes: Especificacao[];
  ctaHref: string;                // WhatsApp "quero saber o valor"
  variacoes: VariacaoVitrine[];   // só as que têm preço e estão ativas
  aVenda: boolean;                // tem pelo menos uma variação com preço
  esgotado: boolean;              // à venda, mas sem estoque
  aPartirDeCentavos: number | null;
};
export type CategoriaVitrine = {
  id: string;                     // slug, usado como âncora (#catalogo-...)
  eyebrow: string;
  title: string;
  description: string;
  group?: string;
  pecas: PecaVitrine[];
  initialCount: number;
};

type LinhaCat = { id: string; slug: string; titulo: string; eyebrow: string; descricao: string; grupo: string; quantidade_inicial: number };
type LinhaProd = { id: string; categoria_id: string; slug: string; nome: string; detalhe: string; descricao: string; tag_whatsapp: string; especificacoes: unknown };
type LinhaFoto = { produto_id: string; url: string; alt: string };
type LinhaVar = { id: string; produto_id: string; rotulo: string; preco_centavos: number | null; preco_promo_centavos: number | null; estoque: number };

function especs(v: unknown): Especificacao[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
    .map((e) => ({ rotulo: String(e.rotulo ?? "").slice(0, 60), valor: String(e.valor ?? "").slice(0, 200) }))
    .filter((e) => e.rotulo && e.valor);
}

export async function getVitrine(whatsapp: string): Promise<CategoriaVitrine[]> {
  const cats = await q<LinhaCat>("select id, slug, titulo, eyebrow, descricao, grupo, quantidade_inicial from categorias where visivel order by ordem, criado_em");
  if (!cats.length) return [];
  const prods = await q<LinhaProd>(
    "select id, categoria_id, slug, nome, detalhe, descricao, tag_whatsapp, especificacoes from produtos where ativo and categoria_id = any($1) order by ordem, criado_em",
    [cats.map((c) => c.id)]);
  const ids = prods.map((p) => p.id);
  const [fotos, vars] = ids.length
    ? await Promise.all([
        q<LinhaFoto>("select produto_id, url, alt from produto_fotos where produto_id = any($1) order by ordem, id", [ids]),
        q<LinhaVar>("select id, produto_id, rotulo, preco_centavos, preco_promo_centavos, estoque from variacoes where ativo and produto_id = any($1) order by ordem, rotulo", [ids]),
      ])
    : [[], []];

  const fotosPor = new Map<string, LinhaFoto[]>();
  for (const f of fotos) (fotosPor.get(f.produto_id) ?? fotosPor.set(f.produto_id, []).get(f.produto_id)!).push(f);
  const varsPor = new Map<string, LinhaVar[]>();
  for (const v of vars) (varsPor.get(v.produto_id) ?? varsPor.set(v.produto_id, []).get(v.produto_id)!).push(v);

  return cats.map((c): CategoriaVitrine => ({
    id: c.slug,
    eyebrow: c.eyebrow,
    title: c.titulo,
    description: c.descricao,
    group: c.grupo || undefined,
    initialCount: c.quantidade_inicial,
    pecas: prods.filter((p) => p.categoria_id === c.id).map((p): PecaVitrine => {
      const fs = fotosPor.get(p.id) ?? [];
      const variacoes: VariacaoVitrine[] = (varsPor.get(p.id) ?? [])
        .filter((v) => v.preco_centavos != null && v.preco_centavos > 0)
        .map((v) => {
          const promo = v.preco_promo_centavos != null && v.preco_promo_centavos > 0 && v.preco_promo_centavos < v.preco_centavos! ? v.preco_promo_centavos : null;
          return { id: v.id, rotulo: v.rotulo, precoCentavos: promo ?? v.preco_centavos!, precoOriginalCentavos: promo ? v.preco_centavos! : null, estoque: v.estoque };
        });
      const aVenda = variacoes.length > 0;
      return {
        id: p.id,
        slug: p.slug,
        src: fs[0]?.url ?? "/logo.png",
        images: fs.length ? fs.map((f) => f.url) : ["/logo.png"],
        alt: fs[0]?.alt || `${p.nome} banhada a ouro 18k`,
        name: p.nome,
        detail: p.detalhe,
        descricao: p.descricao,
        especificacoes: especs(p.especificacoes),
        ctaHref: cotarPeca(whatsapp, p.nome, p.tag_whatsapp),
        variacoes,
        aVenda,
        esgotado: aVenda && variacoes.every((v) => v.estoque <= 0),
        aPartirDeCentavos: aVenda ? Math.min(...variacoes.map((v) => v.precoCentavos)) : null,
      };
    }),
  })).filter((c) => c.pecas.length > 0); // categoria sem peça não aparece na loja
}

/** Se o banco estiver fora do ar, o site continua mostrando o catálogo de partida (sem preço, só WhatsApp). */
export function vitrineDeReserva(): CategoriaVitrine[] {
  return categoriasIniciais.map((c) => ({
    id: c.id,
    eyebrow: c.eyebrow,
    title: c.title,
    description: c.description,
    group: c.group,
    initialCount: c.initialCount ?? 8,
    pecas: c.pecas.map((p, i) => ({
      id: `reserva-${c.id}-${i}`,
      slug: "",
      src: p.src,
      images: p.images?.length ? p.images : [p.src],
      alt: p.alt,
      name: p.name,
      detail: p.detail ?? "Banhada a ouro 18k",
      descricao: "",
      especificacoes: [],
      ctaHref: p.ctaHref,
      variacoes: [],
      aVenda: false,
      esgotado: false,
      aPartirDeCentavos: null,
    })),
  }));
}

export async function getPecaPorSlug(slug: string, whatsapp: string): Promise<{ peca: PecaVitrine; categoria: string } | null> {
  const [p] = await q<{ categoria_slug: string }>(
    "select c.slug as categoria_slug from produtos p join categorias c on c.id = p.categoria_id where p.slug = $1 and p.ativo and c.visivel", [slug]);
  if (!p) return null;
  const vit = await getVitrine(whatsapp);
  for (const c of vit) {
    const peca = c.pecas.find((x) => x.slug === slug);
    if (peca) return { peca, categoria: c.title };
  }
  return null;
}
