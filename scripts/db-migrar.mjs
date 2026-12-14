// Aplica as migrações de db/migrations que ainda não rodaram. Só depende do `pg`, para rodar também em produção.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, "..", "db", "migrations");

export async function migrate(connectionString) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  const aplicadas = [];
  try {
    // Trava: se duas instâncias subirem juntas, a segunda espera a primeira terminar.
    await client.query("select pg_advisory_lock(727100)");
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
    await client.end(); // encerrar a conexão solta a trava
  }
  return aplicadas;
}
