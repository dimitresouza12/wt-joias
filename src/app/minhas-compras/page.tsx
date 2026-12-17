import type { Metadata } from "next";
import LojaTopo from "@/components/LojaTopo/LojaTopo";
import MinhasCompras from "@/components/MinhasCompras/MinhasCompras";
import { CONFIG_PADRAO, getConfig } from "@/lib/config";

export const metadata: Metadata = { title: "Minhas compras · WT Joias", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MinhasComprasPage({ searchParams }: { searchParams: Promise<{ pago?: string }> }) {
  const { pago } = await searchParams;
  const cfg = await getConfig().catch(() => CONFIG_PADRAO);
  return (
    <>
      <LojaTopo whatsapp={cfg.whatsapp} voltar="/" voltarRotulo="← Voltar à loja" />
      <MinhasCompras whatsapp={cfg.whatsapp} pago={Number(pago) > 0 ? Math.trunc(Number(pago)) : undefined} />
    </>
  );
}
