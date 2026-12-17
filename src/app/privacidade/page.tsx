import type { Metadata } from "next";
import LegalPagina from "@/components/LegalPagina/LegalPagina";

export const metadata: Metadata = { title: "Privacidade · WT Joias" };
export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <LegalPagina titulo="Privacidade" atualizado="novembro de 2026">
      {({ whatsapp, vendedor }) => (
        <>
          <p>
            Esta página explica quais dados pessoais a WT Joias usa quando você compra pelo site e por quê, em linguagem simples,
            conforme a Lei Geral de Proteção de Dados (LGPD).
          </p>
          {vendedor && <p><b>Quem é responsável pelos dados:</b> {vendedor}.</p>}

          <h2>Dados que pedimos</h2>
          <ul>
            <li>Nome completo, CPF, e-mail e WhatsApp.</li>
            <li>Endereço de entrega (quando o pedido é enviado).</li>
            <li>No Pix, o comprovante, se você escolher enviá-lo.</li>
          </ul>

          <h2>Para que usamos</h2>
          <ul>
            <li>Processar e entregar o seu pedido, e emitir o envio (a transportadora exige o CPF do destinatário).</li>
            <li>Confirmar o pagamento e emitir o estorno, se necessário.</li>
            <li>Falar com você sobre o pedido, por e-mail e WhatsApp.</li>
            <li>Cumprir obrigações legais.</li>
          </ul>

          <h2>Com quem compartilhamos</h2>
          <ul>
            <li>Transportadora e plataforma de frete (SuperFrete e Correios), com nome, endereço, CPF e telefone, só para entregar.</li>
            <li>Mercado Pago, nos pagamentos com cartão. Os dados do cartão são digitados direto no ambiente deles e não passam pelo nosso servidor.</li>
            <li>Nunca vendemos os seus dados nem os usamos para propaganda de terceiros.</li>
          </ul>

          <h2>Por quanto tempo guardamos</h2>
          <p>
            Guardamos os dados do pedido pelo tempo exigido pela lei para fins fiscais e de defesa do consumidor.
            Depois disso, eles são apagados ou anonimizados.
          </p>

          <h2>Seus direitos</h2>
          <p>
            Você pode pedir acesso, correção ou exclusão dos seus dados, e saber com quem foram compartilhados.
            Fale com a gente pelo <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>.
          </p>

          <h2>Cookies e armazenamento</h2>
          <p>
            Guardamos no seu aparelho apenas o conteúdo da sua sacola, para ela não se perder ao recarregar a página, e o
            endereço dos seus pedidos, para aparecerem em “Minhas compras”.
            Não usamos cookies de propaganda.
          </p>
        </>
      )}
    </LegalPagina>
  );
}
