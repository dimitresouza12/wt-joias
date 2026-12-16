"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { codigoCupomValido, normalizarCodigo } from "@/lib/cupom-regras";
import { q, tx } from "@/lib/db";
import { parseReais } from "@/lib/util";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function voltar(msg: string): never {
  revalidatePath("/admin", "layout");
  redirect(`/admin/cupons?ok=${encodeURIComponent(msg)}`);
}

/** Cria ou altera um cupom. Devolve o erro em vez de redirecionar, para a pessoa não perder o que digitou. */
export async function salvarCupomAction(_: { erro: string } | null, f: FormData): Promise<{ erro: string } | null> {
  await requireAdmin();
  const id = texto(f, "id");
  if (id && !UUID.test(id)) return { erro: "Cupom não encontrado." };

  const codigo = normalizarCodigo(texto(f, "codigo"));
  if (!codigoCupomValido(codigo)) return { erro: "O código precisa ter de 3 a 30 letras ou números, sem espaço nem acento." };

  const tipo = texto(f, "tipo") === "valor" ? "valor" : "porcentagem";
  const bruto = texto(f, "valor");
  const valor = tipo === "valor" ? parseReais(bruto) ?? 0 : Math.trunc(Number(bruto.replace("%", "").replace(",", "."))) || 0;
  if (tipo === "porcentagem" && (valor < 1 || valor > 90)) return { erro: "A porcentagem precisa ficar entre 1 e 90." };
  if (tipo === "valor" && (valor < 1 || valor > 100_000_00)) return { erro: "Informe o desconto em reais, como 50,00." };

  const minimoTexto = texto(f, "minimo");
  const minimo = minimoTexto ? parseReais(minimoTexto) : 0;
  if (minimo === null) return { erro: "Valor mínimo de compra inválido." };

  const usosTexto = texto(f, "usos_max");
  const usos = usosTexto ? Number(usosTexto) : null;
  if (usos !== null && (!Number.isInteger(usos) || usos < 1 || usos > 100_000)) return { erro: "Limite de usos inválido." };

  const validade = texto(f, "valido_ate");
  if (validade && (!/^\d{4}-\d{2}-\d{2}$/.test(validade) || Number.isNaN(Date.parse(validade)))) return { erro: "Data de validade inválida." };

  const todas = texto(f, "vale") !== "pecas";
  const produtos = todas ? [] : [...new Set(f.getAll("produto").map(String).filter((p) => UUID.test(p)))];
  if (!todas && !produtos.length) return { erro: "Escolha pelo menos uma peça, ou marque “A loja toda”." };

  const campos = [codigo, tipo, valor, todas, minimo, usos, validade || null, f.get("ativo") === "on"];
  try {
    await tx(async (c) => {
      let cupomId = id;
      if (cupomId) {
        const r = await c.query("update cupons set codigo=$2, tipo=$3, valor=$4, todas=$5, minimo_centavos=$6, usos_max=$7, valido_ate=$8, ativo=$9 where id=$1", [cupomId, ...campos]);
        if (!r.rowCount) throw new Error("sumiu");
      } else {
        const { rows: [n] } = await c.query("insert into cupons (codigo, tipo, valor, todas, minimo_centavos, usos_max, valido_ate, ativo) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id", campos);
        cupomId = n.id as string;
      }
      await c.query("delete from cupom_produtos where cupom_id = $1", [cupomId]);
      if (produtos.length) await c.query("insert into cupom_produtos (cupom_id, produto_id) select $1, id from produtos where id = any($2::uuid[])", [cupomId, produtos]);
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { erro: `Já existe um cupom com o código ${codigo}.` };
    if (e instanceof Error && e.message === "sumiu") return { erro: "Este cupom não existe mais." };
    throw e;
  }
  voltar(`Cupom ${codigo} salvo.`);
}

export async function apagarCupomAction(f: FormData) {
  await requireAdmin();
  const id = texto(f, "id");
  if (UUID.test(id)) await q("delete from cupons where id = $1", [id]); // os pedidos antigos guardam o código e o desconto
  voltar("Cupom apagado.");
}
