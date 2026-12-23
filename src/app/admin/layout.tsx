import type { Metadata } from "next";
import { cookies } from "next/headers";
import PainelTema from "@/components/PainelTema/PainelTema";

export const metadata: Metadata = {
  title: "Painel · WT Joias",
  robots: { index: false, follow: false },
};

// O painel muda a toda hora e depende de login: nunca vai para o cache.
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // O modo escolhido fica num cookie para a página já chegar do servidor no tema certo (sem piscar).
  const tema = (await cookies()).get("wt_painel_tema")?.value === "escuro" ? "escuro" : "claro";
  return <PainelTema tema={tema}>{children}</PainelTema>;
}
