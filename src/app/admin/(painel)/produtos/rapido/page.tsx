import Link from "next/link";
import { Pagina } from "@/components/AdminUI/AdminUI";
import Icone from "@/components/Icone/Icone";
import ProdutoRapido from "@/components/ProdutoRapido/ProdutoRapido";
import { q } from "@/lib/db";
import styles from "./rapido.module.css";

export default async function CadastroRapido({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; novo?: string }> }) {
  const { ok, erro, novo } = await searchParams;
  const cats = await q<{ id: string; titulo: string }>("select id, titulo from categorias order by ordem, criado_em");
  // A categoria do último produto cadastrado vem selecionada: quem cadastra várias peças seguidas quase sempre repete a categoria.
  const [ultimo] = await q<{ categoria_id: string }>("select categoria_id from produtos order by criado_em desc limit 1");
  const nuevo = novo && /^[0-9a-f-]{36}$/i.test(novo) ? (await q<{ id: string; nome: string }>("select id, nome from produtos where id = $1", [novo]))[0] : null;

  return (
    <Pagina titulo="Novo produto" sub="Tire a foto, dê um nome e um preço. Em meio minuto a peça está na loja." erro={erro}>
      {ok && nuevo && (
        <section className={styles.sucesso} role="status">
          <Icone nome="check" tamanho={26} />
          <div>
            <b>{ok}</b>
            <p>{nuevo.nome}</p>
            <div className={styles.acoes}>
              <Link href={`/admin/produtos/${nuevo.id}`} className={styles.link}>Editar detalhes</Link>
              <Link href="/admin/precos" className={styles.link}>Ajustar estoque</Link>
            </div>
          </div>
        </section>
      )}
      <ProdutoRapido categorias={cats} categoriaPadrao={ultimo?.categoria_id} />
    </Pagina>
  );
}
