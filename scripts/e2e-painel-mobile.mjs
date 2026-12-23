// Teste do painel no CELULAR: layout, toque, acessibilidade (axe-core) e os fluxos rápidos (foto, preço, estoque).
// Pré-requisito: `npm run dev` rodando e o banco com dados (`npm run db:demo`).
// Uso: node scripts/e2e-painel-mobile.mjs [PASTA_DE_PRINTS]
//
// O teste cria um produto "Teste Mobile ..." e apaga no fim. Credenciais vêm do .env.local.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import pg from "pg";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, "..");
const PAINEL = (process.env.PAINEL ?? "http://painel.localhost:3000").replace(/\/$/, "");
const SHOTS = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const env = Object.fromEntries(
  fs.readFileSync(path.join(ROOT, ".env.local"), "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const SESSAO = path.join(ROOT, ".data", "e2e-sessao-mobile.json");
const NOME = `Teste Mobile ${Date.now().toString().slice(-6)}`;
const FOTO1 = path.join(ROOT, "public", "correntes-2mm", "corrente-2mm-veneziana.jpeg");
const FOTO2 = fs.readdirSync(path.join(ROOT, "public", "correntes-2mm")).map((f) => path.join(ROOT, "public", "correntes-2mm", f)).find((f) => f !== FOTO1 && /\.(jpe?g|png|webp)$/i.test(f)) ?? FOTO1;
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

let falhas = 0, passos = 0;
const ok = (cond, msg, detalhe) => { passos++; if (cond) console.log("  ok  ", msg); else { falhas++; console.log("  FALHOU", msg, detalhe ? `\n         ${detalhe}` : ""); } };
const etapa = (t) => console.log(`\n== ${t}`);

const db = new pg.Client({ connectionString: env.DATABASE_URL });
await db.connect();
const sql = async (q, p = []) => (await db.query(q, p)).rows;

// Navegador: E2E_BROWSER (ex.: chrome) tem prioridade; senão tenta Edge e depois Chrome.
async function lancarNavegador() {
  for (const channel of [process.env.E2E_BROWSER, "msedge", "chrome"].filter(Boolean)) {
    try { return await chromium.launch({ channel, headless: true }); } catch { /* tenta o próximo */ }
  }
  throw new Error("Nenhum navegador encontrado (Edge ou Chrome). Instale um ou defina E2E_BROWSER.");
}
const browser = await lancarNavegador();
const erros = [];
const novoCtx = async (largura, altura = 800) => {
  const ctx = await browser.newContext({
    viewport: { width: largura, height: altura }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    ...(fs.existsSync(SESSAO) ? { storageState: SESSAO } : {}),
  });
  ctx.setDefaultNavigationTimeout(120000); // o servidor de desenvolvimento compila a página na primeira visita e pode demorar
  const page = await ctx.newPage();
  page.on("pageerror", (e) => erros.push(`${page.url()} :: ${e.message.slice(0, 200)}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|favicon|net::ERR/i.test(m.text())) erros.push(`${page.url()} :: ${m.text().slice(0, 200)}`); });
  return { ctx, page };
};
const print = async (page, nome) => { if (SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: path.join(SHOTS, `${nome}.png`) }); } };
const esperarOk = async (page) => {
  await page.waitForURL(/[?&](ok|erro)=/, { timeout: 30000 });
  if (/[?&]erro=/.test(page.url())) throw new Error("o painel respondeu com erro: " + decodeURIComponent(new URL(page.url()).searchParams.get("erro") ?? ""));
};

/** Medidas feitas dentro da página: rolagem lateral, alvos de toque pequenos, campos que dão zoom no iPhone. */
const medir = (page) => page.evaluate(() => {
  const visivel = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && r.bottom > 0 && r.right > 0 && r.left < innerWidth + 1; };
  const pequenos = [];
  for (const el of document.querySelectorAll("a[href], button, select, textarea, summary, input:not([type=hidden]), [role=button]")) {
    if (!visivel(el)) continue;
    const cs = getComputedStyle(el);
    if (el.matches('input[type=file]') && cs.opacity === "0") continue; // o toque vai para o rótulo que o envolve
    if (el.closest('[class*="pular"]')) continue;
    if (el.matches("input[type=checkbox], input[type=radio]") && el.closest("label")) { const r = el.closest("label").getBoundingClientRect(); if (r.height >= 44) continue; }
    const alvo = el.matches('input[type=number]') && el.parentElement?.querySelector('button') ? el.parentElement : el;
    const r = alvo.getBoundingClientRect();
    // link no meio de um parágrafo segue a regra de texto corrido
    if (el.tagName === "A" && el.closest("p, small") && getComputedStyle(el).display === "inline") continue;
    if (r.height < 44 - 1 || r.width < 44 - 1) pequenos.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}[${(el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || "").trim().slice(0, 24)}] ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  const zoom = [...document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea")].filter(visivel).filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => `${el.tagName.toLowerCase()}[${el.getAttribute("name") || el.getAttribute("aria-label") || ""}] ${getComputedStyle(el).fontSize}`);
  const de = document.documentElement;
  const desc = (el) => `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className ?? "").split(" ")[0].replace(/^.*__/, "").slice(0, 28)}`;
  // Áreas que obrigam a rolar para o lado (tabela, gráfico, faixa de botões): no celular não pode haver nenhuma.
  const rolagem = [...document.querySelectorAll("body *")].filter((el) => {
    const o = getComputedStyle(el).overflowX;
    return (o === "auto" || o === "scroll") && el.scrollWidth > el.clientWidth + 1 && visivel(el);
  }).map(desc);
  // Elementos que passam da borda direita da tela (cortados ou escondidos por um pai).
  const vaza = [...document.querySelectorAll("body *")].filter((el) => {
    if (!visivel(el) || el.closest("svg") && el.tagName !== "svg") return false;
    const r = el.getBoundingClientRect();
    return r.right > innerWidth + 1 || r.left < -1;
  }).map((el) => `${desc(el)} ${Math.round(el.getBoundingClientRect().left)}→${Math.round(el.getBoundingClientRect().right)}`);
  return { sobra: de.scrollWidth - innerWidth, pequenos, zoom, rolagem, vaza };
});

const axe = async (page) => {
  await page.waitForTimeout(2000); // as entradas em GSAP (fade) precisam terminar, senão o contraste é medido pela metade
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
  });
};

try {
  /* ── Login ──────────────────────────────────────────────────────────────────────────────────────────────── */
  etapa("Login pelo celular");
  const base = await novoCtx(390, 844);
  const p = base.page;
  await p.goto(PAINEL + "/admin", { waitUntil: "load", timeout: 120000 });
  if (new URL(p.url()).pathname === "/admin/login") {
    await print(p, "m-login");
    const m = await medir(p);
    ok(m.sobra <= 0, "login sem rolagem lateral");
    ok(m.zoom.length === 0, "login: campos com 16px (iPhone não dá zoom)", m.zoom.join(", "));
    await p.waitForTimeout(2000); // a entrada animada do login (GSAP) termina antes de medir o contraste
    const av = await axe(p);
    ok(av.length === 0, "login: sem falhas graves de acessibilidade", av.join("\n         "));
    await p.fill('input[name="email"]', env.ADMIN_EMAIL);
    await p.fill('input[name="senha"]', env.ADMIN_PASSWORD);
    await p.tap('button[type="submit"]');
    await p.waitForURL(/\/admin$/, { timeout: 60000 });
    fs.mkdirSync(path.dirname(SESSAO), { recursive: true });
    await base.ctx.storageState({ path: SESSAO });
  }
  ok(new URL(p.url()).pathname === "/admin", "entrou no painel");

  /* ── Dados de apoio ─────────────────────────────────────────────────────────────────────────────────────── */
  const [prod] = await sql("select id from produtos where ativo order by criado_em limit 1");
  const [ped] = await sql("select id from pedidos order by criado_em desc limit 1");
  const rotas = [
    ["/admin", "inicio"], ["/admin/pedidos", "pedidos"], ped && [`/admin/pedidos/${ped.id}`, "pedido"],
    ["/admin/produtos", "produtos"], ["/admin/produtos/rapido", "rapido"], ["/admin/produtos/novo", "novo"], prod && [`/admin/produtos/${prod.id}`, "produto"],
    ["/admin/precos", "precos"], ["/admin/vendas", "vendas"], ["/admin/categorias", "categorias"], ["/admin/cupons", "cupons"], ["/admin/config", "config"], ["/admin/conta", "conta"], ["/admin/acessos", "acessos"],
  ].filter(Boolean);

  /* ── Auditoria de cada tela em 360 px e 390 px ──────────────────────────────────────────────────────────── */
  for (const largura of [320, 360, 375, 390, 430]) {
    etapa(`Auditoria das telas em ${largura} px (rolagem lateral, toque, zoom do iPhone, acessibilidade)`);
    const { ctx, page } = await novoCtx(largura, 780);
    for (const [rota, nome] of rotas) {
      await page.goto(PAINEL + rota, { waitUntil: "load", timeout: 120000 });
      await page.waitForTimeout(500);
      const m = await medir(page);
      ok(m.sobra <= 0, `${nome}: sem rolagem lateral`, `sobra ${m.sobra}px`);
      ok(m.rolagem.length === 0, `${nome}: nenhuma área que role para o lado`, m.rolagem.slice(0, 5).join(" ; "));
      ok(m.vaza.length === 0, `${nome}: nada passa da borda da tela`, m.vaza.slice(0, 5).join(" ; "));
      ok(m.pequenos.length === 0, `${nome}: alvos de toque com 44 px ou mais`, m.pequenos.slice(0, 6).join(" ; "));
      ok(m.zoom.length === 0, `${nome}: campos com 16 px ou mais`, m.zoom.slice(0, 4).join(" ; "));
      const abas = await page.locator("nav[aria-label]").filter({ has: page.locator("a") }).count();
      ok(abas >= 1, `${nome}: tem menu de navegação`);
      const av = await axe(page);
      ok(av.length === 0, `${nome}: acessibilidade (axe, graves e críticas)`, av.join("\n         "));
      if (largura === 390) await print(page, `m-${nome}`);
    }
    await ctx.close();
  }

  /* ── Cartão do pedido por cima da lista ─────────────────────────────────────────────────────────────────── */
  if (ped) {
    for (const largura of [320, 390]) {
      etapa(`Cartão do pedido em ${largura} px`);
      const { ctx, page } = await novoCtx(largura, 780);
      await page.goto(PAINEL + "/admin/pedidos", { waitUntil: "load" });
      await page.locator('ul[aria-label="Lista de pedidos"] button').first().tap();
      const cartao = page.getByRole("dialog");
      await cartao.getByRole("button", { name: "Editar" }).waitFor({ timeout: 30000 });
      ok(new URL(page.url()).pathname === "/admin/pedidos", "tocar no pedido abre o cartão sem trocar de página");
      for (const nome of ["ver", "editar"]) {
        if (nome === "editar") await cartao.getByRole("button", { name: "Editar" }).tap();
        const m = await medir(page);
        ok(m.sobra <= 0 && m.vaza.length === 0, `cartão (${nome}): nada passa da borda`, m.vaza.slice(0, 5).join(" ; "));
        ok(m.pequenos.length === 0, `cartão (${nome}): alvos de toque com 44 px ou mais`, m.pequenos.slice(0, 6).join(" ; "));
        ok(m.zoom.length === 0, `cartão (${nome}): campos com 16 px ou mais`, m.zoom.slice(0, 4).join(" ; "));
        const av = await axe(page);
        ok(av.length === 0, `cartão (${nome}): acessibilidade (axe, graves e críticas)`, av.join("\n         "));
        if (largura === 390) await print(page, `m-pedido-cartao-${nome}`);
      }
      await cartao.getByRole("button", { name: "Fechar" }).tap();
      ok(!(await cartao.isVisible()), "o X fecha o cartão");
      await ctx.close();
    }
  }

  /* ── Navegação: abas, botão Novo e menu ─────────────────────────────────────────────────────────────────── */
  etapa("Navegação pelo polegar: abas, botão Novo e menu Mais");
  const nav = await novoCtx(390, 800);
  const n = nav.page;
  await n.goto(PAINEL + "/admin", { waitUntil: "load" });
  const abasEl = n.locator('nav[aria-label*="rincipal" i], nav[class*="abas"]').last();
  ok(await abasEl.isVisible(), "barra de abas visível no celular");
  await n.locator('nav[class*="abas"] a[href="/admin/produtos/rapido"]').tap();
  await n.waitForURL(/\/admin\/produtos\/rapido/, { timeout: 30000 });
  ok(true, "botão Novo abre o cadastro rápido");
  await n.locator('nav[class*="abas"] button').tap();
  const menu = n.locator("#menu-painel");
  await menu.waitFor({ state: "visible" });
  await n.waitForTimeout(900);
  ok(await menu.isVisible(), "menu Mais abre");
  const drawerBox = await menu.boundingBox();
  ok(drawerBox && drawerBox.x >= -1 && drawerBox.x + drawerBox.width <= 391, "menu dentro da tela", JSON.stringify(drawerBox));
  await print(n, "m-menu");
  await n.keyboard.press("Escape");
  await n.waitForTimeout(900);
  ok(!(await menu.isVisible()), "Esc fecha o menu (e ele sai da ordem do teclado)");
  ok(await n.evaluate(() => document.activeElement?.getAttribute("aria-controls") === "menu-painel"), "o foco volta para o botão Mais");

  /* ── Fluxo 1: cadastrar peça com foto pelo celular ──────────────────────────────────────────────────────── */
  etapa("Cadastro rápido: foto + nome + preço + estoque -> loja");
  const q1 = await novoCtx(390, 844);
  const r = q1.page;
  await r.goto(PAINEL + "/admin/produtos/rapido", { waitUntil: "load" });
  const publicar = r.getByRole("button", { name: /Publicar na loja/ });
  ok(await publicar.isDisabled(), "Publicar fica desligado sem nome");
  ok((await r.locator('input[capture="environment"]').count()) === 1, "botão Tirar foto usa a câmera traseira (capture)");
  await r.locator('[data-teste="camera"]').setInputFiles(FOTO1);
  await r.getByRole("img", { name: "Foto 1" }).waitFor({ timeout: 20000 });
  await r.waitForFunction(() => !document.body.innerText.includes("Enviando…"), null, { timeout: 40000 });
  await r.locator('[data-teste="galeria"]').setInputFiles(FOTO2);
  await r.getByRole("img", { name: "Foto 2" }).waitFor({ timeout: 20000 });
  await r.getByText("Capa", { exact: true }).waitFor();
  await r.waitForFunction(() => !document.body.innerText.includes("Enviando…"), null, { timeout: 40000 });
  await r.getByLabel("Nome da peça").fill(NOME);
  await r.getByLabel("Preço (R$)").fill("129,90");
  await r.getByRole("button", { name: "Mais um" }).tap();
  ok((await r.getByLabel("Quantidade em estoque").inputValue()) === "2", "botão + soma estoque");
  await r.getByLabel("Preço (R$)").fill("12x");
  ok(await publicar.isDisabled(), "preço inválido desliga o Publicar");
  ok(await r.getByText(/Use só números/).isVisible(), "mensagem de preço inválido junto ao campo");
  await r.getByLabel("Preço (R$)").fill("129,90");
  await print(r, "m-rapido-preenchido");
  // O botão Publicar precisa estar livre para o toque (não coberto pela barra de abas)
  await publicar.scrollIntoViewIfNeeded();
  const livre = await publicar.evaluate((el) => { const b = el.getBoundingClientRect(); const topo = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return el === topo || el.contains(topo); });
  ok(livre, "botão Publicar não fica atrás da barra de abas");
  await publicar.tap();
  await esperarOk(r);
  ok(/Produto publicado/.test(await r.locator('[role="status"]').first().innerText()), "aviso de sucesso depois de publicar");
  await print(r, "m-rapido-sucesso");
  const [novo] = await sql("select id, ativo from produtos where nome = $1", [NOME]);
  ok(!!novo && novo.ativo, "produto gravado e ativo no banco");
  const vars = novo ? await sql("select preco_centavos, estoque from variacoes where produto_id = $1", [novo.id]) : [];
  ok(vars.length === 1 && vars[0].preco_centavos === 12990 && vars[0].estoque === 2, "preço R$ 129,90 e estoque 2 gravados", JSON.stringify(vars));
  const fotos = novo ? await sql("select url from produto_fotos where produto_id = $1 order by ordem, id", [novo.id]) : [];
  ok(fotos.length === 2 && fotos.every((f) => /^\/api\/fotos\/[a-f0-9]{16}$/.test(f.url)), "as 2 fotos foram enviadas e ligadas ao produto", JSON.stringify(fotos));
  if (fotos[0]) {
    const img = await r.request.get(PAINEL.replace("painel.", "") + fotos[0].url);
    ok(img.status() === 200 && /image\//.test(img.headers()["content-type"] ?? ""), "a foto aparece para o público", String(img.status()));
  }

  /* ── Fluxo 2: trocar a foto de uma peça no celular ──────────────────────────────────────────────────────── */
  etapa("Lista de produtos: trocar a foto da capa com um toque");
  const q2 = await novoCtx(390, 844);
  const l = q2.page;
  await l.goto(`${PAINEL}/admin/produtos?q=${encodeURIComponent(NOME)}`, { waitUntil: "load" });
  const cartao = l.locator("li", { has: l.locator(`input[name="nome"][value="${NOME}"]`) }).first();
  ok(await cartao.isVisible(), "a peça aparece como cartão no celular");
  ok(!(await l.locator("table").first().isVisible().catch(() => false)), "a tabela não aparece no celular");
  await print(l, "m-produtos-busca");
  await cartao.locator('[data-teste="trocar-foto"]').setInputFiles(FOTO2);
  await cartao.getByText(/Foto trocada/).waitFor({ timeout: 30000 });
  ok(true, "mensagem de foto trocada");
  const fotos2 = await sql("select url from produto_fotos where produto_id = $1 order by ordem, id", [novo.id]);
  ok(fotos2.length === 3 && fotos2[0].url !== fotos[0].url && /^\/api\/fotos\//.test(fotos2[0].url), "a nova foto virou a capa", JSON.stringify(fotos2));
  await l.waitForTimeout(800);
  ok((await cartao.locator("img").first().getAttribute("src")) === fotos2[0].url, "o cartão já mostra a foto nova sem recarregar");

  /* ── Fluxo 3: mudar preço e estoque no celular ──────────────────────────────────────────────────────────── */
  etapa("Preço e estoque pelo celular");
  const q3 = await novoCtx(390, 844);
  const e = q3.page;
  await e.goto(`${PAINEL}/admin/precos?q=${encodeURIComponent(NOME)}`, { waitUntil: "load" });
  const salvar = e.getByRole("button", { name: /Salvar e publicar/ });
  ok(await salvar.isDisabled(), "Salvar começa desligado (nada mudou)");
  await e.getByRole("button", { name: `Mais um` }).first().tap();
  await e.getByRole("button", { name: `Mais um` }).first().tap();
  await e.locator("main").getByLabel(new RegExp(`Preço de ${NOME}`)).fill("139,90");
  ok(await salvar.isEnabled(), "Salvar liga ao mudar");
  const livre2 = await salvar.evaluate((el) => { const b = el.getBoundingClientRect(); const topo = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return el === topo || el.contains(topo); });
  ok(livre2, "barra de salvar acima da barra de abas e livre para o toque");
  await print(e, "m-precos-editando");
  await salvar.tap();
  await esperarOk(e);
  const [v2] = await sql("select preco_centavos, estoque from variacoes where produto_id = $1", [novo.id]);
  ok(v2.preco_centavos === 13990 && v2.estoque === 4, "novo preço R$ 139,90 e estoque 4 gravados", JSON.stringify(v2));
  await e.goto(`${PAINEL}/admin/precos?q=${encodeURIComponent(NOME)}`, { waitUntil: "load" });
  await e.getByRole("button", { name: new RegExp(`Esgotar ${NOME}`) }).tap();
  await e.getByRole("button", { name: /Salvar e publicar/ }).tap();
  await esperarOk(e);
  const [v3] = await sql("select estoque from variacoes where produto_id = $1", [novo.id]);
  ok(v3.estoque === 0, "Esgotar zera o estoque com um toque", JSON.stringify(v3));

  /* ── Fluxo 4: formulário completo também envia foto comprimida ──────────────────────────────────────────── */
  etapa("Cadastro completo: fotos pelo celular");
  const q4 = await novoCtx(390, 844);
  const f = q4.page;
  await f.goto(`${PAINEL}/admin/produtos/${novo.id}`, { waitUntil: "load" });
  await f.locator('[data-teste="fotos-produto"]').setInputFiles(FOTO1);
  await f.waitForFunction(() => document.querySelectorAll('img[src^="/api/fotos/"]').length >= 4, null, { timeout: 30000 }).catch(() => {});
  ok((await f.locator('img[src^="/api/fotos/"]').count()) >= 4, "foto nova entra na lista do produto");
  await print(f, "m-produto-form");

  /* ── Teclado e foco ─────────────────────────────────────────────────────────────────────────────────────── */
  etapa("Teclado: link de pular e foco visível");
  const tc = await novoCtx(390, 800);
  const t = tc.page;
  await t.goto(PAINEL + "/admin/produtos", { waitUntil: "load" });
  await t.keyboard.press("Tab");
  const primeiro = await t.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 40));
  ok(/conte/i.test(primeiro ?? ""), "primeiro Tab cai no 'Pular para o conteúdo'", String(primeiro));
  await t.keyboard.press("Enter");
  const noMain = await t.evaluate(() => document.activeElement?.id === "conteudo");
  ok(noMain, "Enter leva o foco para o conteúdo");
  await t.keyboard.press("Tab");
  const ring = await t.evaluate(() => { const el = document.activeElement; const cs = getComputedStyle(el); return cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2; });
  ok(ring, "foco do teclado tem contorno visível");

  /* ── Paisagem e telas largas: nada quebra ───────────────────────────────────────────────────────────────── */
  etapa("Paisagem (844x390) e tablet (768x1024)");
  for (const [w, h, nome] of [[844, 390, "paisagem"], [768, 1024, "tablet"]]) {
    const { ctx, page } = await novoCtx(w, h);
    for (const rota of ["/admin", "/admin/produtos", "/admin/precos", "/admin/produtos/rapido"]) {
      await page.goto(PAINEL + rota, { waitUntil: "load" });
      const m = await medir(page);
      ok(m.sobra <= 0, `${nome} ${rota}: sem rolagem lateral`, `sobra ${m.sobra}px`);
    }
    if (nome === "tablet") await print(page, "m-tablet-precos");
    await ctx.close();
  }

  etapa("Erros no console do navegador");
  ok(erros.length === 0, "nenhum erro de JavaScript", erros.slice(0, 5).join("\n         "));
} catch (e) {
  falhas++;
  console.log("\n  ERRO NO TESTE:", e instanceof Error ? e.stack ?? e.message : e);
} finally {
  await db.query("delete from produtos where nome like 'Teste Mobile %'").catch(() => {});
  await db.end();
  await browser.close();
}

console.log(`\n${passos - falhas} de ${passos} verificações passaram${falhas ? `, ${falhas} falharam` : ""}.`);
process.exit(falhas ? 1 : 0);
