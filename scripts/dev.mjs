// Sobe tudo para desenvolvimento: Postgres real -> banco -> migrações -> catálogo -> Next.js.
// Uso: npm run dev   (Ctrl+C encerra o Next e o Postgres)
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { startPostgresDestacado, ensureDatabase, migrate, ADMIN_URL, DB_PORT } from "./db-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const WEB_PORT = process.env.PORT ?? "3000";

console.log(`[db] iniciando Postgres na porta ${DB_PORT}...`);
const pg = await startPostgresDestacado();
console.log(pg.reaproveitado ? "[db] reaproveitando o Postgres que já está de pé" : "[db] Postgres iniciado (continua de pé ao fechar o site; para parar: npm run db:stop)");
await ensureDatabase();
const aplicadas = await migrate();
if (aplicadas.length) console.log(`[db] migrações aplicadas: ${aplicadas.join(", ")}`);

const tsx = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
const seed = spawnSync(process.execPath, [tsx, "--env-file-if-exists=.env.local", "scripts/seed-catalogo.mts"], { cwd: ROOT, stdio: "inherit", env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? ADMIN_URL } });
if (seed.status !== 0) console.error("[db] o seed do catálogo falhou (veja acima); o site sobe mesmo assim.");

const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const web = spawn(process.execPath, [nextBin, "dev", "--turbopack", "-p", WEB_PORT, "-H", "::"], {
  stdio: "inherit",
  cwd: ROOT,
  env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? ADMIN_URL },
});

let encerrando = false;
async function encerrar(code = 0) {
  if (encerrando) return;
  encerrando = true;
  web.kill();
  process.exit(code); // o Postgres fica de pé de propósito: a próxima subida é instantânea
}
web.on("exit", (code) => encerrar(code ?? 0));
process.on("SIGINT", () => encerrar(0));
process.on("SIGTERM", () => encerrar(0));
