import CuponsPainel from "@/components/CuponsPainel/CuponsPainel";
import type { PecaOpcao } from "@/components/CupomForm/CupomForm";
import { q } from "@/lib/db";
import { brl } from "@/lib/util";

type Cupom = { id: string; codigo: string; tipo: "porcentagem" | "valor"; valor: number; todas: boolean; minimo_centavos: number; usos_max: number | null; validade: string | null; validade_iso: string | null; vencido: boolean; ativo: boolean; usos: number; produtos: string[] };

const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export default async function Cupons() {
  const [cupons, pecas] = await Promise.all([
    q<Cupom>(
      `select c.id, c.codigo, c.tipo, c.valor, c.todas, c.minimo_centavos, c.usos_max, c.ativo,
         to_char(c.valido_ate, 'DD/MM/YYYY') as validade, to_char(c.valido_ate, 'YYYY-MM-DD') as validade_iso,
         coalesce(c.valido_ate < (now() at time zone 'America/Fortaleza')::date, false) as vencido,
         (select count(*)::int from pedidos p where p.cupom_id = c.id and p.status not in ('cancelado','expirado','reembolsado')) as usos,
         array(select x.produto_id::text from cupom_produtos x where x.cupom_id = c.id) as produtos
       from cupons c order by c.criado_em desc`),
    q<PecaOpcao>("select p.id, p.nome, c.titulo as categoria from produtos p join categorias c on c.id = p.categoria_id order by c.ordem, p.ordem, p.nome"),
  ]);

  return (
    <CuponsPainel pecas={pecas} cupons={cupons.map((c) => ({
      dados: {
        id: c.id, codigo: c.codigo, tipo: c.tipo, valor: c.tipo === "valor" ? reais(c.valor) : String(c.valor), todas: c.todas,
        minimo: c.minimo_centavos ? reais(c.minimo_centavos) : "", usos: c.usos_max ? String(c.usos_max) : "", validade: c.validade_iso ?? "", ativo: c.ativo,
        produtos: c.produtos,
      },
      desconto: c.tipo === "porcentagem" ? `${c.valor}% de desconto` : `${brl(c.valor)} de desconto`,
      detalhes: [
        c.todas ? "Loja toda" : `${c.produtos.length} ${c.produtos.length === 1 ? "peça" : "peças"}`,
        c.minimo_centavos ? `a partir de ${brl(c.minimo_centavos)}` : "",
        c.validade ? `até ${c.validade}` : "",
        `${c.usos}${c.usos_max ? ` de ${c.usos_max}` : ""} ${c.usos === 1 && !c.usos_max ? "uso" : "usos"}`,
      ].filter(Boolean).join(" · "),
      situacao: !c.ativo ? "Desligado" : c.vencido ? "Vencido" : c.usos_max && c.usos >= c.usos_max ? "Esgotado" : !c.todas && !c.produtos.length ? "Sem peças" : "Ativo",
    }))} />
  );
}
