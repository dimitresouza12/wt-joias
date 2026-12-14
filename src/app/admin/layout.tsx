import type { Metadata } from "next";
import PainelTema from "@/components/PainelTema/PainelTema";

export const metadata: Metadata = {
  title: "Painel · WT Joias",
  robots: { index: false, follow: false },
};

// O painel muda a toda hora e depende de login: nunca vai para o cache.
export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <PainelTema>{children}</PainelTema>;
}
