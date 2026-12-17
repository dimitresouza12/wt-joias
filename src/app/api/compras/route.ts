import { erroJson, json, lerJson } from "@/lib/api";
import { ipDe, podeTentar } from "@/lib/limite";
import { expirarPedidos, resumoCompras } from "@/lib/pedidos";

/** "Minhas compras": situação dos pedidos cujos códigos o aparelho do cliente já tem. */
export async function POST(req: Request) {
  try {
    if (!podeTentar(`compras:${ipDe(req)}`, 60, 60_000)) return json({ erro: "Muitas consultas. Espere um minuto." }, 429);
    const { codigos } = await lerJson<{ codigos?: unknown }>(req, 4_000);
    await expirarPedidos();
    return json({ pedidos: await resumoCompras(codigos) });
  } catch (e) {
    return erroJson(e);
  }
}
