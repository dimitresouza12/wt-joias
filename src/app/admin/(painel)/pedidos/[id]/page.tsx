import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { acaoPedidoAction } from "@/app/admin/acoes";
import { Cartao, Pagina, Selo, css, dataHora, tomStatus } from "@/components/AdminUI/AdminUI";
import { q } from "@/lib/db";
import { podeIr, rotuloStatus, type Status } from "@/lib/pedidos";
import { brl, linkWhatsApp } from "@/lib/util";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const mascCpf = (c: string) => c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
const mascCep = (c: string | null) => (c ? c.replace(/(\d{5})(\d{3})/, "$1-$2") : "");

type Ped = {
  id: string; numero: number; codigo: string; status: Status; metodo: "pix" | "cartao"; comprador_nome: string; comprador_cpf: string; comprador_email: string; comprador_whatsapp: string; desconto_centavos: number; cupom_codigo: string | null; pix_mp_id: string | null;
  entrega_tipo: string; end_cep: string | null; end_logradouro: string | null; end_numero: string | null; end_complemento: string | null; end_bairro: string | null; end_cidade: string | null; end_uf: string | null;
  frete_servico: string | null; frete_prazo_dias: number | null; frete_centavos: number; subtotal_centavos: number; total_centavos: number; parcelas: number;
  comprovante_chave: string | null; pagamento_informado_em: string | null; pago_em: string | null; mp_payment_id: string | null; mp_status: string | null;
  rastreio: string | null; observacao_admin: string; criado_em: string; expira_em: string | null;
};

function BotaoAcao({ id, acao, rotulo, tipo = "sec", extra }: { id: string; acao: string; rotulo: string; tipo?: "pri" | "sec" | "perigo"; extra?: React.ReactNode }) {
  return (
    <form action={acaoPedidoAction} className={css.linha}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="acao" value={acao} />
      {extra}
      <button type="submit" className={tipo === "pri" ? css.botao : tipo === "perigo" ? css.botaoPerigo : css.botaoSec}>{rotulo}</button>
    </form>
  );
}

export default async function PedidoDetalhe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ok, erro } = await searchParams;
  if (!UUID.test(id)) notFound();
  const [p] = await q<Ped>("select * from pedidos where id = $1", [id]);
  if (!p) notFound();
  const [itens, eventos] = await Promise.all([
    q<{ produto_nome: string; variacao_rotulo: string; quantidade: number; preco_centavos: number; foto_url: string | null }>(
      "select produto_nome, variacao_rotulo, quantidade, preco_centavos, foto_url from pedido_itens where pedido_id = $1 order by produto_nome", [id]),
    q<{ quando: string; quem: string; tipo: string; detalhe: string }>("select quando, quem, tipo, detalhe from pedido_eventos where pedido_id = $1 order by quando, id", [id]),
  ]);
  const pode = (s: Status) => podeIr(p.status, s);
  const zap = `55${p.comprador_whatsapp}`;
  const msg = linkWhatsApp(zap, `Olá, ${p.comprador_nome.split(" ")[0]}! Aqui é da WT Joias, sobre o seu pedido #${p.numero}.`);
  const endereco = p.entrega_tipo === "retirada" ? "Retirada na loja"
    : `${p.end_logradouro}, ${p.end_numero}${p.end_complemento ? ` · ${p.end_complemento}` : ""} · ${p.end_bairro} · ${p.end_cidade}/${p.end_uf} · CEP ${mascCep(p.end_cep)}`;

  return (
    <Pagina titulo={`Pedido #${p.numero}`} ok={ok} erro={erro}
      sub={`${dataHora(p.criado_em)} · ${p.metodo === "pix" ? "Pix" : `Cartão em ${p.parcelas}x`}`}
      acoes={<><Selo tom={tomStatus(p.status)}>{rotuloStatus(p.status, p.metodo)}</Selo><Link href="/admin/pedidos" className={css.botaoSec}>← Pedidos</Link></>}>

      {eventos.filter((e) => e.tipo === "alerta").map((e, k) => <p key={k} className={css.alerta} role="alert"><b>Atenção:</b> {e.detalhe}.</p>)}

      {p.status === "pagamento_informado" && p.metodo === "cartao" && (
        <p className={css.alerta}>Cartão de <b>{brl(p.total_centavos)}</b> esperando a resposta do Mercado Pago. O pedido se atualiza sozinho; se ficar parado, confira a cobrança no Mercado Pago antes de marcar como pago ou liberar nova tentativa.</p>
      )}
      {p.status === "pagamento_informado" && p.metodo === "pix" && (
        <div className={css.alerta}>
          <b>O cliente avisou que pagou o Pix de {brl(p.total_centavos)}.</b> Abra o extrato do Inter e confira se entrou esse valor
          {p.comprovante_chave ? " (o comprovante enviado está abaixo; comprovante pode ser falso, o que vale é o extrato)" : ""}.
          {p.expira_em ? ` Confira até ${dataHora(p.expira_em)}: depois disso o pedido expira e as peças voltam para a vitrine.` : ""}
        </div>
      )}
      {p.status === "aguardando_pagamento" && p.metodo === "pix" && <p className={css.alerta}>Aguardando o Pix de <b>{brl(p.total_centavos)}</b>. {p.pix_mp_id ? "O Mercado Pago confirma sozinho quando o cliente pagar." : "Se já caiu no seu banco, pode confirmar mesmo sem o cliente avisar."}{p.expira_em ? ` Expira em ${dataHora(p.expira_em)}.` : ""}</p>}

      <Cartao titulo="O que fazer agora" destaque>
        <div className={css.linha}>
          {pode("pago") && <BotaoAcao id={id} acao="confirmar" rotulo={p.metodo === "pix" ? "Confirmar que o Pix caiu" : "Marcar como pago"} tipo="pri" />}
          {p.status === "pagamento_informado" && <BotaoAcao id={id} acao="nao_localizado" rotulo={p.metodo === "pix" ? "Não encontrei o Pix" : "Não foi cobrado: liberar nova tentativa"} />}
          {p.status === "pago" && <BotaoAcao id={id} acao="separar" rotulo="Começar a separar" />}
          {pode("enviado") && (
            <BotaoAcao id={id} acao="enviar" rotulo={p.entrega_tipo === "envio" ? "Marcar como enviado" : p.entrega_tipo === "retirada" ? "Entreguei (retirada)" : "Marcar como saiu para entrega"} tipo="pri"
              extra={p.entrega_tipo === "envio" ? <input name="rastreio" defaultValue={p.rastreio ?? ""} placeholder="Código de rastreio" className={css.input} style={{ maxWidth: 260 }} aria-label="Código de rastreio" /> : null} />
          )}
          {pode("entregue") && <BotaoAcao id={id} acao="entregar" rotulo="Marcar como entregue" />}
        </div>
        {p.entrega_tipo === "envio" && (p.status === "pago" || p.status === "em_separacao") && (
          <p style={{ margin: "0.8rem 0 0", fontSize: "0.85rem", color: "var(--muted)" }}>
            Gere a etiqueta no <a href="https://web.superfrete.com" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>SuperFrete</a> ({p.frete_servico}) e cole o código de rastreio acima ao marcar como enviado. O cliente recebe o e-mail com o link de rastreio.
          </p>
        )}
        {(pode("cancelado") || pode("reembolsado")) && (
          <div className={css.linha} style={{ marginTop: "1rem", paddingTop: "0.9rem", borderTop: "1px solid var(--border)" }}>
            {pode("cancelado") && <BotaoAcao id={id} acao="cancelar" rotulo="Cancelar pedido (devolve ao estoque)" tipo="perigo" />}
            {pode("reembolsado") && <BotaoAcao id={id} acao="reembolsar" rotulo="Marcar como reembolsado" tipo="perigo" />}
          </div>
        )}
      </Cartao>

      <div className={css.grade2}>
        <Cartao titulo="Cliente">
          <dl className={css.defs}>
            <dt>Nome</dt><dd>{p.comprador_nome}</dd>
            <dt>CPF</dt><dd>{mascCpf(p.comprador_cpf)}</dd>
            <dt>E-mail</dt><dd>{p.comprador_email}</dd>
            <dt>WhatsApp</dt><dd><a href={msg} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", display: "inline-flex", alignItems: "center", minHeight: 44 }}>({p.comprador_whatsapp.slice(0, 2)}) {p.comprador_whatsapp.slice(2)} · abrir conversa</a></dd>
          </dl>
        </Cartao>
        <Cartao titulo="Entrega">
          <dl className={css.defs}>
            <dt>Tipo</dt><dd>{p.frete_servico}{p.frete_prazo_dias ? ` · até ${p.frete_prazo_dias} dias úteis` : ""}</dd>
            <dt>Endereço</dt><dd>{endereco}</dd>
            {p.rastreio && <><dt>Rastreio</dt><dd><a href={`https://rastreio.superfrete.com/#/tracking/${encodeURIComponent(p.rastreio)}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>{p.rastreio}</a></dd></>}
          </dl>
        </Cartao>
      </div>

      <Cartao titulo="Itens">
        <ul className={css.itens} aria-label="Itens do pedido">
          {itens.map((i, k) => (
            <li key={k} className={css.item}>
              {i.foto_url ? <Image src={i.foto_url} alt="" width={56} height={56} unoptimized className={css.itemFoto} /> : <span className={css.itemFoto} aria-hidden="true" />}
              <span className={css.itemTexto}><b>{i.produto_nome}</b><small>{i.variacao_rotulo} · {i.quantidade} × {brl(i.preco_centavos)}</small></span>
              <b className={css.itemTotal}>{brl(i.quantidade * i.preco_centavos)}</b>
            </li>
          ))}
        </ul>
        <dl className={css.totais}>
          <div><dt>Subtotal</dt><dd>{brl(p.subtotal_centavos)}</dd></div>
          {p.desconto_centavos > 0 && <div><dt>Cupom {p.cupom_codigo}</dt><dd>−{brl(p.desconto_centavos)}</dd></div>}
          <div><dt>Frete</dt><dd>{p.frete_centavos ? brl(p.frete_centavos) : "grátis"}</dd></div>
          <div className={css.totalFinal}><dt>Total</dt><dd>{brl(p.total_centavos)}</dd></div>
        </dl>
      </Cartao>

      {p.comprovante_chave && (
        <Cartao titulo="Comprovante enviado pelo cliente">
          <p style={{ margin: "0 0 0.6rem", fontSize: "0.85rem", color: "var(--muted)" }}>Só você vê isto. Confira sempre no extrato do banco.</p>
          {p.comprovante_chave.endsWith(".pdf")
            ? <a className={css.botaoSec} href={`/api/admin/comprovante/${p.codigo}`} target="_blank" rel="noopener noreferrer">Abrir comprovante (PDF)</a>
            // eslint-disable-next-line @next/next/no-img-element
            : <a href={`/api/admin/comprovante/${p.codigo}`} target="_blank" rel="noopener noreferrer"><img src={`/api/admin/comprovante/${p.codigo}`} alt="Comprovante de pagamento" style={{ maxWidth: "100%", maxHeight: 420, border: "1px solid var(--border)", borderRadius: 3 }} /></a>}
        </Cartao>
      )}

      <Cartao titulo="Anotação interna">
        <form action={acaoPedidoAction}>
          <input type="hidden" name="id" value={id} /><input type="hidden" name="acao" value="nota" />
          <textarea name="observacao" defaultValue={p.observacao_admin} className={css.input} placeholder="Só você vê." maxLength={1000} />
          <div className={css.espaco} />
          <button type="submit" className={css.botaoSec}>Salvar anotação</button>
        </form>
      </Cartao>

      <Cartao titulo="Histórico">
        <ul className={css.eventos}>
          {eventos.map((e, k) => <li key={k}><time>{dataHora(e.quando)}</time><span>{e.tipo.replace(/_/g, " ").replace("status:", "→ ")}{e.detalhe ? ` · ${e.detalhe}` : ""}</span><span style={{ color: "var(--muted)" }}>{e.quem}</span></li>)}
        </ul>
      </Cartao>
    </Pagina>
  );
}
