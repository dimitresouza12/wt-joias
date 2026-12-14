import { trocarSenhaAction } from "@/app/admin/acoes";
import { Campo, Cartao, Pagina, css } from "@/components/AdminUI/AdminUI";

export default async function Conta({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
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
    </Pagina>
  );
}
