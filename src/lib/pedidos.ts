import crypto from "node:crypto";
import type { PoolClient } from "pg";
import { q, tx } from "./db";
import { getConfig, type Config } from "./config";
import { podeTentar } from "./limite";
import { cotarFrete, opcoesLocais, type OpcaoFrete } from "./frete";
import { aplicarCupom } from "./cupons";
import { consultarPagamento, pixAutomatico, pixDisponivel } from "./mp";
import { emailConfigurado, emailEnviado, emailNovoPedidoLojista, emailPagamentoConfirmado, emailPedidoRecebido, enviarEmail, type Email, type ResumoPedido } from "./email";
import { cepValido, cpfValido, emailValido, soDigitos, whatsappValido } from "./util";

export type Status = "aguardando_pagamento" | "pagamento_informado" | "pago" | "em_separacao" | "enviado" | "entregue" | "expirado" | "cancelado" | "reembolsado";

export const ROTULO_STATUS: Record<Status, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  pagamento_informado: "Pagamento informado",
  pago: "Pago",
  em_separacao: "Em separação",
  enviado: "Enviado",
  entregue: "Entregue",
  expirado: "Expirado",
  cancelado: "Cancelado",
  reembolsado: "Reembolsado",
};

const TRANSICOES: Record<Status, Status[]> = {
  aguardando_pagamento: ["pagamento_informado", "pago", "expirado", "cancelado"],
  pagamento_informado: ["pago", "aguardando_pagamento", "expirado", "cancelado"],
  pago: ["em_separacao", "enviado", "cancelado", "reembolsado"],
  em_separacao: ["enviado", "cancelado", "reembolsado"],
  enviado: ["entregue", "reembolsado"],
  entregue: ["reembolsado"],
  expirado: [],
  cancelado: [],
  reembolsado: [],
};
export const podeIr = (de: Status, para: Status) => TRANSICOES[de]?.includes(para) ?? false;
/** Nome do estado para o lojista: "pagamento informado" no cartão é a análise do Mercado Pago. */
export const rotuloStatus = (s: Status, metodo: string) => (s === "pagamento_informado" && metodo === "cartao" ? "Cartão em análise" : ROTULO_STATUS[s]);

/** Depois de "Já paguei" no Pix manual, o lojista tem este prazo para conferir; antes, as peças ficavam presas. */
export const HORAS_PARA_CONFERIR_PIX = 72;
/** Cobrança sem resposta: tempo de espera pelo aviso do Mercado Pago antes de liberar nova tentativa. */
export const MINUTOS_SEM_RESPOSTA_CARTAO = 15;
const PAGOS: Status[] = ["pago", "em_separacao", "enviado", "entregue", "reembolsado"];

export class ErroPedido extends Error {
  constructor(msg: string, public status = 400) { super(msg); }
}

export const novoCodigo = () => crypto.randomBytes(16).toString("base64url");
export const codigoValido = (c: string) => /^[A-Za-z0-9_-]{22}$/.test(c);

export async function evento(c: PoolClient | null, pedidoId: string, quem: string, tipo: string, detalhe = "") {
  const sql = "insert into pedido_eventos (pedido_id, quem, tipo, detalhe) values ($1,$2,$3,$4)";
  if (c) await c.query(sql, [pedidoId, quem, tipo, detalhe]); else await q(sql, [pedidoId, quem, tipo, detalhe]);
}

/* ── Itens do carrinho, sempre recalculados no servidor ─────────────────────────────────────────────────────── */

export type LinhaCarrinho = { variacaoId: string; quantidade: number };
export type ItemCalculado = {
  variacaoId: string; produtoId: string; produtoNome: string; rotulo: string; fotoUrl: string | null; precoCentavos: number; quantidade: number; pesoG: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validarLinhas(linhas: unknown): LinhaCarrinho[] {
  if (!Array.isArray(linhas) || !linhas.length) throw new ErroPedido("Seu carrinho está vazio.");
  if (linhas.length > 30) throw new ErroPedido("Muitos itens de uma vez. Finalize este pedido e faça outro.");
  const vistos = new Set<string>();
  return linhas.map((l) => {
    const id = String((l as LinhaCarrinho)?.variacaoId ?? "");
    const quantidade = Number((l as LinhaCarrinho)?.quantidade);
    if (!UUID.test(id) || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 20) throw new ErroPedido("Item inválido no carrinho.");
    if (vistos.has(id)) throw new ErroPedido("Item repetido no carrinho.");
    vistos.add(id);
    return { variacaoId: id, quantidade };
  });
}

type LinhaVar = {
  id: string; produto_id: string; rotulo: string; preco_centavos: number | null; preco_promo_centavos: number | null; estoque: number; peso_g: number | null;
  ativo: boolean; produto_nome: string; produto_ativo: boolean; categoria_visivel: boolean; foto: string | null;
};

/** Lê as variações (com trava de linha dentro da transação, se `c` for passado) e monta os itens com preço do banco. */
async function carregarItens(linhas: LinhaCarrinho[], c?: PoolClient): Promise<ItemCalculado[]> {
  const sql = `select v.id, v.produto_id, v.rotulo, v.preco_centavos, v.preco_promo_centavos, v.estoque, v.peso_g, v.ativo,
      p.nome as produto_nome, p.ativo as produto_ativo, ca.visivel as categoria_visivel,
      (select url from produto_fotos f where f.produto_id = p.id order by f.ordem, f.id limit 1) as foto
    from variacoes v join produtos p on p.id = v.produto_id join categorias ca on ca.id = p.categoria_id
    where v.id = any($1) ${c ? "order by v.id for update of v" : ""}`;
  const ids = linhas.map((l) => l.variacaoId);
  const rows = c ? (await c.query(sql, [ids])).rows as LinhaVar[] : await q<LinhaVar>(sql, [ids]);
  const porId = new Map(rows.map((r) => [r.id, r]));
  return linhas.map((l) => {
    const v = porId.get(l.variacaoId);
    if (!v || !v.ativo || !v.produto_ativo || !v.categoria_visivel || !v.preco_centavos) throw new ErroPedido("Uma das peças não está mais disponível. Atualize o carrinho.", 409);
    if (v.estoque < l.quantidade) throw new ErroPedido(v.estoque <= 0 ? `“${v.produto_nome}” esgotou.` : `Só temos ${v.estoque} de “${v.produto_nome}” (${v.rotulo}).`, 409);
    const promo = v.preco_promo_centavos && v.preco_promo_centavos < v.preco_centavos ? v.preco_promo_centavos : null;
    return { variacaoId: v.id, produtoId: v.produto_id, produtoNome: v.produto_nome, rotulo: v.rotulo, fotoUrl: v.foto, precoCentavos: promo ?? v.preco_centavos, quantidade: l.quantidade, pesoG: v.peso_g ?? 0 };
  });
}

export type LinhaVerificada = {
  variacaoId: string; disponivel: boolean; motivo?: string; produtoNome: string; rotulo: string; fotoUrl: string | null; precoCentavos: number; precoCheioCentavos?: number; estoque: number;
};

/** Como carregarItens, mas sem lançar erro: devolve o estado de cada linha (para a sacola avisar o que mudou). */
export async function verificarLinhas(linhas: LinhaCarrinho[]): Promise<LinhaVerificada[]> {
  const rows = await q<LinhaVar>(
    `select v.id, v.rotulo, v.preco_centavos, v.preco_promo_centavos, v.estoque, v.peso_g, v.ativo,
      p.nome as produto_nome, p.ativo as produto_ativo, ca.visivel as categoria_visivel,
      (select url from produto_fotos f where f.produto_id = p.id order by f.ordem, f.id limit 1) as foto
    from variacoes v join produtos p on p.id = v.produto_id join categorias ca on ca.id = p.categoria_id where v.id = any($1)`,
    [linhas.map((l) => l.variacaoId)]);
  const porId = new Map(rows.map((r) => [r.id, r]));
  return linhas.map((l): LinhaVerificada => {
    const v = porId.get(l.variacaoId);
    if (!v || !v.ativo || !v.produto_ativo || !v.categoria_visivel || !v.preco_centavos) {
      return { variacaoId: l.variacaoId, disponivel: false, motivo: "Esta peça não está mais à venda.", produtoNome: v?.produto_nome ?? "Peça", rotulo: v?.rotulo ?? "", fotoUrl: v?.foto ?? null, precoCentavos: 0, estoque: 0 };
    }
    const promo = v.preco_promo_centavos && v.preco_promo_centavos < v.preco_centavos ? v.preco_promo_centavos : null;
    const base = { variacaoId: v.id, produtoNome: v.produto_nome, rotulo: v.rotulo, fotoUrl: v.foto, precoCentavos: promo ?? v.preco_centavos, precoCheioCentavos: promo ? v.preco_centavos : undefined, estoque: v.estoque };
    if (v.estoque < 1) return { ...base, disponivel: false, motivo: "Esgotou." };
    if (v.estoque < l.quantidade) return { ...base, disponivel: true, motivo: `Só temos ${v.estoque} em estoque.` };
    return { ...base, disponivel: true };
  });
}

export function totaisDe(itens: ItemCalculado[], cfg: Config) {
  const subtotalCentavos = itens.reduce((s, i) => s + i.precoCentavos * i.quantidade, 0);
  const pesoG = cfg.peso_embalagem_g + itens.reduce((s, i) => s + (i.pesoG || 0) * i.quantidade, 0);
  return { subtotalCentavos, pesoG };
}

/** Prévia do carrinho (preços atuais do banco) para o navegador exibir sem confiar no que ele guardou. */
export async function resumirCarrinho(linhas: LinhaCarrinho[]) {
  const itens = await carregarItens(linhas);
  const cfg = await getConfig();
  return { itens, ...totaisDe(itens, cfg) };
}

/* ── Criação do pedido ──────────────────────────────────────────────────────────────────────────────────────── */

export type EntradaPedido = {
  linhas: unknown;
  comprador: { nome: string; cpf: string; email: string; whatsapp: string };
  entrega: {
    freteId: string;
    endereco?: { cep: string; logradouro: string; numero: string; complemento?: string; bairro: string; cidade: string; uf: string };
  };
  metodo: "pix" | "cartao";
  cupom?: string;
  ip: string;
};

function validarComprador(c: EntradaPedido["comprador"]) {
  const nome = (c.nome ?? "").trim().replace(/\s+/g, " ");
  if (nome.length < 5 || !nome.includes(" ") || nome.length > 120) throw new ErroPedido("Informe o seu nome completo.");
  if (!cpfValido(c.cpf ?? "")) throw new ErroPedido("CPF inválido.");
  if (!emailValido((c.email ?? "").trim())) throw new ErroPedido("E-mail inválido.");
  const zap = whatsappValido(c.whatsapp ?? "");
  if (!zap) throw new ErroPedido("WhatsApp inválido. Use o DDD e o número.");
  return { nome, cpf: soDigitos(c.cpf), email: c.email.trim().toLowerCase(), whatsapp: zap };
}

export async function criarPedido(e: EntradaPedido) {
  const cfg = await getConfig();
  await expirarPedidos();
  const linhas = validarLinhas(e.linhas);
  const comprador = validarComprador(e.comprador);
  if (e.metodo !== "pix" && e.metodo !== "cartao") throw new ErroPedido("Forma de pagamento inválida.");
  if (e.metodo === "pix" && !pixDisponivel(cfg)) throw new ErroPedido("O Pix ainda não está configurado. Fale com a gente pelo WhatsApp.", 503);

  // Frete: refeito aqui com os dados do banco; o que o navegador mostrou não vale.
  const previa = await carregarItens(linhas);
  const { subtotalCentavos, pesoG } = totaisDe(previa, cfg);
  let opcao: OpcaoFrete | undefined;
  let end = e.entrega.endereco;
  if (e.entrega.freteId === "retirada") {
    opcao = opcoesLocais(cfg, { cepDestino: "", cidadeDestino: "", subtotalCentavos, pesoG }).find((o) => o.id === "retirada");
    end = undefined;
  } else {
    if (!end || !cepValido(end.cep) || !end.logradouro?.trim() || !end.numero?.trim() || !end.bairro?.trim() || !end.cidade?.trim() || end.uf?.trim().length !== 2) {
      throw new ErroPedido("Confira o endereço de entrega.");
    }
    const res = await cotarFrete(cfg, { cepDestino: end.cep, cidadeDestino: end.cidade, subtotalCentavos, pesoG });
    opcao = res.opcoes.find((o) => o.id === e.entrega.freteId);
  }
  if (!opcao) throw new ErroPedido("A opção de frete escolhida não está mais disponível. Escolha de novo.", 409);

  const codigo = novoCodigo();
  const validadeMs = e.metodo === "pix" && pixAutomatico(cfg) ? Math.max(30, cfg.pix_expira_minutos) * 60_000 : cfg.prazo_pedido_horas * 3600_000;
  const expira = new Date(Date.now() + validadeMs);

  const pedido = await tx(async (c) => {
    const itens = await carregarItens(linhas, c); // trava as linhas e confere estoque
    for (const i of itens) {
      const r = await c.query("update variacoes set estoque = estoque - $1 where id = $2 and estoque >= $1", [i.quantidade, i.variacaoId]);
      if (!r.rowCount) throw new ErroPedido(`“${i.produtoNome}” esgotou.`, 409);
    }
    const sub = itens.reduce((s, i) => s + i.precoCentavos * i.quantidade, 0);
    let cupom: { id: string; codigo: string; descontoCentavos: number } | null = null;
    if (e.cupom?.trim()) {
      const r = await aplicarCupom(e.cupom, itens, c);
      if ("erro" in r) throw new ErroPedido(r.erro, 409);
      cupom = r;
    }
    const desconto = cupom?.descontoCentavos ?? 0;
    const total = sub - desconto + opcao!.precoCentavos;
    const { rows: [p] } = await c.query(
      `insert into pedidos (codigo, metodo, comprador_nome, comprador_cpf, comprador_email, comprador_whatsapp, entrega_tipo,
        end_cep, end_logradouro, end_numero, end_complemento, end_bairro, end_cidade, end_uf,
        frete_servico, frete_prazo_dias, frete_centavos, subtotal_centavos, total_centavos, expira_em, ip, cupom_id, cupom_codigo, desconto_centavos)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24) returning id, numero`,
      [codigo, e.metodo, comprador.nome, comprador.cpf, comprador.email, comprador.whatsapp, opcao!.tipo,
        end ? soDigitos(end.cep) : null, end?.logradouro.trim() ?? null, end?.numero.trim() ?? null, end?.complemento?.trim() || null,
        end?.bairro.trim() ?? null, end?.cidade.trim() ?? null, end?.uf.trim().toUpperCase() ?? null,
        opcao!.nome, opcao!.prazoDias, opcao!.precoCentavos, sub, total, expira, e.ip.slice(0, 64), cupom?.id ?? null, cupom?.codigo ?? null, desconto]);
    for (const i of itens) {
      await c.query(
        "insert into pedido_itens (pedido_id, variacao_id, produto_nome, variacao_rotulo, foto_url, preco_centavos, quantidade, peso_g) values ($1,$2,$3,$4,$5,$6,$7,$8)",
        [p.id, i.variacaoId, i.produtoNome, i.rotulo, i.fotoUrl, i.precoCentavos, i.quantidade, i.pesoG]);
    }
    await evento(c, p.id, "cliente", "criado", `${e.metodo} · ${opcao!.nome}`);
    return { id: p.id as string, numero: p.numero as number, total, itens, sub, desconto };
  });

  // E-mails depois de gravar: se falharem, o pedido continua valendo.
  const resumo: ResumoPedido = {
    numero: pedido.numero, codigo, nome: comprador.nome, email: comprador.email, totalCentavos: pedido.total, subtotalCentavos: pedido.sub, descontoCentavos: pedido.desconto, pixAutomatico: pixAutomatico(cfg),
    freteCentavos: opcao.precoCentavos, metodo: e.metodo,
    entrega: opcao.tipo === "retirada" ? "Retirada na loja" : `${opcao.nome} · ${end?.logradouro}, ${end?.numero} · ${end?.cidade}/${end?.uf}`,
    itens: pedido.itens.map((i) => ({ nome: i.produtoNome, rotulo: i.rotulo, quantidade: i.quantidade, precoCentavos: i.precoCentavos })),
  };
  void notificarCriacao(pedido.id, resumo, cfg);
  return { id: pedido.id, numero: pedido.numero, codigo, totalCentavos: pedido.total };
}

/** Envia e anota no pedido se saiu, para o lojista saber o que o cliente recebeu. */
async function enviarAviso(pedidoId: string, oQue: string, mensagem: Email) {
  const ok = await enviarEmail(mensagem);
  const resultado = !emailConfigurado() ? "não saiu: o envio de e-mail não está configurado" : ok ? "enviado" : "o provedor recusou";
  await evento(null, pedidoId, "sistema", "email", `${oQue}: ${resultado}`).catch(() => {});
}

async function notificarCriacao(pedidoId: string, r: ResumoPedido, cfg: Config) {
  await enviarAviso(pedidoId, "Pedido recebido, para o cliente", { para: r.email, ...emailPedidoRecebido(r) });
  if (cfg.email_pedidos) await enviarAviso(pedidoId, "Pedido novo, para a loja", { para: cfg.email_pedidos, ...emailNovoPedidoLojista(r, `${(process.env.PAINEL_URL ?? process.env.SITE_URL ?? "").replace(/\/$/, "")}/admin/pedidos`) });
}

/* ── Correção de dados pelo lojista ─────────────────────────────────────────────────────────────────────────── */

export type Endereco = NonNullable<EntradaPedido["entrega"]["endereco"]>;

/** Corrige contato e endereço. Itens, valores e frete não mudam por aqui: o cliente já viu (ou pagou) o total. */
export async function editarDadosPedido(pedidoId: string, comprador: EntradaPedido["comprador"], endereco: Endereco | undefined, quem: string) {
  const c = validarComprador(comprador);
  const [p] = await q<Record<string, string | null>>("select * from pedidos where id = $1", [pedidoId]);
  if (!p) throw new ErroPedido("Pedido não encontrado.", 404);

  const novo: Record<string, string | null> = { comprador_nome: c.nome, comprador_cpf: c.cpf, comprador_email: c.email, comprador_whatsapp: c.whatsapp };
  if (p.entrega_tipo !== "retirada") {
    const e = endereco;
    if (!e || !cepValido(e.cep) || !e.logradouro.trim() || !e.numero.trim() || !e.bairro.trim() || !e.cidade.trim() || e.uf.trim().length !== 2) {
      throw new ErroPedido("Confira o endereço de entrega.");
    }
    Object.assign(novo, {
      end_cep: soDigitos(e.cep), end_logradouro: e.logradouro.trim(), end_numero: e.numero.trim(), end_complemento: e.complemento?.trim() || null,
      end_bairro: e.bairro.trim(), end_cidade: e.cidade.trim(), end_uf: e.uf.trim().toUpperCase(),
    });
  }

  const NOMES: Record<string, string> = { comprador_nome: "nome", comprador_cpf: "CPF", comprador_email: "e-mail", comprador_whatsapp: "WhatsApp",
    end_cep: "CEP", end_logradouro: "rua", end_numero: "número", end_complemento: "complemento", end_bairro: "bairro", end_cidade: "cidade", end_uf: "UF" };
  const mudou = Object.keys(novo).filter((k) => (novo[k] ?? "") !== (p[k] ?? ""));
  if (!mudou.length) return;
  await q(`update pedidos set ${mudou.map((k, i) => `${k} = $${i + 2}`).join(", ")}, atualizado_em = now() where id = $1`, [pedidoId, ...mudou.map((k) => novo[k])]);
  await evento(null, pedidoId, quem, "dados", mudou.map((k) => NOMES[k]).join(", "));
}

/* ── Estados ────────────────────────────────────────────────────────────────────────────────────────────────── */

type LinhaPedido = {
  id: string; numero: number; codigo: string; status: Status; metodo: "pix" | "cartao"; comprador_nome: string; comprador_email: string;
  total_centavos: number; subtotal_centavos: number; desconto_centavos: number; frete_centavos: number; entrega_tipo: string; frete_servico: string | null; rastreio: string | null;
};

async function resumoDe(c: PoolClient, id: string): Promise<ResumoPedido> {
  const { rows: [p] } = await c.query<LinhaPedido>("select * from pedidos where id = $1", [id]);
  const { rows: itens } = await c.query("select produto_nome, variacao_rotulo, quantidade, preco_centavos from pedido_itens where pedido_id = $1", [id]);
  return {
    numero: p.numero, codigo: p.codigo, nome: p.comprador_nome, email: p.comprador_email, totalCentavos: p.total_centavos, subtotalCentavos: p.subtotal_centavos, descontoCentavos: p.desconto_centavos,
    freteCentavos: p.frete_centavos, metodo: p.metodo, entrega: p.frete_servico ?? "", rastreio: p.rastreio,
    itens: itens.map((i) => ({ nome: i.produto_nome, rotulo: i.variacao_rotulo, quantidade: i.quantidade, precoCentavos: i.preco_centavos })),
  };
}

async function devolverEstoque(c: PoolClient, pedidoId: string) {
  await c.query(
    `update variacoes v set estoque = v.estoque + i.quantidade from pedido_itens i where i.pedido_id = $1 and i.variacao_id = v.id`, [pedidoId]);
}

export type Extra = { rastreio?: string; observacao?: string };

/** Muda o estado respeitando as regras. `quem` é "admin:<email>", "mercadopago" ou "sistema". */
export async function mudarStatus(pedidoId: string, para: Status, quem: string, extra: Extra = {}): Promise<void> {
  let aviso: "pago" | "enviado" | null = null;
  let resumo: ResumoPedido | null = null;
  await tx(async (c) => {
    const { rows: [p] } = await c.query<{ status: Status }>("select status from pedidos where id = $1 for update", [pedidoId]);
    if (!p) throw new ErroPedido("Pedido não encontrado.", 404);
    if (p.status === para) return; // repetir não faz mal (webhook duplicado, clique duplo)
    if (!podeIr(p.status, para)) throw new ErroPedido(`Não dá para ir de “${ROTULO_STATUS[p.status]}” para “${ROTULO_STATUS[para]}”.`, 409);

    const sets: string[] = ["status = $2", "atualizado_em = now()"];
    const vals: unknown[] = [pedidoId, para];
    const add = (col: string, v: unknown) => { vals.push(v); sets.push(`${col} = $${vals.length}`); };
    if (para === "pago") sets.push("pago_em = coalesce(pago_em, now())", "expira_em = null");
    if (para === "enviado") { sets.push("enviado_em = coalesce(enviado_em, now())"); if (extra.rastreio !== undefined) add("rastreio", extra.rastreio.trim() || null); }
    if (para === "entregue") sets.push("entregue_em = now()");
    if (para === "pagamento_informado") sets.push(`expira_em = now() + interval '${HORAS_PARA_CONFERIR_PIX} hours'`);
    sets.push("cartao_trava_ate = null");
    if (para === "aguardando_pagamento") sets.push("expira_em = now() + interval '12 hours'");
    if (extra.observacao !== undefined) add("observacao_admin", extra.observacao);
    await c.query(`update pedidos set ${sets.join(", ")} where id = $1`, vals);

    if (para === "cancelado" || para === "expirado") await devolverEstoque(c, pedidoId);
    await evento(c, pedidoId, quem, `status:${para}`, extra.rastreio ? `rastreio ${extra.rastreio}` : "");
    if (para === "pago") { aviso = "pago"; resumo = await resumoDe(c, pedidoId); }
    if (para === "enviado") { aviso = "enviado"; resumo = await resumoDe(c, pedidoId); }
  });
  if (resumo && aviso === "pago") await enviarAviso(pedidoId, "Pagamento confirmado, para o cliente", { para: (resumo as ResumoPedido).email, ...emailPagamentoConfirmado(resumo) });
  if (resumo && aviso === "enviado") await enviarAviso(pedidoId, "Pedido enviado, para o cliente", { para: (resumo as ResumoPedido).email, ...emailEnviado(resumo) });
}

/* ── Cartão: uma cobrança por vez ───────────────────────────────────────────────────────────────────────────── */

/** Reserva o pedido para uma cobrança. false = já há outra em andamento ou o pedido não aceita pagamento. */
export async function reservarCartao(pedidoId: string, parcelas: number): Promise<boolean> {
  const r = await q(
    `update pedidos set metodo = 'cartao', parcelas = $2, mp_payment_id = null, mp_status = null, cartao_trava_ate = now() + interval '2 minutes'
      where id = $1 and status = 'aguardando_pagamento' and (cartao_trava_ate is null or cartao_trava_ate < now()) returning id`,
    [pedidoId, parcelas]);
  return r.length > 0;
}

/** A cobrança terminou sem pagamento: o pedido volta a aceitar tentativa. */
export async function soltarCartao(pedidoId: string, mpId: string | null, mpStatus: string | null) {
  await q("update pedidos set cartao_trava_ate = null, mp_payment_id = $2, mp_status = $3 where id = $1 and status = 'aguardando_pagamento'", [pedidoId, mpId, mpStatus]);
}

/**
 * O Mercado Pago não deu a resposta final: o pedido sai de "aguardando" para o cliente não pagar de novo.
 * Com mpId, quem decide é o Mercado Pago. Sem mpId (rede caiu), a trava tem prazo.
 */
export async function cartaoEmAnalise(pedidoId: string, mpId: string | null) {
  await tx(async (c) => {
    const r = await c.query(
      `update pedidos set status = 'pagamento_informado', metodo = 'cartao', mp_payment_id = $2, mp_status = 'em_analise', expira_em = null,
          cartao_trava_ate = case when $2::text is null then now() + make_interval(mins => $3) end, atualizado_em = now()
        where id = $1 and status = 'aguardando_pagamento'`,
      [pedidoId, mpId, MINUTOS_SEM_RESPOSTA_CARTAO]);
    if (r.rowCount) await evento(c, pedidoId, "mercadopago", "status:pagamento_informado", mpId ? "cartão em análise" : "cartão sem resposta: esperando o Mercado Pago");
  });
}

/** Devolve ao cliente um pedido que estava em análise no cartão (recusado, ou sem notícia no prazo). */
async function liberarCartao(c: PoolClient, pedidoId: string, motivo: string) {
  const cfg = await getConfig();
  await c.query(
    `update pedidos set status = 'aguardando_pagamento', cartao_trava_ate = null, atualizado_em = now(),
        expira_em = greatest(now() + interval '30 minutes', criado_em + make_interval(hours => $2)) where id = $1`,
    [pedidoId, cfg.prazo_pedido_horas]);
  await evento(c, pedidoId, "mercadopago", "status:aguardando_pagamento", motivo);
}

/** Salva/atualiza o rastreio sem mudar o estado (ex.: lojista corrige o código). */
export async function salvarRastreio(pedidoId: string, rastreio: string, quem: string) {
  await q("update pedidos set rastreio = $2, atualizado_em = now() where id = $1", [pedidoId, rastreio.trim() || null]);
  await evento(null, pedidoId, quem, "rastreio", rastreio.trim());
}

/**
 * Aplica no pedido o que o Mercado Pago respondeu. Serve ao aviso automático (webhook), à tela do cliente e à expiração,
 * por isso repetir não muda nada.
 */
export async function aplicarPagamentoMp(pg: { status: string; externalReference: string; valorCentavos: number }, mpId: string) {
  const [p] = await q<{ id: string; status: Status; metodo: string; total_centavos: number; mp_payment_id: string | null; pix_mp_id: string | null }>(
    "select id, status, metodo, total_centavos, mp_payment_id, pix_mp_id from pedidos where codigo = $1", [pg.externalReference]);
  if (!p) return;
  const aprovado = pg.status === "approved";
  const recusado = pg.status === "failed" || pg.status === "canceled";
  const alertar = async (texto: string) => {
    const ja = await q("select 1 from pedido_eventos where pedido_id = $1 and tipo = 'alerta' and detalhe = $2", [p.id, texto]);
    if (!ja.length) await evento(null, p.id, "mercadopago", "alerta", texto);
  };

  if (PAGOS.includes(p.status)) {
    // O registro do pagamento que valeu não é trocado; um segundo aprovado vira alerta.
    if (p.mp_payment_id === mpId) await q("update pedidos set mp_status = $2 where id = $1", [p.id, pg.status]);
    else if (aprovado) await alertar(`outro pagamento aprovado (${mpId}) em um pedido já pago: confira no Mercado Pago e estorne se o cliente pagou duas vezes`);
    return;
  }

  if (!aprovado) {
    if (recusado && p.status === "pagamento_informado" && p.metodo === "cartao") {
      // Só a cobrança que está sendo esperada libera o pedido; aviso de tentativa antiga é ignorado.
      if (p.mp_payment_id !== mpId) return;
      await tx(async (c) => {
        const { rows: [a] } = await c.query("select status from pedidos where id = $1 for update", [p.id]);
        if (a?.status !== "pagamento_informado") return;
        await c.query("update pedidos set mp_status = $2 where id = $1", [p.id, pg.status]);
        await liberarCartao(c, p.id, "cartão não aprovado");
      });
      return;
    }
    // Anota sem apagar o registro de outra cobrança. Se achou a cobrança que estava sem resposta, a trava com prazo acaba.
    await q(
      `update pedidos set mp_payment_id = $2, mp_status = $3, cartao_trava_ate = case when status = 'pagamento_informado' then null else cartao_trava_ate end
        where id = $1 and (mp_payment_id is null or mp_payment_id = $2) and not (status = 'pagamento_informado' and metodo = 'cartao' and pix_mp_id is not distinct from $2)`,
      [p.id, mpId, pg.status]);
    return;
  }
  await q("update pedidos set mp_payment_id = $2, mp_status = $3 where id = $1", [p.id, mpId, pg.status]);

  if (pg.valorCentavos !== p.total_centavos) await alertar(`valor pago ${pg.valorCentavos} difere do pedido ${p.total_centavos}`);
  else if (p.status === "aguardando_pagamento" || p.status === "pagamento_informado") await mudarStatus(p.id, "pago", "mercadopago");
  else if (p.status === "expirado" || p.status === "cancelado") await alertar(`pagamento aprovado com o pedido em “${p.status}”: confira no Mercado Pago`);
}

/** Pergunta ao Mercado Pago pelo que está pendente: o Pix automático ou o cartão em análise (no máximo 1 vez a cada 8 s). */
export async function conferirPagamentoMp(codigo: string) {
  const [p] = await q<{ status: Status; metodo: string; pix_mp_id: string | null; mp_payment_id: string | null }>(
    "select status, metodo, pix_mp_id, mp_payment_id from pedidos where codigo = $1 and status in ('aguardando_pagamento', 'pagamento_informado')", [codigo]);
  if (!p) return;
  const cartao = p.metodo === "cartao" && p.status === "pagamento_informado" ? p.mp_payment_id : null;
  if ((!cartao && !p.pix_mp_id) || !podeTentar(`mp-conferir:${codigo}`, 1, 8_000)) return;
  if (cartao) {
    const pg = await consultarPagamento(cartao);
    if (pg) await aplicarPagamentoMp(pg, cartao);
  }
  if (p.pix_mp_id) {
    const pg = await consultarPagamento(p.pix_mp_id);
    if (pg?.status === "approved") await aplicarPagamentoMp(pg, p.pix_mp_id);
  }
}

/**
 * Prazos vencidos: devolve o estoque do que não foi pago. Roda sempre que alguém cria pedido ou abre o painel.
 * Cartão em análise não expira: ou o Mercado Pago responde, ou (sem resposta nenhuma) volta a aceitar pagamento.
 */
export async function expirarPedidos(): Promise<number> {
  // Antes de expirar um Pix automático, pergunta ao Mercado Pago: pagamento em cima da hora não pode virar pedido expirado.
  const vencidos = await q<{ id: string; pix_mp_id: string }>(
    "select id, pix_mp_id from pedidos where status = 'aguardando_pagamento' and pix_mp_id is not null and expira_em < now() - interval '2 minutes' limit 5");
  const semPagamento: string[] = [];
  for (const v of vencidos) {
    const pg = await consultarPagamento(v.pix_mp_id);
    if (!pg) continue; // sem resposta: fica para a próxima
    if (pg.status === "approved") await aplicarPagamentoMp(pg, v.pix_mp_id);
    else semPagamento.push(v.id);
  }
  // Cartão em análise sem ninguém olhando a página (e sem aviso do Mercado Pago): pergunta de tempos em tempos.
  const analises = await q<{ id: string; mp_payment_id: string }>(
    "select id, mp_payment_id from pedidos where status = 'pagamento_informado' and metodo = 'cartao' and mp_payment_id is not null and atualizado_em < now() - interval '10 minutes' limit 5");
  for (const a of analises) {
    if (!podeTentar(`mp-analise:${a.id}`, 1, 5 * 60_000)) continue;
    const pg = await consultarPagamento(a.mp_payment_id);
    if (pg) await aplicarPagamentoMp(pg, a.mp_payment_id);
  }
  return tx(async (c) => {
    const semResposta = await c.query<{ id: string }>(
      "select id from pedidos where status = 'pagamento_informado' and metodo = 'cartao' and cartao_trava_ate < now() for update skip locked");
    for (const r of semResposta.rows) await liberarCartao(c, r.id, "sem resposta do Mercado Pago: confira lá se houve cobrança");

    const { rows } = await c.query<{ id: string; status: Status }>(
      `select id, status from pedidos where expira_em < now() and (
          (status = 'aguardando_pagamento' and (cartao_trava_ate is null or cartao_trava_ate < now())
            and (pix_mp_id is null or id = any($1::uuid[]) or expira_em < now() - interval '24 hours'))
          or (status = 'pagamento_informado' and metodo = 'pix'))
        for update skip locked`, [semPagamento]);
    for (const r of rows) {
      await c.query("update pedidos set status = 'expirado', cartao_trava_ate = null, atualizado_em = now() where id = $1", [r.id]);
      await devolverEstoque(c, r.id);
      await evento(c, r.id, "sistema", "status:expirado", "prazo do pagamento acabou");
      if (r.status === "pagamento_informado") {
        await evento(c, r.id, "sistema", "alerta", `o cliente avisou que pagou e ninguém conferiu em ${HORAS_PARA_CONFERIR_PIX} h: veja no extrato se o Pix entrou`);
      }
    }
    return rows.length;
  });
}

/** Cliente avisou que pagou o Pix (com ou sem comprovante). */
export async function informarPagamento(codigo: string, comprovante: string | null) {
  const [p] = await q<{ id: string; status: Status; metodo: string; pix_mp_id: string | null }>("select id, status, metodo, pix_mp_id from pedidos where codigo = $1", [codigo]);
  if (!p) throw new ErroPedido("Pedido não encontrado.", 404);
  if (p.metodo !== "pix") throw new ErroPedido("Este pedido não é Pix.");
  // Aviso manual seguraria o estoque sem prazo; no automático quem confirma é o Mercado Pago.
  if (p.pix_mp_id) throw new ErroPedido("Este Pix é confirmado sozinho, não precisa avisar.", 409);
  if (p.status !== "aguardando_pagamento" && p.status !== "pagamento_informado") throw new ErroPedido("Este pedido não está aguardando pagamento.", 409);
  if (comprovante) await q("update pedidos set comprovante_chave = $2 where id = $1", [p.id, comprovante]);
  await q("update pedidos set pagamento_informado_em = now() where id = $1", [p.id]);
  if (p.status === "aguardando_pagamento") await mudarStatus(p.id, "pagamento_informado", "cliente");
  await evento(null, p.id, "cliente", "informou_pagamento", comprovante ? "com comprovante" : "sem comprovante");
}

/* ── Leitura ────────────────────────────────────────────────────────────────────────────────────────────────── */

export type PedidoPublico = {
  numero: number; codigo: string; status: Status; metodo: "pix" | "cartao"; nome: string;
  totalCentavos: number; subtotalCentavos: number; descontoCentavos: number; cupom: string | null; freteCentavos: number; freteServico: string | null; entregaTipo: string;
  cidade: string | null; uf: string | null; rastreio: string | null; expiraEm: string | null; criadoEm: string; comprovante: boolean; cartaoRecusado: boolean;
  itens: { nome: string; rotulo: string; quantidade: number; precoCentavos: number; foto: string | null }[];
};

export async function getPedidoPublico(codigo: string): Promise<PedidoPublico | null> {
  if (!codigoValido(codigo)) return null;
  const [p] = await q<Record<string, unknown>>("select * from pedidos where codigo = $1", [codigo]);
  if (!p) return null;
  const itens = await q<{ produto_nome: string; variacao_rotulo: string; quantidade: number; preco_centavos: number; foto_url: string | null }>(
    "select produto_nome, variacao_rotulo, quantidade, preco_centavos, foto_url from pedido_itens where pedido_id = $1 order by produto_nome", [p.id]);
  return {
    numero: p.numero as number, codigo, status: p.status as Status, metodo: p.metodo as "pix" | "cartao", nome: String(p.comprador_nome).split(" ")[0],
    totalCentavos: p.total_centavos as number, subtotalCentavos: p.subtotal_centavos as number, descontoCentavos: p.desconto_centavos as number, cupom: p.cupom_codigo as string | null, freteCentavos: p.frete_centavos as number,
    freteServico: p.frete_servico as string | null, entregaTipo: p.entrega_tipo as string, cidade: p.end_cidade as string | null, uf: p.end_uf as string | null,
    rastreio: p.rastreio as string | null, expiraEm: p.expira_em ? new Date(p.expira_em as string).toISOString() : null,
    criadoEm: new Date(p.criado_em as string).toISOString(), comprovante: !!p.comprovante_chave,
    cartaoRecusado: p.metodo === "cartao" && p.status === "aguardando_pagamento" && ["recusado", "failed", "canceled"].includes(String(p.mp_status)),
    itens: itens.map((i) => ({ nome: i.produto_nome, rotulo: i.variacao_rotulo, quantidade: i.quantidade, precoCentavos: i.preco_centavos, foto: i.foto_url })),
  };
}

export type CompraResumo = { codigo: string; numero: number; status: Status; totalCentavos: number; criadoEm: string; itens: string; foto: string | null };

/** Lista curta para "Minhas compras": só dos códigos que o aparelho do cliente já tem. */
export async function resumoCompras(codigos: unknown): Promise<CompraResumo[]> {
  const lista = Array.isArray(codigos) ? codigos.filter((c): c is string => typeof c === "string" && codigoValido(c)).slice(0, 20) : [];
  if (!lista.length) return [];
  const rows = await q<{ codigo: string; numero: number; status: Status; total_centavos: number; criado_em: string; itens: string | null; foto: string | null }>(
    `select p.codigo, p.numero, p.status, p.total_centavos, p.criado_em,
       (select string_agg(i.quantidade || 'x ' || i.produto_nome, ', ' order by i.produto_nome) from pedido_itens i where i.pedido_id = p.id) as itens,
       (select i.foto_url from pedido_itens i where i.pedido_id = p.id order by i.produto_nome limit 1) as foto
     from pedidos p where p.codigo = any($1) order by p.criado_em desc`, [lista]);
  return rows.map((r) => ({ codigo: r.codigo, numero: r.numero, status: r.status, totalCentavos: r.total_centavos, criadoEm: new Date(r.criado_em).toISOString(), itens: r.itens ?? "", foto: r.foto }));
}

/** Recupera o endereço do pedido em outro aparelho: número do pedido mais o CPF de quem comprou. */
export async function buscarCompra(numero: unknown, cpf: unknown): Promise<string | null> {
  const n = Number(numero);
  const doc = soDigitos(String(cpf ?? ""));
  if (!Number.isInteger(n) || n < 1 || n > 2_000_000_000 || !cpfValido(doc)) return null;
  const [p] = await q<{ codigo: string }>("select codigo from pedidos where numero = $1 and comprador_cpf = $2", [n, doc]);
  return p?.codigo ?? null;
}
