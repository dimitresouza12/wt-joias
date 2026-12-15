import type { Metadata } from "next";
import Checkout from "@/components/Checkout/Checkout";
import LojaTopo from "@/components/LojaTopo/LojaTopo";
import { CONFIG_PADRAO, getConfig } from "@/lib/config";
import { configPagamentoPublica } from "@/lib/pagamento";

export const metadata: Metadata = { title: "Finalizar compra · WT Joias", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const cfg = await getConfig().catch(() => CONFIG_PADRAO);
  const pagamento = await configPagamentoPublica().catch(() => ({ pix: false, cartao: null }));
  return (
    <>
      <LojaTopo whatsapp={cfg.whatsapp} />
      <Checkout
        retiradaAtiva={cfg.retirada_ativa}
        retiradaEndereco={cfg.retirada_endereco}
        pix={pagamento.pix}
        cartao={pagamento.cartao}
      />
    </>
  );
}
