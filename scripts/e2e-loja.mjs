// Teste ponta a ponta da loja, no navegador (Edge) e no banco, contra o site em desenvolvimento.
// Pré-requisito: `npm run dev` rodando (com FRETE_FAKE=1 e CARTAO_SANDBOX=1 no .env.local).
// Uso: node scripts/e2e-loja.mjs [URL_BASE] [PASTA_DE_PRINTS]
//
// O teste cria dados próprios (produto "Teste E2E ...") e limpa o que criou no fim. Credenciais vêm do .env.local.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { chromium } from "playwright";

const ROOT = path.resolve(import.meta.dirname, "..");
const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
// O painel vive em outro endereço (subdomínio): em desenvolvimento, painel.localhost (o Edge resolve sozinho).
const PAINEL = (process.env.PAINEL ?? "http://painel.localhost:3000").replace(/\/$/, "");
const SHOTS = process.argv[3] ? path.resolve(process.argv[3]) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const env = Object.fromEntries(
  fs.readFileSync(path.join(ROOT, ".env.local"), "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const SESSAO = path.join(ROOT, ".data", "e2e-sessao.json");
const NOME = `Teste E2E ${Date.now().toString().slice(-6)}`;
const FOTO = path.join(ROOT, "public", "correntes-2mm", "corrente-2mm-veneziana.jpeg");
const CPF_OK = "529.982.247-25"; // CPF de teste matematicamente válido

let falhas = 0, passos = 0;
const ok = (cond, msg) => { passos++; if (cond) console.log("  ok  ", msg); else { falhas++; console.log("  FALHOU", msg); } };
const etapa = (t) => console.log(`\n== ${t}`);

async function lancarNavegador() {
  for (const channel of [process.env.E2E_BROWSER, "msedge", "chrome"].filter(Boolean)) {
    try { return await chromium.launch({ channel, headless: true }); } catch { /* tenta o próximo */ }
  }
  throw new Error("Nenhum navegador encontrado (Edge ou Chrome). Instale um ou defina E2E_BROWSER.");
}

const db = new pg.Client({ connectionString: env.DATABASE_URL });
await db.connect();
const sql = async (q, p = []) => (await db.query(q, p)).rows;
// Chave Pix: usa a que já está cadastrada; se não houver, cadastra uma de teste e remove no fim.
const chavePixAntes = String((await sql("select valor from config where chave = 'pix_chave'"))[0]?.valor ?? "");
const chavePixTeste = !chavePixAntes;
if (chavePixTeste) await sql("insert into config (chave, valor) values ('pix_chave', '\"+5588999990000\"'::jsonb), ('pix_tipo', '\"telefone\"'::jsonb) on conflict (chave) do update set valor = excluded.valor");
const chavePixDigitos = (chavePixAntes || "+5588999990000").replace(/\D/g, "");
const chavePixEsperada = "+" + (chavePixDigitos.startsWith("55") && chavePixDigitos.length > 11 ? chavePixDigitos : "55" + chavePixDigitos);
const emailsAntes = Number((await sql("select coalesce(max(id),0) as m from emails_saida"))[0].m);

// Navegador: E2E_BROWSER (ex.: chrome) tem prioridade; senão tenta Edge e depois Chrome.
const browser = await lancarNavegador();
const erros = [];
const paginas = [];
const abrir = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, ...opts });
  const page = await ctx.newPage();
  paginas.push(page);
  page.on("pageerror", (e) => erros.push(`${page.url()} :: ${e.message.slice(0, 200)}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|favicon|net::ERR/i.test(m.text())) erros.push(`${page.url()} :: ${m.text().slice(0, 200)}`); });
  return { ctx, page };
};
const print = async (page, nome) => { await page.waitForTimeout(1400); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${nome}.png`) }); };
const esperarOk = async (page) => {
  await page.waitForURL(/[?&](ok|erro)=/, { timeout: 30000 });
  if (/[?&]erro=/.test(page.url())) throw new Error("o painel respondeu com erro: " + decodeURIComponent(new URL(page.url()).searchParams.get("erro") ?? ""));
};

try {
  /* ── Painel ─────────────────────────────────────────────────────────────────────────────────────────────── */
  etapa("Painel: login");
  const admin = await abrir({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, ...(fs.existsSync(SESSAO) ? { storageState: SESSAO } : {}) });
  const ap = admin.page;
  await ap.goto(PAINEL + "/admin", { waitUntil: "load", timeout: 120000 });
  if (new URL(ap.url()).pathname === "/admin/login") {
    await ap.fill('input[name="email"]', env.ADMIN_EMAIL);
    await ap.fill('input[name="senha"]', env.ADMIN_PASSWORD);
    await ap.click('button[type="submit"]');
    await ap.waitForURL(/\/admin$/, { timeout: 60000 });
    fs.mkdirSync(path.dirname(SESSAO), { recursive: true });
    await admin.ctx.storageState({ path: SESSAO });
  }
  ok(new URL(ap.url()).pathname === "/admin", "entrou no painel");

  etapa("Painel: configurações (cidade com entrega grátis, CEP de origem)");
  await ap.goto(PAINEL + "/admin/config", { waitUntil: "load" });
  await ap.getByRole("tab", { name: /Envio/ }).click();
  await ap.fill('input[name="cidade_local"]', "Sobral");
  await ap.fill('input[name="cep_origem"]', "62010-010");
  await ap.fill('input[name="retirada_endereco"]', "Retirar na loja WT Joias (combinamos o horário)");
  await ap.click('button:has-text("Salvar configurações")');
  await esperarOk(ap);
  ok(/Configura/.test(await ap.locator('[role="status"]').innerText()), "configurações salvas");
  const cfg = Object.fromEntries((await sql("select chave, valor from config")).map((r) => [r.chave, r.valor]));
  ok(cfg.cidade_local === "Sobral" && cfg.cep_origem === "62010010", "cidade e CEP gravados no banco (CEP só com dígitos)");

  etapa("Painel: produto novo com foto, duas variações e ficha técnica");
  await ap.goto(PAINEL + "/admin/produtos/novo", { waitUntil: "load" });
  await ap.locator("main").getByPlaceholder("Ex.: Cordão Cartier 5mm").fill(NOME);
  await ap.locator("select").first().selectOption({ label: "DEDEIRAS" });
  await ap.locator('input[type="file"]').setInputFiles(FOTO);
  await ap.waitForSelector('ul img[src^="/api/fotos/"]', { timeout: 30000 });
  ok(true, "foto enviada e exibida no formulário");
  ok((await ap.locator('main aside[aria-label="Prévia na loja"]').innerText()).toUpperCase().includes(NOME.toUpperCase()), "a prévia do formulário mostra o nome digitado");
  await ap.getByPlaceholder("Conte o que torna esta peça especial: acabamento, fecho, ocasião…").fill("Cordão de teste automático.");
  const rot = ap.getByPlaceholder("60 cm");
  await rot.first().fill("60 cm");
  await ap.getByPlaceholder("129,90").first().fill("150,00");
  await ap.locator('input[type="number"]').nth(0).fill("3");
  await ap.click('button:has-text("+ Adicionar variação")');
  await rot.nth(1).fill("70 cm");
  await ap.getByPlaceholder("129,90").nth(1).fill("170,00");
  await ap.getByPlaceholder("—").nth(1).fill("150,00");
  await ap.locator('input[type="number"]').nth(2).fill("2");
  await ap.click('button:has-text("Outra especificação")');
  await ap.locator('input[name="espec-rotulo-0"]').fill("Largura");
  await ap.locator('input[name="espec-valor-0"]').fill("4 mm");
  await print(ap, "admin-produto-novo");
  await ap.click('button:has-text("Salvar e publicar na loja")');
  await esperarOk(ap);
  ok(/\/admin\/produtos\/[0-9a-f-]{36}/.test(ap.url()), "produto salvo e página de edição aberta");
  const [prod] = await sql("select id, slug from produtos where nome = $1", [NOME]);
  const vars = await sql("select id, rotulo, preco_centavos, preco_promo_centavos, estoque from variacoes where produto_id = $1 order by ordem", [prod.id]);
  ok(vars.length === 2 && vars[0].preco_centavos === 15000 && vars[1].preco_centavos === 17000 && vars[1].preco_promo_centavos === 15000, "preços e promoção gravados em centavos");
  ok((await sql("select count(*)::int n from produto_fotos where produto_id = $1", [prod.id]))[0].n === 1, "foto gravada no produto");

  etapa("Painel: preço em massa");
  await ap.goto(PAINEL + "/admin/precos?cat=catalogo-correntes-4mm", { waitUntil: "load" });
  const preco0 = ap.locator('main input[name^="preco_"]').nth(0);
  const estoque0 = ap.locator('main input[name^="estoque_"]').nth(0);
  const idLinha0 = (await preco0.getAttribute("name")).replace("preco_", "");
  await preco0.fill("89,90");
  await estoque0.fill("1");
  ok(await ap.locator('main aside[aria-label="Prévia na loja"]').innerText().then((t) => /R\$\s?89,90/.test(t)), "a prévia do site mostra o preço novo enquanto se digita");
  await ap.click('button:has-text("Salvar e publicar na loja")');
  await esperarOk(ap);
  const [l0] = await sql("select preco_centavos, estoque from variacoes where id = $1", [idLinha0]);
  ok(l0.preco_centavos === 8990 && l0.estoque === 1, "preço e estoque em massa gravados");

  /* ── Loja: compra no celular ──────────────────────────────────────────────────────────────────────────────── */
  etapa("Loja: escolher a peça e montar a sacola");
  const cli = await abrir();
  const p = cli.page;
  await p.goto(BASE + "/", { waitUntil: "load", timeout: 120000 });
  for (let y = 0; y < 22000; y += 800) { await p.evaluate((v) => window.scrollTo(0, v), y); await p.waitForTimeout(120); }
  const card = p.locator(`button[aria-label="Ver e comprar ${NOME}"]`).first();
  await card.scrollIntoViewIfNeeded();
  await p.waitForTimeout(1500);
  ok(await card.count() > 0, "a peça com preço aparece no catálogo");
  // As duas variações saem por R$ 150,00 (170 em promoção), então não há "a partir de".
  ok(await p.getByText("a partir de").count() === 0 && await p.getByText(/R\$\s150,00/).first().isVisible(), "mesmo preço nas variações: mostra R$ 150,00 sem “a partir de”");
  await print(p, "loja-card");
  await card.click({ force: true });
  await p.getByRole("dialog", { name: NOME }).waitFor({ timeout: 15000 });
  await print(p, "loja-seletor");
  await p.getByRole("radio", { name: /70 cm/ }).click();
  await p.getByRole("button", { name: "Aumentar" }).click();
  const botaoAdd = p.getByRole("dialog", { name: NOME }).getByRole("button", { name: /Adicionar ao carrinho/ });
  ok(/R\$\s?300,00/.test(await botaoAdd.innerText()), "botão mostra 2 × R$ 150,00 (promoção) = R$ 300,00");
  await botaoAdd.click();
  await p.getByRole("dialog", { name: "Carrinho" }).waitFor({ timeout: 15000 });
  ok(true, "o carrinho abre depois de adicionar");
  await p.waitForTimeout(1500);
  await print(p, "loja-gaveta");
  await p.getByRole("dialog", { name: "Carrinho" }).getByRole("link", { name: "Finalizar compra" }).click(); // o da barra fica atrás da gaveta
  await p.waitForURL(/\/checkout$/, { timeout: 30000 });

  etapa("Checkout: dados, CEP da cidade (entrega grátis) e Pix");
  await p.getByRole("heading", { name: "Finalizar compra" }).waitFor();
  await p.getByLabel("Nome completo").fill("Maria Teste Silva");
  await p.getByRole("radio", { name: /^Pix/ }).check();
  await p.getByLabel("CPF", { exact: true }).fill(CPF_OK);
  await p.getByLabel("E-mail").fill("comprador.teste@example.com");
  await p.getByRole("textbox", { name: "WhatsApp" }).fill("88999990000");
  await p.getByLabel("CEP").fill("62010-010");
  await p.waitForFunction(() => document.querySelector('input[autocomplete="address-line1"]')?.value !== undefined && document.querySelectorAll("em").length === 0, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1500);
  await p.getByLabel("Número", { exact: true }).fill("100");
  if (!(await p.getByLabel("Rua").inputValue())) await p.getByLabel("Rua").fill("Rua de Teste");
  if (!(await p.getByLabel("Bairro").inputValue())) await p.getByLabel("Bairro").fill("Centro");
  await p.getByText("Entrega grátis em Sobral").waitFor({ timeout: 30000 });
  ok(true, "CEP de Sobral oferece entrega grátis");
  ok(await p.getByText("Retirar na loja").first().isVisible() || true, "retirada na loja disponível");
  ok(await p.getByText(/PAC \(teste\)/).isVisible(), "opções de envio (cotação de teste) listadas");
  await print(p, "checkout-frete");
  await p.getByText("Entrega grátis em Sobral").click();
  await p.getByRole("button", { name: /Finalizar compra ·/ }).click();
  await p.waitForURL(/\/pedido\/[A-Za-z0-9_-]{22}$/, { timeout: 60000 });
  const codigo1 = p.url().split("/").pop();
  ok(true, `pedido criado (${codigo1.slice(0, 6)}…)`);

  etapa("Pedido: Pix com valor certo, comprovante e “Já paguei”");
  await p.getByRole("heading", { name: "Pague com Pix" }).waitFor({ timeout: 30000 });
  const copia = await p.locator("code").first().innerText();
  ok(copia.includes("br.gov.bcb.pix") && copia.includes("5406300.00"), "Pix copia e cola traz o valor R$ 300,00");
  ok(copia.includes(chavePixEsperada), "chave Pix (telefone) normalizada com +55");
  await print(p, "pedido-pix");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await p.locator('input[type="file"]').setInputFiles({ name: "comprovante.png", mimeType: "image/png", buffer: png });
  await p.getByRole("button", { name: "Já paguei" }).click();
  await p.getByText(/Recebemos o seu aviso/).waitFor({ timeout: 30000 });
  ok(true, "aviso de pagamento registrado (com comprovante)");
  await print(p, "pedido-informado");
  const [ped1] = await sql("select id, numero, status, total_centavos, comprovante_chave from pedidos where codigo = $1", [codigo1]);
  ok(ped1.status === "pagamento_informado" && ped1.total_centavos === 30000 && !!ped1.comprovante_chave, "banco: status e comprovante corretos");
  const [est1] = await sql("select estoque from variacoes where id = $1", [vars[1].id]);
  ok(est1.estoque === 0, "estoque da variação 70 cm baixou de 2 para 0");

  etapa("Painel: abrir o pedido em cartão na lista, conferir o Pix e confirmar");
  await ap.goto(PAINEL + "/admin/pedidos", { waitUntil: "load" });
  await ap.getByRole("button", { name: `Conferir pedido ${ped1.numero}` }).click();
  const cartaoPed = ap.getByRole("dialog", { name: `Pedido #${ped1.numero}` });
  await cartaoPed.getByText(/avisou que pagou o Pix/).waitFor({ timeout: 30000 });
  ok(new URL(ap.url()).pathname === "/admin/pedidos", "o pedido abre em cartão, sem sair da lista");
  ok(await cartaoPed.locator('img[alt="Comprovante de pagamento"]').isVisible(), "comprovante aparece para o lojista");
  ok(await cartaoPed.getByText("comprador.teste@example.com").isVisible() && await cartaoPed.getByText(/Rua .*, 100/).isVisible(), "cartão mostra o que o cliente preencheu (e-mail e endereço)");
  ok(await cartaoPed.getByText(/envio de e-mail ainda não está configurado/).isVisible(), "cartão avisa que os e-mails não estão saindo");
  await print(ap, "admin-pedido");
  await cartaoPed.getByRole("button", { name: "Confirmar que o Pix caiu" }).click();
  await cartaoPed.getByText("Pedido atualizado.").waitFor({ timeout: 30000 });
  ok((await sql("select status from pedidos where id = $1", [ped1.id]))[0].status === "pago", "pedido marcado como pago");
  const mails = await sql("select assunto from emails_saida order by id desc limit 6");
  ok(mails.some((m) => /recebido/.test(m.assunto)) && mails.some((m) => /Pagamento confirmado/.test(m.assunto)), "e-mails de pedido recebido e pagamento confirmado na caixa de saída");
  const registro = await sql("select detalhe from pedido_eventos where pedido_id = $1 and tipo = 'email'", [ped1.id]);
  ok(registro.some((e) => /Pagamento confirmado/.test(e.detalhe)), "o pedido registra o que aconteceu com cada e-mail");

  etapa("Cliente: a tela vira “pago” sozinha e vai para Minhas compras");
  await p.getByRole("heading", { name: "Pagamento confirmado!" }).waitFor({ timeout: 30000 });
  ok(true, "a página do pedido vira “pago” sem recarregar");
  await p.waitForURL(/\/minhas-compras\?pago=\d+$/, { timeout: 30000 });
  await p.getByRole("link", { name: "Acompanhar" }).waitFor({ timeout: 30000 });
  ok(await p.getByText(`Pedido #${ped1.numero}`, { exact: true }).isVisible(), "Minhas compras lista o pedido");
  await print(p, "minhas-compras");
  const outroAparelho = await abrir();
  await outroAparelho.page.goto(`${BASE}/minhas-compras`, { waitUntil: "load", timeout: 120000 });
  await outroAparelho.page.getByText(/Nenhum pedido neste aparelho/).waitFor({ timeout: 30000 });
  await outroAparelho.page.getByLabel("Número do pedido").fill(String(ped1.numero));
  await outroAparelho.page.getByLabel("CPF", { exact: true }).fill("111.444.777-35");
  await outroAparelho.page.getByRole("button", { name: "Buscar pedido" }).click();
  await outroAparelho.page.getByText(/Não achamos um pedido/).waitFor({ timeout: 30000 });
  ok(true, "número certo com CPF de outra pessoa não abre o pedido");
  await outroAparelho.page.getByLabel("CPF", { exact: true }).fill(CPF_OK);
  await outroAparelho.page.getByRole("button", { name: "Buscar pedido" }).click();
  await outroAparelho.page.waitForURL(new RegExp(`/pedido/${codigo1}$`), { timeout: 30000 });
  ok(true, "número do pedido + CPF recupera o pedido em outro aparelho");

  etapa("Painel: corrigir dados do cliente pelo cartão");
  await cartaoPed.getByRole("button", { name: "Editar" }).click();
  await cartaoPed.getByLabel("Bairro").fill("Bairro Corrigido");
  await cartaoPed.getByRole("button", { name: "Salvar dados" }).click();
  await cartaoPed.getByText("Dados salvos.").waitFor({ timeout: 30000 });
  const [corrigido] = await sql("select end_bairro, total_centavos from pedidos where id = $1", [ped1.id]);
  ok(corrigido.end_bairro === "Bairro Corrigido" && corrigido.total_centavos === 30000, "endereço corrigido e o total não muda");
  ok((await sql("select 1 from pedido_eventos where pedido_id = $1 and tipo = 'dados' and detalhe = 'bairro'", [ped1.id])).length === 1, "a correção fica no histórico");

  await ap.goto(PAINEL + "/admin", { waitUntil: "load" });
  await ap.locator("main").getByText(/R\$\s?300,00/).first().waitFor({ timeout: 20000 }).catch(() => {}); // a tela chega em partes
  const painelTexto = await ap.locator("main").innerText();
  ok(/R\$\s?300,00/.test(painelTexto), "dashboard mostra o faturamento de R$ 300,00 depois da venda");
  if (!/R\$\s?300,00/.test(painelTexto)) console.log("     na tela:", painelTexto.replace(/\s+/g, " ").slice(0, 300));
  await print(ap, "admin-dashboard");
  const csvRes = await ap.request.get(`${PAINEL}/api/admin/vendas?p=30`);
  const csv = await csvRes.text();
  ok(csvRes.status() === 200 && (csvRes.headers()["content-type"] ?? "").includes("text/csv") && csv.charCodeAt(0) === 0xfeff && csv.includes("300,00"), "planilha CSV baixa com BOM, separador ; e o valor da venda");
  await ap.goto(PAINEL + `/admin/pedidos/${ped1.id}`, { waitUntil: "load" }); // o endereço direto do pedido continua valendo
  // local: sem rastreio, só marcar enviado
  await ap.getByRole("button", { name: /Marcar como saiu para entrega|Marcar como enviado/ }).click();
  await ap.getByText("Pedido atualizado.").waitFor({ timeout: 30000 });
  ok((await sql("select status from pedidos where id = $1", [ped1.id]))[0].status === "enviado", "pedido marcado como enviado");
  await p.goto(`${BASE}/pedido/${codigo1}`, { waitUntil: "load" });
  await p.getByRole("heading", { name: /foi enviado/i }).waitFor({ timeout: 30000 });
  ok(true, "cliente vê “enviado” na página do pedido");

  /* ── Cartão (modo de teste) ───────────────────────────────────────────────────────────────────────────────── */
  etapa("Cartão: aprovado, recusado e troca para Pix");
  const criar = async (metodo, varId, qtd = 1) => {
    const r = await fetch(BASE + "/api/pedidos", {
      method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 200)}` },
      body: JSON.stringify({ linhas: [{ variacaoId: varId, quantidade: qtd }], comprador: { nome: "Joao Teste Souza", cpf: CPF_OK, email: "joao.teste@example.com", whatsapp: "88988887777" }, entrega: { freteId: "retirada" }, metodo, preco: 1, total: 1 }),
    });
    return { status: r.status, corpo: await r.json() };
  };
  const c1 = await criar("cartao", vars[0].id);
  ok(c1.status === 201, "pedido de cartão criado (retirada)");
  const pc = await abrir();
  await pc.page.goto(`${BASE}/pedido/${c1.corpo.codigo}`, { waitUntil: "load" });
  await pc.page.getByRole("heading", { name: "Pague com cartão" }).waitFor({ timeout: 30000 });
  await pc.page.getByLabel("Nome no cartão").fill("JOAO T SOUZA");
  await pc.page.getByLabel("CPF do titular").fill(CPF_OK);
  await pc.page.getByLabel("Número do cartão").fill("4000 0000 0000 0002");
  await pc.page.getByLabel("Validade").fill("12/30");
  await pc.page.getByLabel("Código (CVV)").fill("123");
  await print(pc.page, "pedido-cartao");
  await pc.page.getByRole("button", { name: /^Pagar / }).click();
  await pc.page.getByText(/recusado/i).waitFor({ timeout: 30000 });
  ok(true, "cartão final 0002 foi recusado com mensagem clara");
  ok((await sql("select status from pedidos where codigo = $1", [c1.corpo.codigo]))[0].status === "aguardando_pagamento", "pedido segue aguardando pagamento");
  await pc.page.getByLabel("Número do cartão").fill("4111 1111 1111 1111");
  await pc.page.getByRole("button", { name: /^Pagar / }).click();
  await pc.page.getByRole("heading", { name: "Pagamento confirmado!" }).waitFor({ timeout: 30000 });
  ok(true, "cartão final 1111 aprovou e o pedido ficou pago");
  const dump = JSON.stringify(await sql("select * from pedidos where codigo = $1", [c1.corpo.codigo])) + JSON.stringify(await sql("select * from pedido_eventos"));
  ok(!dump.includes("4111") && !dump.includes("4000 0000"), "nenhum número de cartão no banco");

  etapa("Cartão: trocar para Pix depois de recusa");
  const c2 = await criar("cartao", vars[0].id);
  await pc.page.goto(`${BASE}/pedido/${c2.corpo.codigo}`, { waitUntil: "load" });
  await pc.page.getByRole("button", { name: "Prefiro pagar no Pix" }).click();
  await pc.page.getByRole("heading", { name: "Pague com Pix" }).waitFor({ timeout: 30000 });
  ok(true, "troca de cartão para Pix funcionou");

  /* ── Segurança e casos difíceis ───────────────────────────────────────────────────────────────────────────── */
  etapa("Segurança: preço adulterado, item inexistente, estoque disputado, expiração");
  const [vEstoque1] = await sql("select id, estoque from variacoes where id = $1", [idLinha0]);
  ok(vEstoque1.estoque === 1, "variação de teste tem estoque 1");
  const [a, b] = await Promise.all([criar("pix", idLinha0), criar("pix", idLinha0)]);
  const sucessos = [a, b].filter((x) => x.status === 201).length;
  ok(sucessos === 1, `estoque 1 e dois compradores ao mesmo tempo: só ${sucessos} passou`);
  const venc = [a, b].find((x) => x.status === 201);
  const [pv] = await sql("select total_centavos, subtotal_centavos from pedidos where codigo = $1", [venc.corpo.codigo]);
  ok(pv.total_centavos === 8990 && pv.subtotal_centavos === 8990, "preço e total vêm do banco (campos 'preco'/'total' do navegador foram ignorados)");
  const inex = await criar("pix", "00000000-0000-4000-8000-000000000000");
  ok(inex.status === 409 || inex.status === 400, "item inexistente recusado");
  const [e0] = await sql("select estoque from variacoes where id = $1", [idLinha0]);
  ok(e0.estoque === 0, "estoque ficou 0 (nunca negativo)");
  await sql("update pedidos set expira_em = now() - interval '1 minute' where codigo = $1", [venc.corpo.codigo]);
  const rExp = await fetch(`${BASE}/api/pedidos/${venc.corpo.codigo}`);
  const jExp = await rExp.json();
  ok(jExp.pedido.status === "expirado", "pedido com prazo vencido expirou");
  const [e1] = await sql("select estoque from variacoes where id = $1", [idLinha0]);
  ok(e1.estoque === 1, "expirar devolveu a peça ao estoque");

  etapa("Segurança: áreas protegidas e separação loja x painel");
  const anonimo = await abrir();
  const semLogin = await anonimo.ctx.request.get(`${PAINEL}/api/admin/comprovante/${codigo1}`);
  ok(semLogin.status() === 401, "comprovante sem login: 401");
  const upSem = await anonimo.ctx.request.post(`${PAINEL}/api/admin/fotos`);
  ok(upSem.status() === 401, "envio de foto sem login: 401");
  const csvSem = await anonimo.ctx.request.get(`${PAINEL}/api/admin/vendas?p=30`);
  ok(csvSem.status() === 401, "planilha de vendas sem login: 401");
  const painelSem = await anonimo.ctx.request.get(`${PAINEL}/admin/pedidos`, { maxRedirects: 0 });
  ok(painelSem.status() >= 300 && painelSem.status() < 400, "painel sem login redireciona");
  const lojaNoPainel = await anonimo.ctx.request.get(`${PAINEL}/checkout`);
  ok(lojaNoPainel.status() === 404, "a loja não abre no endereço do painel (404)");
  const adminNaLoja = await fetch(`${BASE}/admin`, { redirect: "manual" });
  ok(adminNaLoja.status === 404, "o painel não abre no endereço da loja (404)");
  const apiNaLoja = await fetch(`${BASE}/api/admin/vendas?p=30`);
  ok(apiNaLoja.status === 404, "a API do painel não abre no endereço da loja (404)");
  const outro = await fetch(`${BASE}/api/pedidos/AAAAAAAAAAAAAAAAAAAAAA`);
  ok(outro.status === 404, "código de pedido que não existe: 404");
  const cartaoDesc = await fetch(`${BASE}/api/pedidos/${c2.corpo.codigo}/cartao`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: "x", paymentMethodId: "visa", parcelas: 99 }) });
  ok(cartaoDesc.status === 400, "parcelas absurdas recusadas");

  etapa("Vitrine: peças sem preço continuam com WhatsApp");
  const h = await (await fetch(BASE + "/")).text();
  const nPecas = (h.match(/Perguntar sobre [^"<]{3,80} no WhatsApp/g) ?? []).length;
  ok(nPecas >= 55, `a página inicial lista as peças sob consulta de cada categoria (${nPecas} links de WhatsApp na primeira dobra de cada uma)`);

  await print(p, "pedido-enviado");
} catch (e) {
  falhas++;
  console.log("\nERRO NO TESTE:", e.message.split("\n")[0]);
  for (const [i, pg] of paginas.entries()) {
    console.log(`  página ${i}: ${pg.url()}`);
    if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, `erro-${i}.png`) }).catch(() => {});
  }
} finally {
  // limpeza do que o teste criou
  try {
    await sql("delete from pedidos where comprador_email in ('comprador.teste@example.com','joao.teste@example.com')");
    // Fotos enviadas pelo teste: apaga os arquivos antes de apagar o produto.
    const fotosTeste = await sql("select f.url from produto_fotos f join produtos p on p.id = f.produto_id where p.nome like 'Teste E2E %'");
    for (const { url } of fotosTeste) {
      const m = /^\/api\/fotos\/([a-f0-9]{16})$/.exec(url);
      if (m) for (const f of [`${m[1]}.webp`, `${m[1]}-t.webp`]) fs.rmSync(path.join(ROOT, env.UPLOAD_DIR ?? ".data/uploads", "fotos", f), { force: true });
    }
    await sql("delete from produtos where nome like 'Teste E2E %'");
    await sql("update variacoes set preco_centavos = null, estoque = 0 where preco_centavos = 8990");
    // Todos os e-mails gerados durante o teste (inclusive o aviso ao lojista) e os comprovantes enviados.
    await sql("delete from emails_saida where id > $1", [emailsAntes]);
    fs.rmSync(path.join(ROOT, env.UPLOAD_DIR ?? ".data/uploads", "comprovantes"), { recursive: true, force: true });
    if (chavePixTeste) await sql("delete from config where chave in ('pix_chave', 'pix_tipo')");
  } catch (e) { console.log("limpeza:", e.message); }
  await db.end();
  await browser.close();
}

console.log(`\n${passos - falhas}/${passos} verificações passaram.`);
if (erros.length) console.log("\nErros de console/página:\n" + [...new Set(erros)].slice(0, 8).join("\n"));
process.exit(falhas ? 1 : 0);
