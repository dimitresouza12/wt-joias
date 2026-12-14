// Utilitários de banco: em desenvolvimento sobe um Postgres real (embedded-postgres), cria o banco e aplica as
// migrações. Em produção, aponte DATABASE_URL para o Postgres do Easypanel e rode `npm run db:migrate`.
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import net from "node:net";
import path from "node:path";
import pg from "pg";
import EmbeddedPostgres from "embedded-postgres";

const ROOT = path.resolve(import.meta.dirname, "..");
const DATA_DIR = path.join(ROOT, ".data", "postgres");
const MIGRATIONS_DIR = path.join(ROOT, "db", "migrations");

export const DB_PORT = Number(process.env.PGPORT ?? 5434);
export const DB_NAME = "wtjoias";
export const ADMIN_URL = process.env.DATABASE_URL ?? `postgres://postgres:postgres@localhost:${DB_PORT}/${DB_NAME}`;

function novoServidor(initdbFlags) {
  return new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: "postgres",
    password: "postgres",
    port: DB_PORT,
    persistent: true,
    initdbFlags,
    onLog: () => {},
    onError: (e) => {
      const msg = String(e?.message ?? e);
      if (/FATAL|ERROR/.test(msg)) console.error("[postgres]", msg.trim());
    },
  });
}

function portaOcupada(porta) {
  return new Promise((resolve) => {
    const s = net.connect({ port: porta, host: "127.0.0.1" });
    const fim = (v) => { s.destroy(); resolve(v); };
    s.setTimeout(1500, () => fim(true));
    s.once("connect", () => fim(true));
    s.once("error", () => fim(false));
  });
}

async function respondeComoPostgres() {
  const url = new URL(ADMIN_URL);
  url.pathname = "/postgres";
  const c = new pg.Client({ connectionString: url.toString(), connectionTimeoutMillis: 3000 });
  try { await c.connect(); await c.query("select 1"); return true; } catch { return false; } finally { await c.end().catch(() => {}); }
}

export async function startPostgres() {
  if (await portaOcupada(DB_PORT)) {
    if (await respondeComoPostgres()) {
      console.log(`[db] já existe um Postgres na porta ${DB_PORT}: reaproveitando`);
      return { async stop() { /* quem iniciou é quem encerra */ } };
    }
    throw new Error(`A porta ${DB_PORT} está ocupada por um Postgres antigo que não responde. Encerre o processo postgres.exe desta pasta e rode de novo.`);
  }
  const iniciado = fs.existsSync(path.join(DATA_DIR, "PG_VERSION"));
  let server;
  if (!iniciado) {
    fs.mkdirSync(path.dirname(DATA_DIR), { recursive: true });
    try {
      server = novoServidor(["--encoding=UTF8", "--locale-provider=icu", "--icu-locale=pt-BR", "--locale=C"]);
      await server.initialise();
    } catch {
      fs.rmSync(DATA_DIR, { recursive: true, force: true });
      server = novoServidor(["--encoding=UTF8", "--locale=C"]);
      await server.initialise();
    }
  } else {
    server = novoServidor([]);
  }
  await server.start();
  return server;
}

export async function ensureDatabase() {
  const url = new URL(ADMIN_URL);
  const alvo = url.pathname.slice(1) || DB_NAME;
  url.pathname = "/postgres";
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [alvo]);
    if (!rowCount) {
      const { rows } = await client.query("select datlocprovider from pg_database where datname = 'postgres'");
      const icu = rows[0]?.datlocprovider === "i" ? "locale_provider icu icu_locale 'pt-BR' locale 'C'" : "";
      await client.query(`create database "${alvo}" encoding 'UTF8' template template0 ${icu}`);
    }
  } finally {
    await client.end();
  }
}

export async function migrate(connectionString = ADMIN_URL) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  const aplicadas = [];
  try {
    await client.query("create table if not exists schema_migrations (nome text primary key, aplicada_em timestamptz not null default now())");
    const arquivos = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
    for (const arq of arquivos) {
      const { rowCount } = await client.query("select 1 from schema_migrations where nome = $1", [arq]);
      if (rowCount) continue;
      await client.query("begin");
      try {
        await client.query(fs.readFileSync(path.join(MIGRATIONS_DIR, arq), "utf8"));
        await client.query("insert into schema_migrations (nome) values ($1)", [arq]);
        await client.query("commit");
        aplicadas.push(arq);
      } catch (err) {
        await client.query("rollback");
        throw new Error(`Falha na migração ${arq}: ${err.message}`);
      }
    }
  } finally {
    await client.end();
  }
  return aplicadas;
}

// ---------------------------------------------------------------------------------------------------------------------
// Postgres "destacado": iniciado pelo pg_ctl, fora do ciclo de vida do Node. Se o servidor de desenvolvimento for
// encerrado à força (o Windows não repassa o Ctrl+C aos filhos), o banco continua de pé e íntegro, e a próxima subida
// simplesmente o reaproveita. Para parar: npm run db:stop.

const PG_BIN = path.resolve(ROOT, "node_modules", "@embedded-postgres", `${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`, "native", "bin");
const PG_CTL = path.join(PG_BIN, process.platform === "win32" ? "pg_ctl.exe" : "pg_ctl");

/** O postmaster.pid de um Postgres que morreu à força impede a subida; remove se o processo não existe mais. */
function limparPidVelho() {
  const arq = path.join(DATA_DIR, "postmaster.pid");
  try {
    const pid = Number(fs.readFileSync(arq, "utf8").split(/\r?\n/)[0].trim());
    if (!pid) return;
    try { process.kill(pid, 0); return; } catch (e) { if (e.code === "EPERM") return; }
    fs.rmSync(arq, { force: true });
  } catch { /* sem arquivo */ }
}

export async function startPostgresDestacado() {
  if (await portaOcupada(DB_PORT)) {
    if (await respondeComoPostgres()) return { reaproveitado: true };
    throw new Error(`A porta ${DB_PORT} está ocupada por um Postgres que não responde. Rode "npm run db:stop" ou encerre o postgres.exe desta pasta.`);
  }
  if (!fs.existsSync(path.join(DATA_DIR, "PG_VERSION"))) {
    // Primeira vez: o embedded-postgres cria e inicializa o banco; em seguida entregamos para o modo destacado.
    const server = await startPostgres();
    await server.stop();
  }
  limparPidVelho();
  fs.mkdirSync(path.join(ROOT, ".data", "logs"), { recursive: true });
  // stdio "ignore": sem pipes herdados, senão o Node ficaria esperando o Postgres terminar.
  const r = spawnSync(PG_CTL, ["start", "-D", DATA_DIR, "-o", `-p ${DB_PORT}`, "-l", path.join(ROOT, ".data", "logs", "postgres.log"), "-w", "-t", "90"], { stdio: "ignore", windowsHide: true });
  if (r.status !== 0) throw new Error("pg_ctl start falhou; veja .data/logs/postgres.log");
  return { reaproveitado: false };
}

export function pararPostgresDestacado() {
  return spawnSync(PG_CTL, ["stop", "-D", DATA_DIR, "-m", "fast", "-w", "-t", "30"], { stdio: "ignore", windowsHide: true }).status === 0;
}
