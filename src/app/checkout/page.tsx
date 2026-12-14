import type { Metadata } from "next";
import Checkout from "@/components/Checkout/Checkout";
import LojaTopo from "@/components/LojaTopo/LojaTopo";
import { CONFIG_PADRAO, getConfig } from "@/lib/config";
import { modoCartao } from "@/lib/mp";

export const metadata: Metadata = { title: "Finalizar compra · WT Joias", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const cfg = await getConfig().catch(() => CONFIG_PADRAO);
  return (
    <>
      <LojaTopo whatsapp={cfg.whatsapp} />
      <Checkout
        retiradaAtiva={cfg.retirada_ativa}
        retiradaEndereco={cfg.retirada_endereco}
        cartaoAtivo={cfg.cartao_ativo && modoCartao() !== "off"}
        parcelasMax={cfg.parcelas_max}
      />
    </>
  );
}
