import type { Metadata } from "next";
import LegalPagina from "@/components/LegalPagina/LegalPagina";

export const metadata: Metadata = { title: "Trocas e devoluções · WT Joias" };
export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <LegalPagina titulo="Trocas e devoluções" atualizado="novembro de 2026">
      {({ whatsapp }) => (
        <>
          <h2>Desistência em até 7 dias</h2>
          <p>
            Como a compra é feita pela internet, você pode desistir em até <b>7 dias corridos</b> a partir do recebimento
            (art. 49 do Código de Defesa do Consumidor). Não precisa explicar o motivo.
          </p>
          <ul>
            <li>A peça deve estar sem uso, com a embalagem e os acessórios que acompanharam o envio.</li>
            <li>Avise pelo <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a> dentro do prazo, informando o número do pedido.</li>
            <li>Devolvemos o valor pago, incluindo o frete da ida, e combinamos como a peça volta até nós.</li>
          </ul>

          <h2>Peça com defeito</h2>
          <p>
            Se a peça chegar com defeito ou diferente do anunciado, fale com a gente em até <b>30 dias</b> do recebimento.
            Podemos trocar por outra igual, trocar por outro modelo (com ajuste de valor, se houver) ou devolver o dinheiro,
            conforme você preferir.
          </p>

          <h2>Cuidados que não são defeito</h2>
          <p>
            O banho de ouro 18k pode desgastar com o uso e o contato com perfume, cloro, suor excessivo e produtos de limpeza.
            Esse desgaste normal não é defeito de fabricação. Guarde a peça separada das outras e limpe com pano macio.
          </p>

          <h2>Como o dinheiro volta</h2>
          <ul>
            <li><b>Pix:</b> devolvemos por Pix, para a conta de origem, em até 5 dias úteis depois de recebermos a peça.</li>
            <li><b>Cartão:</b> pedimos o estorno ao Mercado Pago. O valor aparece na fatura em até duas faturas, conforme a operadora do cartão.</li>
          </ul>

          <h2>Pedido não recebido</h2>
          <p>
            Se o prazo de entrega passar, fale com a gente pelo WhatsApp que acompanhamos o envio com a transportadora.
            Todos os envios saem com seguro e código de rastreio.
          </p>
        </>
      )}
    </LegalPagina>
  );
}
