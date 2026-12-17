import { erroJson, json, lerJson } from "@/lib/api";
import { ipDe, podeTentar } from "@/lib/limite";
import { buscarCompra } from "@/lib/pedidos";
import { soDigitos } from "@/lib/util";

/** Acha um pedido em outro aparelho pelo número e CPF. Limite apertado por aparelho, por número e por CPF. */
export async function POST(req: Request) {
  try {
    const { numero, cpf } = await lerJson<{ numero?: unknown; cpf?: unknown }>(req, 1_000);
    const pode = podeTentar(`compra-ip:${ipDe(req)}`, 8, 10 * 60_000)
      && podeTentar(`compra-num:${Number(numero)}`, 10, 60 * 60_000)
      && podeTentar(`compra-cpf:${soDigitos(String(cpf ?? ""))}`, 10, 60 * 60_000);
    if (!pode) return json({ erro: "Muitas tentativas. Espere alguns minutos ou chame a gente no WhatsApp." }, 429);
    const codigo = await buscarCompra(numero, cpf);
    if (!codigo) return json({ erro: "Não achamos um pedido com esse número e CPF. Confira os dois." }, 404);
    return json({ codigo });
  } catch (e) {
    return erroJson(e);
  }
}
