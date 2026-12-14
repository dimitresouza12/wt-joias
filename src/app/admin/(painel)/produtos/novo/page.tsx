import { Pagina } from "@/components/AdminUI/AdminUI";
import ProdutoForm, { type ProdutoInicial } from "@/components/ProdutoForm/ProdutoForm";
import { q } from "@/lib/db";

export default async function NovoProduto({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const cats = await q<{ id: string; titulo: string }>("select id, titulo from categorias order by ordem, criado_em");
  const inicial: ProdutoInicial = {
    nome: "", categoriaId: cats[0]?.id ?? "", detalhe: "Banhada a ouro 18k", descricao: "", tagWhatsapp: "", ativo: true, destaque: false,
    fotos: [], especificacoes: [], variacoes: [{ rotulo: "Único", preco: "", promo: "", estoque: 0, pesoG: "", ativo: true }],
  };
  return (
    <Pagina titulo="Novo produto" sub="Preencha, envie as fotos e salve." erro={erro}>
      <ProdutoForm inicial={inicial} categorias={cats} />
    </Pagina>
  );
}
