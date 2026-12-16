import type { Metadata } from "next";
import Link from "next/link";
import LegalPagina from "@/components/LegalPagina/LegalPagina";

export const metadata: Metadata = { title: "Termos de compra · WT Joias" };
export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <LegalPagina titulo="Termos de compra" atualizado="novembro de 2026">
      {({ whatsapp, vendedor }) => (
        <>
          {vendedor && <p><b>Vendedor:</b> {vendedor}.</p>}

          <h2>Produtos</h2>
          <p>
            As joias são <b>banhadas a ouro 18k</b>, com acabamento espelhado. As fotos são das peças reais, sem filtro;
            pequenas variações de tom podem ocorrer conforme a tela. Medidas e especificações aparecem na ficha de cada peça.
          </p>

          <h2>Preços e estoque</h2>
          <p>
            Os preços são em reais. Ao fazer o pedido, reservamos as peças. Se o estoque acabar antes da confirmação,
            avisamos e devolvemos o valor integral.
          </p>

          <h2>Pagamento</h2>
          <ul>
            <li>
              <b>Pix:</b> você paga com o QR Code ou o copia e cola e avisa no site. Conferimos o pagamento e confirmamos o pedido,
              o que pode levar algumas horas. O pedido não pago no prazo mostrado na tela de pagamento expira e as peças voltam ao estoque.
            </li>
            <li>
              <b>Cartão de crédito:</b> até 12x, processado pelo Mercado Pago. Eventuais juros do parcelamento são informados
              antes de você concluir o pagamento.
            </li>
          </ul>

          <h2>Entrega</h2>
          <p>
            O prazo é o informado no frete escolhido, contado a partir da confirmação do pagamento e da postagem. Os envios saem
            com seguro e código de rastreio. Em cidades atendidas por entrega local ou retirada, combinamos o horário pelo{" "}
            <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>.
          </p>

          <h2>Trocas, devoluções e arrependimento</h2>
          <p>Veja a página de <Link href="/trocas-e-devolucoes">trocas e devoluções</Link>.</p>

          <h2>Dados pessoais</h2>
          <p>Veja a página de <Link href="/privacidade">privacidade</Link>.</p>
        </>
      )}
    </LegalPagina>
  );
}
