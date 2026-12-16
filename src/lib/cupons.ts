import type { PoolClient } from "pg";
import { q } from "./db";
import { calcularDesconto, codigoCupomValido, normalizarCodigo, type ItemCupom } from "./cupom-regras";

type Linha = {
  id: string; codigo: string; tipo: "porcentagem" | "valor"; valor: number; todas: boolean; minimo_centavos: number;
  usos_max: number | null; ativo: boolean; vencido: boolean;
};

export type CupomAplicado = { id: string; codigo: string; descontoCentavos: number };

/**
 * Confere o cupom contra os itens (preços do banco) e devolve o desconto, ou o motivo para mostrar ao cliente.
 * Dentro de uma transação (`c`), trava o cupom para dois pedidos não gastarem o mesmo último uso.
 */
export async function aplicarCupom(codigo: string, itens: ItemCupom[], c?: PoolClient): Promise<CupomAplicado | { erro: string }> {
  const nome = normalizarCodigo(codigo);
  const ler = async <T>(sql: string, p: unknown[]) => (c ? ((await c.query(sql, p)).rows as T[]) : q<T>(sql, p));
  if (!codigoCupomValido(nome)) return { erro: "Cupom não encontrado." };
  const [cupom] = await ler<Linha>(
    `select id, codigo, tipo, valor, todas, minimo_centavos, usos_max, ativo,
       coalesce(valido_ate < (now() at time zone 'America/Fortaleza')::date, false) as vencido
     from cupons where codigo = $1 ${c ? "for update" : ""}`, [nome]);
  if (!cupom || !cupom.ativo) return { erro: "Cupom não encontrado." };
  if (cupom.vencido) return { erro: "Este cupom venceu." };
  if (cupom.usos_max !== null) {
    const [{ n }] = await ler<{ n: number }>(
      "select count(*)::int as n from pedidos where cupom_id = $1 and status not in ('cancelado', 'expirado', 'reembolsado')", [cupom.id]);
    if (n >= cupom.usos_max) return { erro: "Este cupom já esgotou." };
  }
  const produtos = cupom.todas ? [] : await ler<{ produto_id: string }>("select produto_id from cupom_produtos where cupom_id = $1", [cupom.id]);
  const r = calcularDesconto({ tipo: cupom.tipo, valor: cupom.valor, todas: cupom.todas, minimoCentavos: cupom.minimo_centavos }, itens, new Set(produtos.map((p) => p.produto_id)));
  return "erro" in r ? r : { id: cupom.id, codigo: cupom.codigo, descontoCentavos: r.descontoCentavos };
}
