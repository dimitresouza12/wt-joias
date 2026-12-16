// Popula o banco na primeira vez com as 9 categorias e 101 peças que o site tinha fixas no código.
// Todas entram SEM PREÇO ("sob consulta") e com estoque 0: o lojista coloca preço e estoque pelo painel.
// Também cria o administrador (ADMIN_EMAIL / ADMIN_PASSWORD) e dados iniciais da loja (SEED_*), quando definidos.
// Uso: npm run db:seed        (só roda se o catálogo estiver vazio)
import pg from "pg";
import bcrypt from "bcryptjs";
import { categoriasIniciais } from "../src/data/catalogo-inicial.ts";

const ADMIN_URL = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5434/wtjoias";

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export async function seedCatalogo(): Promise<{ categorias: number; produtos: number } | null> {
  const c = new pg.Client({ connectionString: ADMIN_URL });
  await c.connect();
  try {
    // A importação acontece uma vez só: se o lojista apagar tudo no painel, uma nova implantação não traz as peças de volta.
    const marcar = () => c.query("insert into config (chave, valor) values ('catalogo_importado', 'true'::jsonb) on conflict (chave) do nothing");
    if ((await c.query("select 1 from config where chave = 'catalogo_importado'")).rowCount) return null;
    const { rows } = await c.query("select count(*)::int as n from categorias");
    if (rows[0].n > 0) { await marcar(); return null; }

    await c.query("begin");
    let produtos = 0;
    const usados = new Set<string>();
    for (const [ci, cat] of categoriasIniciais.entries()) {
      const { rows: [{ id: catId }] } = await c.query(
        `insert into categorias (slug, titulo, eyebrow, descricao, grupo, quantidade_inicial, ordem)
         values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [cat.id, cat.title, cat.eyebrow, cat.description, cat.group ?? "", cat.initialCount ?? 8, ci],
      );
      for (const [pi, p] of cat.pecas.entries()) {
        let slug = `${slugify(p.name)}-${cat.id.replace(/^catalogo-/, "")}`;
        for (let n = 2; usados.has(slug); n++) slug = `${slugify(p.name)}-${cat.id.replace(/^catalogo-/, "")}-${n}`;
        usados.add(slug);
        const tag = /#Quero\w+/.exec(decodeURIComponent(p.ctaHref))?.[0] ?? "";
        const { rows: [{ id: prodId }] } = await c.query(
          `insert into produtos (categoria_id, slug, nome, detalhe, tag_whatsapp, ordem) values ($1,$2,$3,$4,$5,$6) returning id`,
          [catId, slug, p.name, p.detail ?? "Banhada a ouro 18k", tag, pi],
        );
        const fotos = p.images?.length ? p.images : [p.src];
        for (const [fi, url] of fotos.entries()) {
          await c.query("insert into produto_fotos (produto_id, url, alt, ordem) values ($1,$2,$3,$4)", [prodId, url, p.alt, fi]);
        }
        await c.query("insert into variacoes (produto_id, rotulo, estoque, ordem) values ($1,'Único',0,0)", [prodId]);
        produtos++;
      }
    }

    const e = process.env;
    const inicial: Record<string, unknown> = {};
    if (e.SEED_PIX_CHAVE) inicial.pix_chave = e.SEED_PIX_CHAVE;
    if (e.SEED_VENDEDOR_CPF) inicial.vendedor_documento = e.SEED_VENDEDOR_CPF;
    if (e.SEED_EMAIL_PEDIDOS) inicial.email_pedidos = e.SEED_EMAIL_PEDIDOS;
    for (const [k, v] of Object.entries(inicial)) {
      await c.query("insert into config (chave, valor) values ($1,$2::jsonb) on conflict (chave) do nothing", [k, JSON.stringify(v)]);
    }
    await marcar();
    await c.query("commit");
    return { categorias: categoriasIniciais.length, produtos };
  } catch (err) {
    await c.query("rollback").catch(() => {});
    throw err;
  } finally {
    await c.end();
  }
}

/** Cria (ou troca a senha de) um administrador. Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run admin:criar */
export async function criarAdmin(email: string, senha: string, nome = "Administrador") {
  if (senha.length < 10) throw new Error("A senha precisa ter pelo menos 10 caracteres.");
  const c = new pg.Client({ connectionString: ADMIN_URL });
  await c.connect();
  try {
    const hash = await bcrypt.hash(senha, 12);
    await c.query(
      `insert into admins (email, nome, senha_hash) values (lower($1),$2,$3)
       on conflict (email) do update set senha_hash = excluded.senha_hash, senha_alterada_em = now()`,
      [email.trim(), nome, hash],
    );
  } finally {
    await c.end();
  }
}

if (process.argv[1]?.endsWith("seed-catalogo.mts")) {
  const r = await seedCatalogo();
  console.log(r ? `Catálogo criado: ${r.categorias} categorias e ${r.produtos} peças.` : "O catálogo já tem dados, nada a fazer.");
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    await criarAdmin(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
    console.log(`Administrador ${process.env.ADMIN_EMAIL.toLowerCase()} pronto.`);
  }
}
