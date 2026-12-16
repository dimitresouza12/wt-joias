/** Contas do cupom, sem banco: o servidor usa para cobrar e o painel para explicar. Dinheiro em centavos. */
import { brl } from "./util";

export type RegraCupom = { tipo: "porcentagem" | "valor"; valor: number; todas: boolean; minimoCentavos: number };
export type ItemCupom = { produtoId: string; precoCentavos: number; quantidade: number };

export const normalizarCodigo = (s: string) => String(s ?? "").trim().toUpperCase().replace(/\s+/g, "");
export const codigoCupomValido = (s: string) => /^[A-Z0-9_-]{3,30}$/.test(s);

/** O pedido nunca fica abaixo disso em peças (Pix e cartão não aceitam cobrar zero). */
const MINIMO_EM_PECAS = 100;

export function calcularDesconto(c: RegraCupom, itens: ItemCupom[], produtos: ReadonlySet<string>): { descontoCentavos: number } | { erro: string } {
  const subtotal = itens.reduce((s, i) => s + i.precoCentavos * i.quantidade, 0);
  if (subtotal < c.minimoCentavos) return { erro: `Este cupom vale a partir de ${brl(c.minimoCentavos)} em peças.` };
  const base = itens.filter((i) => c.todas || produtos.has(i.produtoId)).reduce((s, i) => s + i.precoCentavos * i.quantidade, 0);
  const bruto = c.tipo === "porcentagem" ? Math.round((base * c.valor) / 100) : Math.min(c.valor, base);
  const descontoCentavos = Math.min(bruto, subtotal - MINIMO_EM_PECAS);
  if (descontoCentavos <= 0) return { erro: "Este cupom não vale para as peças do seu carrinho." };
  return { descontoCentavos };
}
