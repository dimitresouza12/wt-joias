import { NextResponse } from "next/server";
import { ErroPedido } from "./pedidos";

export const json = (dados: unknown, status = 200) => NextResponse.json(dados, { status, headers: { "Cache-Control": "no-store" } });

/** Transforma qualquer erro numa resposta JSON sem vazar detalhe interno. */
export function erroJson(e: unknown) {
  if (e instanceof ErroPedido) return json({ erro: e.message }, e.status);
  console.error("[api]", e instanceof Error ? (e.stack ?? e.message) : e);
  return json({ erro: "Algo deu errado do nosso lado. Tente de novo em instantes." }, 500);
}

/** Lê o corpo JSON com limite de tamanho (evita corpo gigante). */
export async function lerJson<T = Record<string, unknown>>(req: Request, maxBytes = 64_000): Promise<T> {
  const txt = await req.text();
  if (txt.length > maxBytes) throw new ErroPedido("Requisição grande demais.", 413);
  try { return JSON.parse(txt) as T; } catch { throw new ErroPedido("Requisição inválida."); }
}
