import { revalidatePath } from "next/cache";
import { erroJson, json, lerJson } from "@/lib/api";
import { ipDe, podeTentar } from "@/lib/limite";
import { criarPedido, type EntradaPedido } from "@/lib/pedidos";

export async function POST(req: Request) {
  try {
    const ip = ipDe(req);
    // 6 pedidos por hora por IP: o bastante para compra normal, pouco para quem tenta esgotar o estoque.
    if (!podeTentar(`pedido:${ip}`, 6, 3600_000)) {
      return json({ erro: "Muitos pedidos em pouco tempo. Tente de novo mais tarde ou fale com a gente pelo WhatsApp." }, 429);
    }
    const corpo = await lerJson<Omit<EntradaPedido, "ip">>(req);
    const p = await criarPedido({ ...corpo, ip });
    revalidatePath("/"); // o estoque mudou
    return json({ codigo: p.codigo, numero: p.numero, totalCentavos: p.totalCentavos }, 201);
  } catch (e) {
    return erroJson(e);
  }
}
