import { notFound } from "next/navigation";
import { Pagina } from "@/components/AdminUI/AdminUI";
import ProdutoForm, { type ProdutoInicial } from "@/components/ProdutoForm/ProdutoForm";
import { q } from "@/lib/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fmt = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export default async function EditarProduto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ok, erro } = await searchParams;
  if (!UUID.test(id)) notFound();
  const [p] = await q<{ id: string; nome: string; categoria_id: string; detalhe: string; descricao: string; tag_whatsapp: string; ativo: boolean; destaque: boolean; especificacoes: { rotulo: string; valor: string }[] }>(
    "select id, nome, categoria_id, detalhe, descricao, tag_whatsapp, ativo, destaque, especificacoes from produtos where id = $1", [id]);
  if (!p) notFound();
  const [fotos, vars, cats] = await Promise.all([
    q<{ url: string; alt: string }>("select url, alt from produto_fotos where produto_id = $1 order by ordem, id", [id]),
    q<{ id: string; rotulo: string; preco_centavos: number | null; preco_promo_centavos: number | null; estoque: number; peso_g: number | null; ativo: boolean }>(
      "select id, rotulo, preco_centavos, preco_promo_centavos, estoque, peso_g, ativo from variacoes where produto_id = $1 order by ordem, rotulo", [id]),
    q<{ id: string; titulo: string }>("select id, titulo from categorias order by ordem, criado_em"),
  ]);
  const inicial: ProdutoInicial = {
    id: p.id, nome: p.nome, categoriaId: p.categoria_id, detalhe: p.detalhe, descricao: p.descricao, tagWhatsapp: p.tag_whatsapp, ativo: p.ativo, destaque: p.destaque,
    fotos, especificacoes: Array.isArray(p.especificacoes) ? p.especificacoes : [],
    variacoes: vars.map((v) => ({ id: v.id, rotulo: v.rotulo, preco: fmt(v.preco_centavos), promo: fmt(v.preco_promo_centavos), estoque: v.estoque, pesoG: v.peso_g == null ? "" : String(v.peso_g), ativo: v.ativo })),
  };
  return (
    <Pagina titulo={p.nome} sub="Edite os dados e toque em Salvar produto, no fim da página." ok={ok} erro={erro}>
      <ProdutoForm inicial={inicial} categorias={cats} />
    </Pagina>
  );
}
