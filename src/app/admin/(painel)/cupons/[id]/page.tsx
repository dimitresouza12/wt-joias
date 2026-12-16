import { notFound } from "next/navigation";
import { Pagina } from "@/components/AdminUI/AdminUI";
import ApagarCupom from "@/components/ApagarCupom/ApagarCupom";
import CupomForm from "@/components/CupomForm/CupomForm";
import { q } from "@/lib/db";
import { listarPecas } from "../pecas";

const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export default async function EditarCupom({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [c] = await q<{ codigo: string; tipo: "porcentagem" | "valor"; valor: number; todas: boolean; minimo_centavos: number; usos_max: number | null; validade: string | null; ativo: boolean }>(
    "select codigo, tipo, valor, todas, minimo_centavos, usos_max, to_char(valido_ate, 'YYYY-MM-DD') as validade, ativo from cupons where id = $1", [id]);
  if (!c) notFound();
  const produtos = await q<{ produto_id: string }>("select produto_id from cupom_produtos where cupom_id = $1", [id]);
  return (
    <Pagina titulo={`Cupom ${c.codigo}`}>
      <CupomForm pecas={await listarPecas()} cupom={{
        id, codigo: c.codigo, tipo: c.tipo, valor: c.tipo === "valor" ? reais(c.valor) : String(c.valor), todas: c.todas,
        minimo: c.minimo_centavos ? reais(c.minimo_centavos) : "", usos: c.usos_max ? String(c.usos_max) : "", validade: c.validade ?? "", ativo: c.ativo,
        produtos: produtos.map((p) => p.produto_id),
      }} />
      <ApagarCupom id={id} codigo={c.codigo} />
    </Pagina>
  );
}
