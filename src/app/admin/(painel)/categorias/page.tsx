import { excluirCategoriaAction, salvarCategoriaAction } from "@/app/admin/acoes";
import { Campo, Cartao, Pagina, css } from "@/components/AdminUI/AdminUI";
import { q } from "@/lib/db";

type Cat = { id: string; slug: string; titulo: string; eyebrow: string; descricao: string; grupo: string; quantidade_inicial: number; ordem: number; visivel: boolean; produtos: number };

function Formulario({ c }: { c?: Cat }) {
  return (
    <form action={salvarCategoriaAction}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className={css.grade2}>
        <Campo rotulo="Título"><input name="titulo" required maxLength={80} defaultValue={c?.titulo} className={css.input} placeholder="Ex.: CORRENTES 4MM+" /></Campo>
        <Campo rotulo="Chamada pequena" dica="Linha dourada acima do título."><input name="eyebrow" maxLength={80} defaultValue={c?.eyebrow} className={css.input} placeholder="Ex.: Correntes · 4mm ou mais" /></Campo>
      </div>
      <div className={css.espaco} />
      <Campo rotulo="Descrição"><textarea name="descricao" maxLength={400} defaultValue={c?.descricao} className={css.input} /></Campo>
      <div className={css.espaco} />
      <div className={css.grade3}>
        <Campo rotulo="Grupo" dica="Agrupa nas mensagens do WhatsApp (ex.: Correntes)."><input name="grupo" maxLength={40} defaultValue={c?.grupo} className={css.input} /></Campo>
        <Campo rotulo="Peças visíveis antes do “ver mais”"><input name="quantidade_inicial" type="number" min={1} max={100} defaultValue={c?.quantidade_inicial ?? 8} className={css.input} /></Campo>
        <Campo rotulo="Posição" dica="Menor número aparece primeiro."><input name="ordem" type="number" defaultValue={c?.ordem ?? 0} className={css.input} /></Campo>
      </div>
      <label className={css.check}><input type="checkbox" name="visivel" defaultChecked={c ? c.visivel : true} /> Mostrar na loja</label>
      <div className={css.linha}>
        <button className={css.botao} type="submit">{c ? "Salvar" : "Criar categoria"}</button>
      </div>
    </form>
  );
}

export default async function Categorias({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const cats = await q<Cat>(`select c.id, c.slug, c.titulo, c.eyebrow, c.descricao, c.grupo, c.quantidade_inicial, c.ordem, c.visivel,
    (select count(*)::int from produtos p where p.categoria_id = c.id) as produtos from categorias c order by c.ordem, c.criado_em`);
  return (
    <Pagina titulo="Categorias" sub="Os blocos do catálogo na loja, na ordem em que aparecem." ok={ok} erro={erro}>
      <Cartao titulo="Nova categoria" destaque><Formulario /></Cartao>
      {cats.map((c) => (
        <Cartao key={c.id} titulo={`${c.titulo} · ${c.produtos} ${c.produtos === 1 ? "produto" : "produtos"}${c.visivel ? "" : " · oculta"}`}>
          <Formulario c={c} />
          <form action={excluirCategoriaAction} style={{ marginTop: "0.8rem" }}>
            <input type="hidden" name="id" value={c.id} />
            <button className={css.botaoPerigo} type="submit" disabled={c.produtos > 0} title={c.produtos > 0 ? "Só dá para excluir categoria sem produtos" : ""}>Excluir categoria</button>
          </form>
        </Cartao>
      ))}
    </Pagina>
  );
}
