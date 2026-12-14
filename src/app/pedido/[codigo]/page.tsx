import type { Metadata } from "next";
import LojaTopo from "@/components/LojaTopo/LojaTopo";
import PedidoPagamento from "@/components/PedidoPagamento/PedidoPagamento";
import { CONFIG_PADRAO, getConfig } from "@/lib/config";

export const metadata: Metadata = { title: "Seu pedido · WT Joias", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function PedidoPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const cfg = await getConfig().catch(() => CONFIG_PADRAO);
  return (
    <>
      <LojaTopo whatsapp={cfg.whatsapp} voltar="/" voltarRotulo="← Voltar à loja" />
      <PedidoPagamento codigo={codigo} whatsapp={cfg.whatsapp} />
    </>
  );
}
