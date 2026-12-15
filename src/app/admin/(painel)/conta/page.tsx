import { trocarSenhaAction } from "@/app/admin/acoes";
import Link from "next/link";
import { Campo, Cartao, Pagina, css } from "@/components/AdminUI/AdminUI";
import { requireAdmin } from "@/lib/auth";
import { ehPrincipal } from "@/lib/convites";

export default async function Conta({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const eu = await requireAdmin();
  const principal = await ehPrincipal(eu.id);
  return (
    <Pagina titulo="Minha conta" sub="Troque a sua senha. Depois de trocar, você entra de novo." ok={ok} erro={erro}>
      <Cartao titulo="Trocar senha">
        <form action={trocarSenhaAction} style={{ maxWidth: 420 }}>
          <Campo rotulo="Senha atual"><input name="atual" type="password" autoComplete="current-password" required className={css.input} /></Campo>
          <div className={css.espaco} />
          <Campo rotulo="Nova senha" dica="Pelo menos 10 caracteres."><input name="nova" type="password" autoComplete="new-password" minLength={10} required className={css.input} /></Campo>
          <div className={css.espaco} />
          <Campo rotulo="Repita a nova senha"><input name="confirma" type="password" autoComplete="new-password" minLength={10} required className={css.input} /></Campo>
          <div className={css.espaco} />
          <button type="submit" className={css.botao}>Trocar senha</button>
        </form>
      </Cartao>
      {principal && (
        <>
          <div className={css.espaco} />
          <Cartao titulo="Acessos ao painel">
            <p className={css.nota}>Crie o acesso do cliente, veja quem entra e remova quem não deve mais entrar.</p>
            <div className={css.espaco} />
            <Link href="/admin/acessos" className={css.botaoSec}>Gerenciar acessos</Link>
          </Cartao>
        </>
      )}
    </Pagina>
  );
}
