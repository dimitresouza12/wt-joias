import { erroJson, json, lerJson } from "@/lib/api";
import { ipDe, podeTentar } from "@/lib/limite";
import { validarLinhas, verificarLinhas } from "@/lib/pedidos";

/** Preço e estoque atuais de cada linha da sacola. O navegador mostra isto, nunca o que ele mesmo guardou. */
export async function POST(req: Request) {
  try {
    if (!podeTentar(`carrinho:${ipDe(req)}`, 60, 60_000)) return json({ erro: "Muitas consultas. Espere um minuto." }, 429);
    const { linhas } = await lerJson(req);
    return json({ linhas: await verificarLinhas(validarLinhas(linhas)) });
  } catch (e) {
    return erroJson(e);
  }
}
