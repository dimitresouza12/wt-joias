import { cookies } from "next/headers";
import PainelShell from "@/components/PainelShell/PainelShell";
import { requireAdmin } from "@/lib/auth";
import { ehPrincipal } from "@/lib/convites";
import { q } from "@/lib/db";

/** Tudo dentro de (painel) exige login: sem sessão, redireciona para /admin/login. */
export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [principal, [{ aConferir, aEnviar }]] = await Promise.all([
    ehPrincipal(admin.id),
    q<{ aConferir: number; aEnviar: number }>(
      `select (count(*) filter (where status = 'pagamento_informado' and metodo = 'pix'))::int as "aConferir",
              (count(*) filter (where status in ('pago','em_separacao')))::int as "aEnviar" from pedidos`),
  ]);
  const lojaUrl = process.env.SITE_URL ?? "/";
  const tema = (await cookies()).get("wt_painel_tema")?.value === "escuro" ? "escuro" : "claro";
  return <PainelShell email={admin.email} nome={admin.nome} principal={principal} aConferir={aConferir} aEnviar={aEnviar} lojaUrl={lojaUrl} tema={tema}>{children}</PainelShell>;
}
