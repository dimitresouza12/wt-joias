import { erroJson, json } from "@/lib/api";
import { configPagamentoPublica } from "@/lib/pagamento";

export async function GET() {
  try {
    return json(await configPagamentoPublica());
  } catch (e) {
    return erroJson(e);
  }
}
