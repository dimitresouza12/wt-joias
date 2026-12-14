import { Pool, PoolClient, types } from "pg";

// numeric -> number, bigint -> number (valores de loja cabem com folga). Datas ficam como texto AAAA-MM-DD.
types.setTypeParser(1700, (v) => parseFloat(v));
types.setTypeParser(20, (v) => parseInt(v, 10));
types.setTypeParser(1082, (v) => v);

const g = globalThis as unknown as { __pool?: Pool };

function pool(): Pool {
  if (g.__pool) return g.__pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida.");
  const p = new Pool({ connectionString: url, max: 10, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 8_000 });
  // Sem ouvinte, uma conexão ociosa cortada pelo Postgres derrubaria o processo inteiro.
  p.on("error", (e) => console.error("[db] conexão ociosa descartada:", e.message));
  return (g.__pool = p);
}

export async function q<R = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<R[]> {
  return (await pool().query(sql, params)).rows as R[];
}

/** Executa fn numa transação; qualquer erro desfaz tudo. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
