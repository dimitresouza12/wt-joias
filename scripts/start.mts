// Subida em produção (`npm start`, usado pela Easypanel). Prepara o banco e só então liga o site:
//  1. espera o Postgres responder; 2. aplica as migrações; 3. importa o catálogo se o banco estiver vazio;
//  4. cria o primeiro acesso do painel (ADMIN_EMAIL / ADMIN_PASSWORD) se ainda não existir nenhum.
// Se o banco falhar, o site sobe assim mesmo (a vitrine tem catálogo de reserva) e o erro fica no log.
import { spawn } from "node:child_process";
import path from "node:path";
import pg from "pg";

try { process.loadEnvFile(".env.local"); } catch { /* em produção as variáveis vêm da Easypanel */ }

const log = (m: string) => console.log(`[subida] ${m}`);

async function esperarBanco(url: string) {
  for (let t = 1; ; t++) {
    const c = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
    try {
      await c.connect();
      return;
    } catch (e) {
      if (t >= 15) throw e;
      log(`o banco ainda não respondeu (tentativa ${t} de 15)`);
      await new Promise((r) => setTimeout(r, 2000));
    } finally {
      await c.end().catch(() => {});
    }
  }
}

async function prepararBanco(url: string) {
  await esperarBanco(url);
  const { migrate } = await import("./db-migrar.mjs");
  const aplicadas: string[] = await migrate(url);
  log(aplicadas.length ? `estrutura criada/atualizada: ${aplicadas.join(", ")}` : "estrutura do banco em dia");

  const { seedCatalogo, criarAdmin } = await import("./seed-catalogo.mts");
  const r = await seedCatalogo();
  log(r ? `catálogo importado: ${r.categorias} categorias e ${r.produtos} peças` : "catálogo já existe, nada importado");

  const c = new pg.Client({ connectionString: url });
  await c.connect();
  const { rows } = await c.query("select count(*)::int as n from admins").finally(() => c.end());
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: senha } = process.env;
  if (rows[0].n > 0) log("acesso do painel já existe (a senha não é alterada aqui)");
  else if (email && senha) {
    await criarAdmin(email, senha);
    log("primeiro acesso do painel criado");
  } else log("ATENÇÃO: sem acesso ao painel. Defina ADMIN_EMAIL e ADMIN_PASSWORD (10 caracteres ou mais) e implante de novo.");
}

if ((process.env.AUTH_SECRET ?? "").length < 32) log("ATENÇÃO: AUTH_SECRET precisa ter 32 caracteres ou mais (sem isso o painel não faz login).");
if (!process.env.UPLOAD_DIR) log("ATENÇÃO: sem UPLOAD_DIR as fotos enviadas se perdem a cada implantação.");
if (!process.env.PAINEL_HOST) log("ATENÇÃO: sem PAINEL_HOST o painel não fica separado da loja.");

const url = process.env.DATABASE_URL;
if (!url) log("ATENÇÃO: sem DATABASE_URL o site abre só como vitrine (sem vendas e sem painel).");
else await prepararBanco(url).catch((e) => log(`ERRO no banco: ${e instanceof Error ? e.message : e}`));

const next = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const web = spawn(process.execPath, [next, "start", ...process.argv.slice(2)], { stdio: "inherit" });
for (const sinal of ["SIGINT", "SIGTERM"] as const) process.on(sinal, () => web.kill(sinal));
web.on("exit", (codigo) => process.exit(codigo ?? 0));
