import crypto from "node:crypto";
import { cache } from "react";
import bcrypt from "bcryptjs";
import { q, tx } from "./db";

/**
 * Acessos do painel. A conta mais antiga (criada na subida do site com ADMIN_EMAIL) é a principal: só ela convida e
 * remove. Cadastro só por convite, porque o painel mostra pedidos, CPFs e a chave Pix.
 */
export const HORAS_CONVITE = 48;
const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export const ehPrincipal = cache(async (adminId: string): Promise<boolean> => {
  const [a] = await q<{ id: string }>("select id from admins order by criado_em, id limit 1");
  return a?.id === adminId;
});

export const listarAcessos = () => q<{ id: string; email: string; nome: string }>("select id, email, nome from admins order by criado_em, id");
export const listarConvites = () => q<{ email: string }>("select email from admin_convites where expira_em > now() order by criado_em");

/** Devolve o token do convite (só aparece agora) ou null se o e-mail já tem acesso. Um convite novo anula o anterior. */
export async function criarConvite(email: string, criadoPor: string): Promise<string | null> {
  const e = email.trim().toLowerCase();
  if ((await q("select 1 from admins where email = $1", [e])).length) return null;
  const token = crypto.randomBytes(32).toString("base64url");
  await q(
    `insert into admin_convites (token_hash, email, expira_em, criado_por) values ($1, $2, now() + make_interval(hours => $3), $4)
     on conflict (email) do update set token_hash = excluded.token_hash, expira_em = excluded.expira_em, criado_por = excluded.criado_por, criado_em = now()`,
    [hash(token), e, HORAS_CONVITE, criadoPor],
  );
  return token;
}

export async function buscarConvite(token: string): Promise<{ email: string } | null> {
  const [c] = await q<{ email: string }>("select email from admin_convites where token_hash = $1 and expira_em > now()", [hash(token)]);
  return c ?? null;
}

/** Cria a conta e gasta o convite numa só transação. Devolve o e-mail, ou null se o convite não vale mais. */
export async function aceitarConvite(token: string, nome: string, senha: string): Promise<string | null> {
  const senhaHash = await bcrypt.hash(senha, 12);
  return tx(async (c) => {
    const { rows: [convite] } = await c.query<{ email: string }>(
      "delete from admin_convites where token_hash = $1 and expira_em > now() returning email", [hash(token)]);
    if (!convite) return null;
    const { rowCount } = await c.query(
      "insert into admins (email, nome, senha_hash) values ($1, $2, $3) on conflict (email) do nothing", [convite.email, nome, senhaHash]);
    return rowCount ? convite.email : null;
  });
}

export const cancelarConvite = (email: string) => q("delete from admin_convites where email = $1", [email]);
export const removerAcesso = (id: string) => q("delete from admins where id::text = $1", [id]);
