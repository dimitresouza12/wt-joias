import { json } from "@/lib/api";
import { buscarCep } from "@/lib/frete";
import { ipDe, podeTentar } from "@/lib/limite";

export async function GET(req: Request, { params }: { params: Promise<{ cep: string }> }) {
  if (!podeTentar(`cep:${ipDe(req)}`, 40, 60_000)) return json({ erro: "Muitas consultas. Espere um minuto." }, 429);
  const { cep } = await params;
  const e = await buscarCep(cep);
  return e ? json(e) : json({ erro: "CEP não encontrado." }, 404);
}
