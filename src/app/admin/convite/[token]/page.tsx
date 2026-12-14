import type { Metadata } from "next";
import { Cartao, Pagina, css } from "@/components/AdminUI/AdminUI";
import ConviteAceitar from "@/components/ConviteAceitar/ConviteAceitar";
import { buscarConvite } from "@/lib/convites";

export const metadata: Metadata = { title: "Criar conta · WT Joias", referrer: "no-referrer" };

export default async function Convite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const convite = await buscarConvite(token);
  return (
    <main style={{ maxWidth: 440, margin: "0 auto", padding: "2rem 1rem" }}>
      <Pagina titulo="Criar sua conta" sub="Painel da WT Joias">
        <Cartao>
          {convite
            ? <ConviteAceitar token={token} email={convite.email} />
            : <p className={css.nota}>Este convite expirou ou já foi usado. Peça um novo link a quem te convidou.</p>}
        </Cartao>
      </Pagina>
    </main>
  );
}
