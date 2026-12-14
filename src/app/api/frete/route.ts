import { erroJson, json, lerJson } from "@/lib/api";
import { getConfig } from "@/lib/config";
import { buscarCep, cotarFrete } from "@/lib/frete";
import { ipDe, podeTentar } from "@/lib/limite";
import { ErroPedido, resumirCarrinho, validarLinhas } from "@/lib/pedidos";
import { cepValido } from "@/lib/util";

/** Opções de frete para o CEP informado, calculadas com o peso e o valor reais da sacola. */
export async function POST(req: Request) {
  try {
    if (!podeTentar(`frete:${ipDe(req)}`, 30, 60_000)) return json({ erro: "Muitas consultas. Espere um minuto." }, 429);
    const { linhas, cep } = await lerJson<{ linhas: unknown; cep: string }>(req);
    if (!cepValido(String(cep ?? ""))) throw new ErroPedido("CEP inválido.");
    const endereco = await buscarCep(String(cep));
    if (!endereco) throw new ErroPedido("CEP não encontrado.", 404);
    const { subtotalCentavos, pesoG } = await resumirCarrinho(validarLinhas(linhas));
    const cfg = await getConfig();
    const r = await cotarFrete(cfg, { cepDestino: endereco.cep, cidadeDestino: endereco.cidade, subtotalCentavos, pesoG });
    return json({ endereco, ...r });
  } catch (e) { return erroJson(e); }
}
