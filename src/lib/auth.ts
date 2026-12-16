import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { q } from "./db";
import { podeTentar } from "./limite";

const COOKIE = "wt_admin";
const MAX_AGE = 60 * 60 * 24 * 7;

export type Admin = { id: string; email: string; nome: string };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET (32+ caracteres) é obrigatório em produção.");
    return new TextEncoder().encode("dev-only-secret-change-me-0123456789abcdef");
  }
  return new TextEncoder().encode(s);
}

// Hash de mentira (gerado uma vez): a comparação sempre roda, então o tempo não revela se o e-mail existe.
let hashFalso: string | null = null;
const getHashFalso = () => (hashFalso ??= bcrypt.hashSync("senha-que-nao-existe", 12));

export type ResultadoLogin = { ok: true } | { ok: false; erro: string };

export async function entrar(email: string, senha: string, ip: string): Promise<ResultadoLogin> {
  if (!podeTentar(`login:ip:${ip}`, 10, 15 * 60_000) || !podeTentar(`login:email:${email.toLowerCase()}`, 6, 15 * 60_000)) {
    return { ok: false, erro: "Muitas tentativas. Espere 15 minutos e tente de novo." };
  }
  const [a] = await q<{ id: string; senha_hash: string }>("select id, senha_hash from admins where email = lower($1)", [email.trim()]);
  const certo = await bcrypt.compare(senha, a?.senha_hash ?? getHashFalso());
  if (!a || !certo) return { ok: false, erro: "E-mail ou senha incorretos." };

  const token = await new SignJWT({ uid: a.id })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "0",
    path: "/",
    maxAge: MAX_AGE,
  });
  return { ok: true };
}

export async function sair() {
  (await cookies()).delete(COOKIE);
}

/** Admin logado ou null. A sessão confere no banco: trocar a senha derruba logins antigos. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const [a] = await q<{ id: string; email: string; nome: string; senha_alterada_em: Date | null }>(
      "select id, email, nome, senha_alterada_em from admins where id = $1", [String(payload.uid)]);
    if (!a) return null;
    if (a.senha_alterada_em && payload.iat && new Date(a.senha_alterada_em).getTime() > payload.iat * 1000 + 1000) return null;
    return { id: a.id, email: a.email, nome: a.nome };
  } catch {
    return null;
  }
});

export async function requireAdmin(): Promise<Admin> {
  const a = await getAdmin();
  if (!a) redirect("/admin/login");
  return a;
}

/** Para Route Handlers: devolve 401 em vez de redirecionar. */
export async function adminOuNull() {
  return getAdmin();
}

export async function trocarSenha(adminId: string, atual: string, nova: string): Promise<ResultadoLogin> {
  if (nova.length < 10) return { ok: false, erro: "A nova senha precisa ter pelo menos 10 caracteres." };
  const [a] = await q<{ senha_hash: string }>("select senha_hash from admins where id = $1", [adminId]);
  if (!a || !(await bcrypt.compare(atual, a.senha_hash))) return { ok: false, erro: "A senha atual não confere." };
  await q("update admins set senha_hash = $1, senha_alterada_em = now() where id = $2", [await bcrypt.hash(nova, 12), adminId]);
  return { ok: true };
}

/** Pede a senha de novo antes de ações sensíveis (ex.: trocar a chave Pix). */
export async function confirmarSenha(adminId: string, senha: string): Promise<boolean> {
  if (!podeTentar(`senha:${adminId}`, 8, 15 * 60_000)) return false;
  const [a] = await q<{ senha_hash: string }>("select senha_hash from admins where id = $1", [adminId]);
  return !!a && (await bcrypt.compare(senha, a.senha_hash));
}
