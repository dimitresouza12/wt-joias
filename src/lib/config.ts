import { q } from "./db";

/** Tudo que o lojista ajusta no painel. Chaves ausentes no banco usam o valor padrão abaixo. */
export type Config = {
  whatsapp: string;                    // só dígitos, com 55
  pix_chave: string;                   // chave Pix do Inter
  pix_tipo: "telefone" | "cpf" | "cnpj" | "email" | "aleatoria";
  pix_nome: string;                    // nome do recebedor no QR (até 25 letras)
  pix_cidade: string;                  // cidade do recebedor no QR (até 15 letras)
  cep_origem: string;                  // de onde o envio sai
  caixa_altura_cm: number;
  caixa_largura_cm: number;
  caixa_comprimento_cm: number;
  peso_embalagem_g: number;            // peso da caixinha vazia, somado ao das peças
  frete_gratis_acima_centavos: number | null;
  cidade_local: string;                // cidade com entrega grátis
  entrega_local_ativa: boolean;
  retirada_ativa: boolean;
  retirada_endereco: string;
  prazo_pedido_horas: number;          // Pix sem pagamento expira depois disso
  pix_automatico: boolean;             // Pix pelo Mercado Pago: confirma sozinho
  pix_expira_minutos: number;          // validade do QR Code automático (mínimo do Mercado Pago: 30)
  cartao_ativo: boolean;
  parcelas_max: number;
  parcelas_sem_juros: number;          // anunciado na loja; 1 = não anunciar. Tem que ser igual ao do Mercado Pago
  oferta_ativa: boolean;
  vendedor_nome: string;
  vendedor_documento: string;
  vendedor_endereco: string;
  email_pedidos: string;
};

export const CONFIG_PADRAO: Config = {
  whatsapp: "5588994068397",
  pix_chave: "",
  pix_tipo: "telefone",
  pix_nome: "WT JOIAS",
  pix_cidade: "BRASIL",
  cep_origem: "",
  caixa_altura_cm: 7,
  caixa_largura_cm: 12,
  caixa_comprimento_cm: 17,
  peso_embalagem_g: 100,
  frete_gratis_acima_centavos: null,
  cidade_local: "",
  entrega_local_ativa: true,
  retirada_ativa: true,
  retirada_endereco: "",
  prazo_pedido_horas: 24,
  pix_automatico: false,
  pix_expira_minutos: 30,
  cartao_ativo: true,
  parcelas_max: 12,
  parcelas_sem_juros: 1,
  oferta_ativa: true,
  vendedor_nome: "WT Joias",
  vendedor_documento: "",
  vendedor_endereco: "",
  email_pedidos: "",
};

export async function getConfig(): Promise<Config> {
  const linhas = await q<{ chave: string; valor: unknown }>("select chave, valor from config");
  const c: Record<string, unknown> = { ...CONFIG_PADRAO };
  for (const l of linhas) {
    if (!(l.chave in CONFIG_PADRAO)) continue;
    const padrao = (CONFIG_PADRAO as Record<string, unknown>)[l.chave];
    // Só aceita o valor se o tipo bate com o padrão (ou se é null onde o padrão permite null).
    if (typeof l.valor === typeof padrao || (l.valor === null && padrao === null)) c[l.chave] = l.valor;
    else if (padrao === null && typeof l.valor === "number") c[l.chave] = l.valor;
  }
  return c as Config;
}

export async function salvarConfig(parcial: Partial<Config>) {
  for (const [chave, valor] of Object.entries(parcial)) {
    if (!(chave in CONFIG_PADRAO)) continue;
    await q(
      "insert into config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()",
      [chave, JSON.stringify(valor)],
    );
  }
}

/** Quantas parcelas sem juros a loja anuncia (1 quando não há, ou com o cartão desligado). */
export const semJurosDe = (c: Config) => (c.cartao_ativo ? Math.max(1, Math.min(c.parcelas_sem_juros, c.parcelas_max)) : 1);

/** Dados que podem ir para o navegador (nada de chave Pix, CPF etc.). */
export type ConfigPublica = Pick<Config, "whatsapp" | "oferta_ativa" | "cartao_ativo" | "parcelas_max" | "retirada_ativa" | "retirada_endereco" | "entrega_local_ativa" | "cidade_local" | "frete_gratis_acima_centavos" | "vendedor_nome" | "vendedor_documento" | "vendedor_endereco">;
export const publica = (c: Config): ConfigPublica => ({
  whatsapp: c.whatsapp, oferta_ativa: c.oferta_ativa, cartao_ativo: c.cartao_ativo, parcelas_max: c.parcelas_max,
  retirada_ativa: c.retirada_ativa, retirada_endereco: c.retirada_endereco, entrega_local_ativa: c.entrega_local_ativa,
  cidade_local: c.cidade_local, frete_gratis_acima_centavos: c.frete_gratis_acima_centavos,
  vendedor_nome: c.vendedor_nome, vendedor_documento: c.vendedor_documento, vendedor_endereco: c.vendedor_endereco,
});
