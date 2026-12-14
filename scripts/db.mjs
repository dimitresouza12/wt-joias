// Comandos de banco.
//   npm run db:migrate   aplica as migrações em DATABASE_URL (use em produção, no Easypanel)
//   npm run db:setup     sobe o Postgres de desenvolvimento, cria o banco, migra e encerra
//   npm run db:stop      para o Postgres de desenvolvimento
//   npm run db:reset     APAGA o banco de desenvolvimento (.data/postgres) e recria do zero
import fs from "node:fs";
import path from "node:path";
import { startPostgresDestacado, pararPostgresDestacado, ensureDatabase, migrate, ADMIN_URL } from "./db-lib.mjs";

const cmd = process.argv[2];
const dataDir = path.resolve(import.meta.dirname, "..", ".data", "postgres");

if (cmd === "migrate") {
  const aplicadas = await migrate(ADMIN_URL);
  console.log(aplicadas.length ? `Aplicadas: ${aplicadas.join(", ")}` : "Nada a migrar.");
} else if (cmd === "setup" || cmd === "reset") {
  if (cmd === "reset") {
    if (process.env.DATABASE_URL && !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) {
      console.error("db:reset só roda no banco local de desenvolvimento.");
      process.exit(1);
    }
    pararPostgresDestacado();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
  await startPostgresDestacado();
  await ensureDatabase();
  console.log("Migrações:", (await migrate()).join(", ") || "nenhuma nova");
} else if (cmd === "stop") {
  console.log(pararPostgresDestacado() ? "Postgres parado." : "Não havia Postgres rodando (ou não consegui parar).");
} else {
  console.log("Uso: node scripts/db.mjs <migrate|setup|stop|reset>");
  process.exit(1);
}
