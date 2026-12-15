import { redirect } from "next/navigation";
import Acessos from "@/components/Acessos/Acessos";
import { Pagina } from "@/components/AdminUI/AdminUI";
import { requireAdmin } from "@/lib/auth";
import { ehPrincipal, listarAcessos, listarConvites } from "@/lib/convites";

/** Quem entra no painel. Só o administrador principal (quem desenvolve) cria o acesso do lojista e supervisiona. */
export default async function AcessosPagina({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const eu = await requireAdmin();
  if (!(await ehPrincipal(eu.id))) redirect("/admin/conta?erro=" + encodeURIComponent("Só o administrador principal mexe nos acessos."));
  const [acessos, convites] = await Promise.all([listarAcessos(), listarConvites()]);
  return (
    <Pagina titulo="Acessos" sub="Quem entra no painel. A loja é do cliente: crie o acesso dele aqui e ele escolhe a própria senha." ok={ok} erro={erro}>
      <Acessos acessos={acessos} convites={convites} euId={eu.id} />
    </Pagina>
  );
}
