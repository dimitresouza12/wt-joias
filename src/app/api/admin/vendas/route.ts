import { adminOuNull } from "@/lib/auth";
import { getVendas } from "@/lib/dashboard";
import { ROTULO_STATUS, type Status } from "@/lib/pedidos";

export const dynamic = "force-dynamic";

/** Texto seguro para planilha: aspas dobradas e, contra "injeção de fórmula", prefixo num apóstrofo se começar com = + - @. */
const celula = (v: string | number | null | undefined) => {
  let t = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return `"${t.replace(/"/g, '""')}"`;
};
const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" });

/** Vendas confirmadas do período em CSV (separador ";" e UTF-8 com BOM, para abrir direto no Excel em português). */
export async function GET(req: Request) {
  if (!(await adminOuNull())) return new Response("Não autorizado", { status: 401 });
  const dias = Number(new URL(req.url).searchParams.get("p"));
  const vendas = await getVendas(dias);
  const cab = ["Pedido", "Pago em", "Cliente", "E-mail", "Forma de pagamento", "Parcelas", "Entrega", "Cidade", "UF", "Itens", "Subtotal (R$)", "Frete (R$)", "Total (R$)", "Situação", "Cupom", "Desconto (R$)"];
  const linhas = vendas.map((v) => [
    `#${v.numero}`, quando(v.pagoEm), v.nome, v.email, v.metodo === "pix" ? "Pix" : "Cartão", v.parcelas, v.entrega === "retirada" ? "Retirada" : v.entrega === "local" ? "Entrega local" : "Envio",
    v.cidade ?? "", v.uf ?? "", v.itens ?? "", reais(v.subtotal), reais(v.frete), reais(v.total), ROTULO_STATUS[v.status as Status] ?? v.status, v.cupom ?? "", reais(v.desconto),
  ]);
  const csv = "﻿" + [cab, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n") + "\r\n";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="vendas-wt-joias-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
