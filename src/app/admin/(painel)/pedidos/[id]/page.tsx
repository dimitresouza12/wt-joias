import Link from "next/link";
import { notFound } from "next/navigation";
import { Cartao, Pagina, Selo, css, dataHora, tomStatus } from "@/components/AdminUI/AdminUI";
import PedidoDetalhe from "@/components/PedidoDetalhe/PedidoDetalhe";
import { carregarPedidoAdmin } from "@/lib/pedido-admin";

export default async function PedidoPagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await carregarPedidoAdmin(id);
  if (!p) notFound();
  return (
    <Pagina titulo={`Pedido #${p.numero}`} sub={`${dataHora(p.criadoEm)} · ${p.metodo === "pix" ? "Pix" : `Cartão em ${p.parcelas}x`}`}
      acoes={<><Selo tom={tomStatus(p.status)}>{p.rotulo}</Selo><Link href="/admin/pedidos" className={css.botaoSec}>← Pedidos</Link></>}>
      <Cartao><PedidoDetalhe key={p.id} inicial={p} /></Cartao>
    </Pagina>
  );
}
