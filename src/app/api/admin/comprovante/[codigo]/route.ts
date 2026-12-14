import { adminOuNull } from "@/lib/auth";
import { q } from "@/lib/db";
import { lerComprovante } from "@/lib/arquivos";
import { codigoValido } from "@/lib/pedidos";

export const dynamic = "force-dynamic";

/** Comprovante de Pix: só o administrador logado abre. */
export async function GET(_req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  if (!(await adminOuNull())) return new Response("Não autorizado", { status: 401 });
  const { codigo } = await params;
  if (!codigoValido(codigo)) return new Response("Não encontrado", { status: 404 });
  const [p] = await q<{ comprovante_chave: string | null }>("select comprovante_chave from pedidos where codigo = $1", [codigo]);
  if (!p?.comprovante_chave) return new Response("Não encontrado", { status: 404 });
  const a = await lerComprovante(p.comprovante_chave);
  if (!a) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(a.dados), {
    headers: { "Content-Type": a.tipo, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" },
  });
}
