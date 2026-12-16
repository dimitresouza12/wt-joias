import { erroJson, json, lerJson } from "@/lib/api";
import { aplicarCupom } from "@/lib/cupons";
import { ipDe, podeTentar } from "@/lib/limite";
import { resumirCarrinho, validarLinhas } from "@/lib/pedidos";

/** Prévia do desconto no checkout. O valor cobrado é recalculado na criação do pedido. */
export async function POST(req: Request) {
  try {
    // Limite apertado: sem ele dá para adivinhar códigos por tentativa.
    if (!podeTentar(`cupom:${ipDe(req)}`, 20, 3600_000)) return json({ erro: "Muitas tentativas. Tente mais tarde." }, 429);
    const corpo = await lerJson<{ codigo: string; linhas: unknown }>(req);
    const { itens } = await resumirCarrinho(validarLinhas(corpo.linhas));
    const r = await aplicarCupom(String(corpo.codigo ?? ""), itens);
    if ("erro" in r) return json({ erro: r.erro }, 409);
    return json({ codigo: r.codigo, descontoCentavos: r.descontoCentavos });
  } catch (e) {
    return erroJson(e);
  }
}
