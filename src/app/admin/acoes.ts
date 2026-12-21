"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { confirmarSenha, entrar, requireAdmin, sair, trocarSenha } from "@/lib/auth";
import { CONFIG_PADRAO, getConfig, salvarConfig } from "@/lib/config";
import { q, tx } from "@/lib/db";
import { aceitarConvite, buscarConvite, cancelarConvite, criarConvite, ehPrincipal, removerAcesso } from "@/lib/convites";
import { podeTentar } from "@/lib/limite";
import { apagarFotoProduto } from "@/lib/arquivos";
import { ErroPedido } from "@/lib/pedidos";
import { emailConfigurado, enviarEmail } from "@/lib/email";
import { cepValido, emailValido, parseReais, slugify, soDigitos, parsePromo, temValor } from "@/lib/util";
import { normalizarChave, type TipoChave } from "@/lib/pix";

/** Volta para a página com uma mensagem na URL (?ok= ou ?erro=). */
function voltar(caminho: string, tipo: "ok" | "erro", msg: string): never {
  revalidatePath("/admin", "layout"); // o painel guarda telas por poucos segundos: depois de qualquer ação, tudo se renova
  const sep = caminho.includes("?") ? "&" : "?";
  redirect(`${caminho}${sep}${tipo}=${encodeURIComponent(msg)}`);
}
const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const atualizarVitrine = () => { revalidatePath("/"); revalidatePath("/produto/[slug]", "page"); };

/* ── Login ──────────────────────────────────────────────────────────────────────────────────────────────── */

export async function entrarAction(_: { erro?: string } | null, f: FormData): Promise<{ erro?: string }> {
  const h = await headers();
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconhecido";
  const r = await entrar(texto(f, "email"), String(f.get("senha") ?? ""), ip);
  if (!r.ok) return { erro: r.erro };
  redirect("/admin");
}

export async function sairAction() {
  await sair();
  redirect("/admin/login");
}

export async function trocarSenhaAction(f: FormData) {
  const a = await requireAdmin();
  const nova = String(f.get("nova") ?? "");
  if (nova !== String(f.get("confirma") ?? "")) voltar("/admin/conta", "erro", "A confirmação não é igual à nova senha.");
  const r = await trocarSenha(a.id, String(f.get("atual") ?? ""), nova);
  if (!r.ok) voltar("/admin/conta", "erro", r.erro);
  await sair();
  redirect("/admin/login?ok=" + encodeURIComponent("Senha trocada. Entre de novo."));
}

/* ── Acessos ────────────────────────────────────────────────────────────────────────────────────────────── */

async function exigirPrincipal() {
  const a = await requireAdmin();
  if (!(await ehPrincipal(a.id))) voltar("/admin/conta", "erro", "Só o administrador principal pode mexer nos acessos.");
  return a;
}

export async function convidarAction(_: unknown, f: FormData): Promise<{ erro?: string; link?: string; email?: string }> {
  const a = await exigirPrincipal();
  const email = texto(f, "email").toLowerCase().slice(0, 160);
  if (!emailValido(email)) return { erro: "Digite um e-mail válido." };
  if (!(await confirmarSenha(a.id, String(f.get("senha") ?? "")))) return { erro: "A sua senha não confere." };
  const token = await criarConvite(email, a.id);
  if (!token) return { erro: "Esse e-mail já tem acesso ao painel." };
  const h = await headers();
  const base = (process.env.PAINEL_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`).replace(/\/$/, "");
  revalidatePath("/admin/acessos");
  return { link: `${base}/admin/convite/${token}`, email };
}

export async function cancelarConviteAction(f: FormData) {
  await exigirPrincipal();
  await cancelarConvite(texto(f, "email"));
  voltar("/admin/acessos", "ok", "Convite cancelado.");
}

export async function removerAcessoAction(f: FormData) {
  const a = await exigirPrincipal();
  const id = texto(f, "id");
  if (id === a.id) voltar("/admin/acessos", "erro", "Você não pode remover o seu próprio acesso.");
  await removerAcesso(id);
  voltar("/admin/acessos", "ok", "Acesso removido.");
}

/** Pública (como o login): quem abre o link do convite ainda não tem conta. */
export async function aceitarConviteAction(_: unknown, f: FormData): Promise<{ erro?: string }> {
  const h = await headers();
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconhecido";
  if (!podeTentar(`convite:${ip}`, 10, 15 * 60_000)) return { erro: "Muitas tentativas. Espere 15 minutos." };
  const token = texto(f, "token");
  const nome = texto(f, "nome").slice(0, 60);
  const senha = String(f.get("nova") ?? "");
  if (nome.length < 2) return { erro: "Digite o seu nome." };
  if (senha.length < 10) return { erro: "A senha precisa ter pelo menos 10 caracteres." };
  if (senha !== String(f.get("confirma") ?? "")) return { erro: "A confirmação não é igual à senha." };
  const email = (await buscarConvite(token)) && (await aceitarConvite(token, nome, senha));
  if (!email) return { erro: "Este convite expirou ou já foi usado. Peça um novo link." };
  const r = await entrar(email, senha, ip);
  if (!r.ok) redirect("/admin/login?ok=" + encodeURIComponent("Conta criada. Entre com a sua senha."));
  redirect("/admin");
}

/* ── Categorias ─────────────────────────────────────────────────────────────────────────────────────────── */

export async function salvarCategoriaAction(f: FormData) {
  await requireAdmin();
  const id = texto(f, "id");
  const titulo = texto(f, "titulo").slice(0, 80);
  if (!titulo) voltar("/admin/categorias", "erro", "Dê um título para a categoria.");
  const valores = [titulo, texto(f, "eyebrow").slice(0, 80), texto(f, "descricao").slice(0, 400), texto(f, "grupo").slice(0, 40),
    Math.min(100, Math.max(1, Number(f.get("quantidade_inicial")) || 8)), Number(f.get("ordem")) || 0, f.get("visivel") === "on"];
  if (id) {
    await q("update categorias set titulo=$2, eyebrow=$3, descricao=$4, grupo=$5, quantidade_inicial=$6, ordem=$7, visivel=$8 where id=$1", [id, ...valores]);
  } else {
    let slug = `catalogo-${slugify(titulo)}`;
    for (let n = 2; (await q("select 1 from categorias where slug = $1", [slug])).length; n++) slug = `catalogo-${slugify(titulo)}-${n}`;
    await q("insert into categorias (slug, titulo, eyebrow, descricao, grupo, quantidade_inicial, ordem, visivel) values ($1,$2,$3,$4,$5,$6,$7,$8)", [slug, ...valores]);
  }
  atualizarVitrine();
  voltar("/admin/categorias", "ok", "Categoria salva.");
}

export async function excluirCategoriaAction(f: FormData) {
  await requireAdmin();
  const id = texto(f, "id");
  const [{ n }] = await q<{ n: number }>("select count(*)::int as n from produtos where categoria_id = $1", [id]);
  if (n > 0) voltar("/admin/categorias", "erro", "Mova ou exclua os produtos desta categoria antes de excluí-la.");
  await q("delete from categorias where id = $1", [id]);
  atualizarVitrine();
  voltar("/admin/categorias", "ok", "Categoria excluída.");
}

/** Apaga do disco só as fotos enviadas que nenhuma peça usa mais (a cópia de um produto aproveita os mesmos arquivos). */
async function apagarSemUso(urls: string[]) {
  if (!urls.length) return;
  const emUso = new Set((await q<{ url: string }>("select url from produto_fotos where url = any($1)", [urls])).map((r) => r.url));
  for (const url of new Set(urls)) if (!emUso.has(url)) await apagarFotoProduto(url);
}

/* ── Produtos ───────────────────────────────────────────────────────────────────────────────────────────── */

const dinheiroOpc = z.string().max(20).transform((s, ctx) => {
  if (!s.trim()) return null;
  const v = parseReais(s);
  if (v === null) { ctx.addIssue({ code: "custom", message: `Valor inválido: “${s}”` }); return z.NEVER; }
  return v;
});

const Produto = z.object({
  id: z.string().uuid().optional(),
  nome: z.string().trim().min(2, "Dê um nome ao produto.").max(120),
  categoriaId: z.string().uuid("Escolha a categoria."),
  detalhe: z.string().trim().max(120),
  descricao: z.string().trim().max(2000),
  tagWhatsapp: z.string().trim().max(40),
  ativo: z.boolean(),
  destaque: z.boolean(),
  fotos: z.array(z.object({ url: z.string().max(300).regex(/^(\/api\/fotos\/[a-f0-9]{16}|\/[A-Za-z0-9._\-/]+)$/, "Foto inválida."), alt: z.string().trim().max(160) })).max(12),
  especificacoes: z.array(z.object({ rotulo: z.string().trim().max(60), valor: z.string().trim().max(200) })).max(20),
  variacoes: z.array(z.object({
    id: z.string().uuid().optional(),
    rotulo: z.string().trim().min(1, "Toda variação precisa de um nome (ex.: 60 cm).").max(40),
    preco: dinheiroOpc, promo: z.string().max(20),
    estoque: z.coerce.number().int().min(0).max(100000),
    pesoG: z.union([z.literal(""), z.coerce.number().int().min(0).max(5000)]).transform((v) => (v === "" ? null : v)),
    ativo: z.boolean(),
  }).transform((v, ctx) => {
    if (!temValor(v.promo)) return { ...v, promo: null };
    const promo = parsePromo(v.promo, v.preco);
    if (promo === null) { ctx.addIssue({ code: "custom", message: `Promoção inválida em “${v.rotulo}”. Informe o preço e um desconto menor que 100%.` }); return z.NEVER; }
    return { ...v, promo };
  })).min(1, "Cadastre pelo menos uma variação (pode ser “Único”).").max(30),
});

export async function salvarProdutoAction(f: FormData) {
  await requireAdmin();
  let dados: z.infer<typeof Produto>;
  const bruto = String(f.get("dados") ?? "");
  const destino = texto(f, "voltar") || "/admin/produtos";
  try {
    const r = Produto.safeParse(JSON.parse(bruto));
    if (!r.success) voltar(destino, "erro", r.error.issues[0].message);
    dados = r.data;
  } catch (e) {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
    if (typeof e === "object" && e && "digest" in e) throw e;
    voltar(destino, "erro", "Não consegui ler o formulário. Recarregue a página.");
  }
  for (const v of dados.variacoes) {
    if (v.promo != null && v.preco != null && v.promo >= v.preco) voltar(destino, "erro", `Em “${v.rotulo}”, o preço promocional precisa ser menor que o preço.`);
    if (v.promo != null && v.preco == null) voltar(destino, "erro", `Em “${v.rotulo}”, informe o preço normal antes do promocional.`);
  }

  const fotosAntigas: string[] = [];
  const id = await tx(async (c) => {
    let pid = dados.id;
    if (pid) {
      const { rowCount } = await c.query(
        `update produtos set categoria_id=$2, nome=$3, detalhe=$4, descricao=$5, tag_whatsapp=$6, especificacoes=$7::jsonb, ativo=$8, destaque=$9, atualizado_em=now() where id=$1`,
        [pid, dados.categoriaId, dados.nome, dados.detalhe, dados.descricao, dados.tagWhatsapp, JSON.stringify(dados.especificacoes.filter((e) => e.rotulo && e.valor)), dados.ativo, dados.destaque]);
      if (!rowCount) throw new ErroPedido("Produto não encontrado.", 404);
      const { rows } = await c.query("select url from produto_fotos where produto_id = $1", [pid]);
      fotosAntigas.push(...rows.map((r) => r.url as string));
      await c.query("delete from produto_fotos where produto_id = $1", [pid]);
    } else {
      let slug = slugify(dados.nome);
      for (let n = 2; (await c.query("select 1 from produtos where slug = $1", [slug])).rowCount; n++) slug = `${slugify(dados.nome)}-${n}`;
      const { rows: [{ ordem }] } = await c.query("select coalesce(max(ordem),-1)+1 as ordem from produtos where categoria_id = $1", [dados.categoriaId]);
      const { rows: [r] } = await c.query(
        `insert into produtos (categoria_id, slug, nome, detalhe, descricao, tag_whatsapp, especificacoes, ativo, destaque, ordem)
         values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10) returning id`,
        [dados.categoriaId, slug, dados.nome, dados.detalhe, dados.descricao, dados.tagWhatsapp, JSON.stringify(dados.especificacoes.filter((e) => e.rotulo && e.valor)), dados.ativo, dados.destaque, ordem]);
      pid = r.id as string;
    }
    for (const [i, ft] of dados.fotos.entries()) {
      await c.query("insert into produto_fotos (produto_id, url, alt, ordem) values ($1,$2,$3,$4)", [pid, ft.url, ft.alt, i]);
    }
    // Variações: atualiza as que já existem, cria as novas e remove as que saíram (o histórico de pedidos guarda uma cópia).
    const mantidas = dados.variacoes.filter((v) => v.id).map((v) => v.id!);
    await c.query("delete from variacoes where produto_id = $1 and not (id = any($2::uuid[]))", [pid, mantidas]);
    for (const [i, v] of dados.variacoes.entries()) {
      if (v.id) {
        await c.query(
          `update variacoes set rotulo=$3, preco_centavos=$4, preco_promo_centavos=$5, estoque=$6, peso_g=$7, ativo=$8, ordem=$9 where id=$1 and produto_id=$2`,
          [v.id, pid, v.rotulo, v.preco, v.promo, v.estoque, v.pesoG, v.ativo, i]);
      } else {
        await c.query(
          `insert into variacoes (produto_id, rotulo, preco_centavos, preco_promo_centavos, estoque, peso_g, ativo, ordem) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [pid, v.rotulo, v.preco, v.promo, v.estoque, v.pesoG, v.ativo, i]);
      }
    }
    return pid!;
  }).catch((e) => {
    if (e instanceof ErroPedido) voltar(destino, "erro", e.message);
    throw e;
  });

  // Fotos que saíram do produto e eram uploads do painel podem ser apagadas do disco.
  const novas = new Set(dados.fotos.map((x) => x.url));
  await apagarSemUso(fotosAntigas.filter((url) => !novas.has(url)));
  atualizarVitrine();
  if (texto(f, "depois") === "rapido") voltar(`/admin/produtos/rapido?novo=${id}`, "ok", "Produto publicado na loja!");
  const ignoradas = dados.especificacoes.filter((e) => !(e.rotulo && e.valor)).length;
  const aviso = ignoradas ? ` ${ignoradas === 1 ? "1 especificação sem nome ou valor ficou de fora" : `${ignoradas} especificações sem nome ou valor ficaram de fora`}.` : "";
  voltar(`/admin/produtos/${id}`, "ok", `Produto salvo e atualizado na loja.${aviso}`);
}

/** Troca a capa de um produto: a foto nova vira a primeira e as antigas continuam logo depois. */
export async function trocarCapaAction(produtoId: string, url: string): Promise<{ ok: boolean; erro?: string }> {
  await requireAdmin();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(produtoId)) return { ok: false, erro: "Produto inválido." };
  if (!/^\/api\/fotos\/[a-f0-9]{16}$/.test(url)) return { ok: false, erro: "Foto inválida." };
  const [p] = await q<{ nome: string }>("select nome from produtos where id = $1", [produtoId]);
  if (!p) return { ok: false, erro: "Produto não encontrado." };
  await q(
    `insert into produto_fotos (produto_id, url, alt, ordem)
     values ($1, $2, $3, (select coalesce(min(ordem), 0) - 1 from produto_fotos where produto_id = $1))`,
    [produtoId, url, `${p.nome} banhada a ouro 18k`]);
  atualizarVitrine();
  return { ok: true };
}

async function excluirProduto(id: string): Promise<boolean> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return false;
  const fotos = await q<{ url: string }>("select url from produto_fotos where produto_id = $1", [id]);
  const apagados = await q("delete from produtos where id = $1 returning id", [id]);
  await apagarSemUso(fotos.map((f) => f.url));
  atualizarVitrine();
  return apagados.length > 0;
}

export async function excluirProdutoAction(f: FormData) {
  await requireAdmin();
  await excluirProduto(texto(f, "id"));
  voltar("/admin/produtos", "ok", "Produto excluído.");
}

/** Apagar direto da lista, sem sair do lugar (busca, categoria e página continuam como estão). */
export async function apagarProdutoAction(id: string): Promise<{ ok: boolean; erro?: string }> {
  await requireAdmin();
  if (!(await excluirProduto(String(id)))) return { ok: false, erro: "Produto não encontrado. Recarregue a página." };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Esvazia o catálogo para começar do zero. Categorias e pedidos antigos (que guardam uma cópia dos itens) continuam. */
export async function apagarTodosProdutosAction(_: unknown, f: FormData): Promise<{ erro?: string }> {
  const a = await requireAdmin();
  if (!(await confirmarSenha(a.id, String(f.get("senha") ?? "")))) return { erro: "A sua senha não confere." };
  const { fotos, total } = await tx(async (c) => {
    const fotos = (await c.query("select url from produto_fotos")).rows.map((r) => r.url as string);
    const total = (await c.query("delete from produtos")).rowCount ?? 0;
    return { fotos, total };
  });
  await apagarSemUso(fotos);
  atualizarVitrine();
  voltar("/admin/produtos", "ok", `${total === 1 ? "1 produto apagado" : `${total} produtos apagados`}. O catálogo está vazio.`);
}

/** Põe o estoque de todas as peças em zero (virada de lote, inventário). Preços, fotos e pedidos não mudam. */
export async function zerarEstoqueAction(_: unknown, f: FormData): Promise<{ erro?: string }> {
  const a = await requireAdmin();
  if (!(await confirmarSenha(a.id, String(f.get("senha") ?? "")))) return { erro: "A sua senha não confere." };
  const zerados = (await q("update variacoes set estoque = 0 where estoque <> 0 returning id")).length;
  atualizarVitrine();
  voltar("/admin/precos", "ok", zerados ? `Estoque zerado em ${zerados} ${zerados === 1 ? "tamanho ou modelo" : "tamanhos e modelos"}. Todas as peças aparecem como esgotadas na loja.` : "O estoque já estava zerado.");
}

export async function duplicarProdutoAction(f: FormData) {
  await requireAdmin();
  const id = texto(f, "id");
  const novo = await tx(async (c) => {
    const { rows: [p] } = await c.query("select * from produtos where id = $1", [id]);
    if (!p) throw new ErroPedido("Produto não encontrado.", 404);
    let slug = `${p.slug}-copia`;
    for (let n = 2; (await c.query("select 1 from produtos where slug = $1", [slug])).rowCount; n++) slug = `${p.slug}-copia-${n}`;
    const { rows: [n] } = await c.query(
      `insert into produtos (categoria_id, slug, nome, detalhe, descricao, tag_whatsapp, especificacoes, ativo, destaque, ordem)
       values ($1,$2,$3,$4,$5,$6,$7,false,false,$8) returning id`,
      [p.categoria_id, slug, `${p.nome} (cópia)`, p.detalhe, p.descricao, p.tag_whatsapp, JSON.stringify(p.especificacoes), p.ordem + 1]);
    await c.query("insert into produto_fotos (produto_id, url, alt, ordem) select $2, url, alt, ordem from produto_fotos where produto_id = $1", [id, n.id]);
    await c.query("insert into variacoes (produto_id, rotulo, preco_centavos, preco_promo_centavos, estoque, peso_g, ativo, ordem) select $2, rotulo, preco_centavos, preco_promo_centavos, 0, peso_g, ativo, ordem from variacoes where produto_id = $1", [id, n.id]);
    return n.id as string;
  });
  voltar(`/admin/produtos/${novo}`, "ok", "Cópia criada (oculta, com estoque 0). Ajuste e ative quando quiser.");
}

/** Edição de preço e estoque de várias peças de uma vez. */
export async function salvarPrecosAction(f: FormData) {
  await requireAdmin();
  const destino = texto(f, "voltar") || "/admin/precos";
  const ids = new Set<string>();
  for (const k of f.keys()) { const m = /^preco_([0-9a-f-]{36})$/.exec(k); if (m) ids.add(m[1]); }
  let n = 0;
  await tx(async (c) => {
    for (const id of ids) {
      const p = parseReais(texto(f, `preco_${id}`));
      const pr = temValor(texto(f, `promo_${id}`)) ? parsePromo(texto(f, `promo_${id}`), p) : null;
      const e = Math.max(0, Math.min(100000, Math.trunc(Number(f.get(`estoque_${id}`)) || 0)));
      if (texto(f, `preco_${id}`) && p === null) throw new ErroPedido("Há um preço inválido. Use números, como 129,90.");
      if (temValor(texto(f, `promo_${id}`)) && pr === null) throw new ErroPedido("Há um preço promocional inválido.");
      if (pr != null && (p == null || pr >= p)) throw new ErroPedido("O preço promocional precisa ser menor que o preço normal.");
      const r = await c.query(
        `update variacoes set preco_centavos=$2, preco_promo_centavos=$3, estoque=$4 where id=$1
         and (preco_centavos is distinct from $2 or preco_promo_centavos is distinct from $3 or estoque <> $4)`, [id, p, pr, e]);
      n += r.rowCount ?? 0;
    }
  }).catch((e) => { if (e instanceof ErroPedido) voltar(destino, "erro", e.message); throw e; });
  atualizarVitrine();
  voltar(destino, "ok", n ? `${n} ${n === 1 ? "linha atualizada" : "linhas atualizadas"}.` : "Nada mudou.");
}

/** Edição rápida na lista de produtos: nome, se aparece na loja e, por tamanho, preço, promoção e estoque. Devolve os ids (os tamanhos novos ganham id aqui). */
const RapidoEntrada = z.object({
  id: z.string().uuid(),
  nome: z.string().trim().min(2, "Dê um nome ao produto.").max(120),
  ativo: z.boolean(),
  variacoes: z.array(z.object({
    id: z.string().uuid().nullable(),
    rotulo: z.string().trim().min(1, "Todo tamanho precisa de um nome (ex.: 60 cm).").max(40),
    preco: z.string().max(20), promo: z.string().max(20),
    estoque: z.number().int().min(0).max(100000),
  })).min(1).max(30),
});

export async function salvarProdutoRapidoAction(entrada: unknown): Promise<{ ok: true; ids: string[] } | { ok: false; erro: string }> {
  await requireAdmin();
  const r = RapidoEntrada.safeParse(entrada);
  if (!r.success) return { ok: false, erro: r.error.issues[0]?.message ?? "Dados inválidos." };
  const d = r.data;
  try {
    const ids = await tx(async (c) => {
      const { rowCount } = await c.query("update produtos set nome = $2, ativo = $3 where id = $1", [d.id, d.nome, d.ativo]);
      if (!rowCount) throw new ErroPedido("Produto não encontrado.", 404);
      const saida: string[] = [];
      for (const v of d.variacoes) {
        const p = v.preco.trim() ? parseReais(v.preco) : null;
        const pr = temValor(v.promo) ? parsePromo(v.promo, p) : null;
        if (v.preco.trim() && p === null) throw new ErroPedido(`Preço inválido em “${v.rotulo}”. Use números, como 129,90.`);
        if (temValor(v.promo) && pr === null) throw new ErroPedido(`Promoção inválida em “${v.rotulo}”.`);
        if (pr != null && pr > 0 && (p == null || pr >= p)) throw new ErroPedido(`Em “${v.rotulo}” a promoção precisa ser menor que o preço.`);
        if (v.id) {
          const u = await c.query(
            "update variacoes set rotulo = $3, preco_centavos = $4, preco_promo_centavos = $5, estoque = $6 where id = $1 and produto_id = $2 returning id",
            [v.id, d.id, v.rotulo, p, pr || null, v.estoque]);
          if (!u.rowCount) throw new ErroPedido("Um dos tamanhos não existe mais. Recarregue a página.");
          saida.push(v.id);
        } else {
          const { rows: [n] } = await c.query(
            `insert into variacoes (produto_id, rotulo, preco_centavos, preco_promo_centavos, estoque, ativo, ordem)
             values ($1, $2, $3, $4, $5, true, (select coalesce(max(ordem), 0) + 1 from variacoes where produto_id = $1)) returning id`,
            [d.id, v.rotulo, p, pr || null, v.estoque]);
          saida.push(n.id as string);
        }
      }
      return saida;
    });
    atualizarVitrine();
    revalidatePath("/admin", "layout");
    return { ok: true, ids };
  } catch (e) {
    if (e instanceof ErroPedido) return { ok: false, erro: e.message };
    throw e;
  }
}

/* ── Configurações ──────────────────────────────────────────────────────────────────────────────────────── */

export async function salvarConfigAction(f: FormData) {
  const a = await requireAdmin();
  const aba = String(f.get("aba") ?? "");
  const rota = `/admin/config?aba=${["pagamentos", "envio", "loja", "vendedor"].includes(aba) ? aba : "pagamentos"}`;
  const antes = await getConfig();
  const tipo = texto(f, "pix_tipo") as TipoChave;
  if (!["telefone", "cpf", "cnpj", "email", "aleatoria"].includes(tipo)) voltar(rota, "erro", "Tipo de chave Pix inválido.");
  const chaveNova = texto(f, "pix_chave");
  // A chave Pix decide para onde vai o dinheiro: trocar exige a senha de novo.
  // Vale também no primeiro cadastro, e trocar só o tipo muda a chave (um CPF lido como telefone paga outra pessoa).
  if (chaveNova !== antes.pix_chave || (chaveNova && tipo !== antes.pix_tipo)) {
    if (!(await confirmarSenha(a.id, String(f.get("senha_confirma") ?? "")))) voltar(rota, "erro", "Para trocar a chave Pix, digite a sua senha no campo indicado.");
  }
  if (chaveNova && !normalizarChave(chaveNova, tipo).replace("+", "")) voltar(rota, "erro", "Chave Pix inválida.");
  const cep = texto(f, "cep_origem");
  if (cep && !cepValido(cep)) voltar(rota, "erro", "CEP de origem inválido.");
  const email = texto(f, "email_pedidos");
  if (email && !emailValido(email)) voltar(rota, "erro", "E-mail de pedidos inválido.");
  const gratis = texto(f, "frete_gratis_acima");
  const gratisC = gratis ? parseReais(gratis) : null;
  if (gratis && gratisC === null) voltar(rota, "erro", "Valor do frete grátis inválido.");
  const num = (k: string, min: number, max: number, pad: number) => Math.min(max, Math.max(min, Math.trunc(Number(f.get(k))) || pad));
  await salvarConfig({
    whatsapp: soDigitos(texto(f, "whatsapp")) || CONFIG_PADRAO.whatsapp,
    pix_chave: chaveNova, pix_tipo: tipo,
    pix_nome: texto(f, "pix_nome").slice(0, 25) || "WT JOIAS", pix_cidade: texto(f, "pix_cidade").slice(0, 15) || "BRASIL",
    cep_origem: soDigitos(cep),
    caixa_altura_cm: num("caixa_altura_cm", 1, 100, 7), caixa_largura_cm: num("caixa_largura_cm", 1, 100, 12), caixa_comprimento_cm: num("caixa_comprimento_cm", 1, 100, 17),
    peso_embalagem_g: num("peso_embalagem_g", 0, 5000, 100),
    frete_gratis_acima_centavos: gratisC,
    cidade_local: texto(f, "cidade_local").slice(0, 80),
    entrega_local_ativa: f.get("entrega_local_ativa") === "on",
    retirada_ativa: f.get("retirada_ativa") === "on",
    retirada_endereco: texto(f, "retirada_endereco").slice(0, 200),
    prazo_pedido_horas: num("prazo_pedido_horas", 1, 168, 24),
    pix_automatico: f.get("pix_automatico") === "on",
    pix_expira_minutos: num("pix_expira_minutos", 30, 1440, 30),
    cartao_ativo: f.get("cartao_ativo") === "on",
    parcelas_max: num("parcelas_max", 1, 12, 12),
    parcelas_sem_juros: num("parcelas_sem_juros", 1, 12, 1),
    oferta_ativa: f.get("oferta_ativa") === "on",
    vendedor_nome: texto(f, "vendedor_nome").slice(0, 120),
    vendedor_documento: texto(f, "vendedor_documento").slice(0, 30),
    vendedor_endereco: texto(f, "vendedor_endereco").slice(0, 200),
    email_pedidos: email,
  });
  atualizarVitrine();
  revalidatePath("/", "layout");
  voltar(rota, "ok", "Configurações salvas.");
}

/** E-mail de verdade para o endereço que recebe os pedidos: a prova de que os avisos saem. */
export async function testarEmailAction(): Promise<{ ok?: string; erro?: string }> {
  const a = await requireAdmin();
  if (!emailConfigurado()) return { erro: "O envio de e-mail ainda não está configurado neste site." };
  if (!podeTentar(`teste-email:${a.email}`, 3, 60_000)) return { erro: "Espere um minuto para testar de novo." };
  const para = (await getConfig()).email_pedidos;
  if (!para) return { erro: "Preencha o e-mail que recebe os pedidos e salve antes de testar." };
  const saiu = await enviarEmail({ para, assunto: "Teste de e-mail · WT Joias", texto: "Se você recebeu esta mensagem, os avisos de pedido estão chegando." });
  return saiu ? { ok: `Enviado para ${para}. Confira a caixa de entrada e o spam.` } : { erro: "O provedor recusou o envio. Confira o domínio e a chave." };
}
