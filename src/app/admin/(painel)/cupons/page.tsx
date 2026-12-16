import Link from "next/link";
import { Pagina, css } from "@/components/AdminUI/AdminUI";
import ListaCupons from "@/components/ListaCupons/ListaCupons";
import { q } from "@/lib/db";
import { brl } from "@/lib/util";

type Cupom = { id: string; codigo: string; tipo: string; valor: number; todas: boolean; minimo_centavos: number; usos_max: number | null; validade: string | null; vencido: boolean; ativo: boolean; usos: number; pecas: number };

export default async function Cupons({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const cupons = await q<Cupom>(
    `select c.id, c.codigo, c.tipo, c.valor, c.todas, c.minimo_centavos, c.usos_max, c.ativo,
       to_char(c.valido_ate, 'DD/MM/YYYY') as validade,
       coalesce(c.valido_ate < (now() at time zone 'America/Fortaleza')::date, false) as vencido,
       (select count(*)::int from pedidos p where p.cupom_id = c.id and p.status not in ('cancelado','expirado','reembolsado')) as usos,
       (select count(*)::int from cupom_produtos x where x.cupom_id = c.id) as pecas
     from cupons c order by c.criado_em desc`);

  return (
    <Pagina titulo="Cupons" sub="Códigos de desconto que o cliente digita no carrinho." ok={ok}
      acoes={<Link href="/admin/cupons/novo" className={css.botao}>+ Novo cupom</Link>}>
      <ListaCupons cupons={cupons.map((c) => ({
        id: c.id,
        codigo: c.codigo,
        desconto: c.tipo === "porcentagem" ? `${c.valor}% de desconto` : `${brl(c.valor)} de desconto`,
        detalhes: [
          c.todas ? "Loja toda" : `${c.pecas} ${c.pecas === 1 ? "peça" : "peças"}`,
          c.minimo_centavos ? `a partir de ${brl(c.minimo_centavos)}` : "",
          c.validade ? `até ${c.validade}` : "",
          `${c.usos}${c.usos_max ? ` de ${c.usos_max}` : ""} ${c.usos === 1 && !c.usos_max ? "uso" : "usos"}`,
        ].filter(Boolean).join(" · "),
        situacao: !c.ativo ? "Desligado" : c.vencido ? "Vencido" : c.usos_max && c.usos >= c.usos_max ? "Esgotado" : !c.todas && !c.pecas ? "Sem peças" : "Ativo",
      }))} />
    </Pagina>
  );
}
