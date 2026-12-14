import type { Config } from "./config";
import { mesmaCidade, soDigitos } from "./util";

/**
 * Frete: SuperFrete (Correios PAC/SEDEX/Mini Envios) + entrega grátis na cidade do lojista + retirada.
 * O lojista compra a etiqueta no próprio SuperFrete e cola o rastreio no painel: aqui só COTAMOS.
 */
export type OpcaoFrete = {
  id: string;                      // "local", "retirada" ou "sf:<id do serviço>"
  tipo: "envio" | "local" | "retirada";
  nome: string;
  precoCentavos: number;
  prazoDias: number | null;
  detalhe?: string;
};

export type EnderecoCep = { cep: string; logradouro: string; bairro: string; cidade: string; uf: string };

/** Busca o endereço pelo CEP (ViaCEP). Devolve null se o CEP não existe. */
export async function buscarCep(cep: string): Promise<EnderecoCep | null> {
  const d = soDigitos(cep);
  if (d.length !== 8) return null;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${d}/json/`, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    if (!r.ok) return null;
    const j = (await r.json()) as Record<string, string | boolean>;
    if (j.erro) return null;
    return { cep: d, logradouro: String(j.logradouro ?? ""), bairro: String(j.bairro ?? ""), cidade: String(j.localidade ?? ""), uf: String(j.uf ?? "") };
  } catch {
    return null;
  }
}

export type EntradaFrete = {
  cepDestino: string;
  cidadeDestino: string;
  subtotalCentavos: number;
  pesoG: number;
};

/** Opções que não dependem da transportadora. */
export function opcoesLocais(cfg: Config, e: EntradaFrete): OpcaoFrete[] {
  const lista: OpcaoFrete[] = [];
  if (cfg.entrega_local_ativa && cfg.cidade_local && mesmaCidade(e.cidadeDestino, cfg.cidade_local)) {
    lista.push({ id: "local", tipo: "local", nome: `Entrega grátis em ${cfg.cidade_local}`, precoCentavos: 0, prazoDias: null, detalhe: "Combinamos a entrega pelo WhatsApp" });
  }
  if (cfg.retirada_ativa) {
    lista.push({ id: "retirada", tipo: "retirada", nome: "Retirar na loja", precoCentavos: 0, prazoDias: null, detalhe: cfg.retirada_endereco || "Combinamos o horário pelo WhatsApp" });
  }
  return lista;
}

type RespostaServico = {
  id: number; name: string; price: number | string; delivery_time?: number;
  delivery_range?: { min: number; max: number }; has_error?: boolean; company?: { name: string };
};

/** Cotação real no SuperFrete. Lança Error se a transportadora não responder. */
async function cotarSuperFrete(cfg: Config, e: EntradaFrete): Promise<OpcaoFrete[]> {
  const token = process.env.SUPERFRETE_TOKEN;
  if (!token) throw new Error("sem_token");
  if (!cfg.cep_origem) throw new Error("sem_cep_origem");
  const base = (process.env.SUPERFRETE_URL ?? "https://api.superfrete.com").replace(/\/$/, "");
  const r = await fetch(`${base}/api/v0/calculator`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": process.env.SUPERFRETE_USER_AGENT ?? "WT Joias Loja (https://wtjoias.com.br)",
    },
    body: JSON.stringify({
      from: { postal_code: soDigitos(cfg.cep_origem) },
      to: { postal_code: soDigitos(e.cepDestino) },
      services: "1,2,17",
      options: { own_hand: false, receipt: false, insurance_value: Math.round(e.subtotalCentavos) / 100, use_insurance_value: true },
      package: {
        weight: Math.max(0.05, Math.round(e.pesoG) / 1000),
        height: cfg.caixa_altura_cm, width: cfg.caixa_largura_cm, length: cfg.caixa_comprimento_cm,
      },
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!r.ok) throw new Error(`superfrete_${r.status}`);
  const lista = (await r.json()) as RespostaServico[];
  if (!Array.isArray(lista)) throw new Error("superfrete_resposta");
  return lista
    .filter((s) => !s.has_error && Number(s.price) > 0)
    .map((s): OpcaoFrete => ({
      id: `sf:${s.id}`,
      tipo: "envio",
      nome: s.name,
      precoCentavos: Math.round(Number(s.price) * 100),
      prazoDias: s.delivery_range?.max ?? s.delivery_time ?? null,
      detalhe: "Correios · com seguro e rastreio",
    }))
    .sort((a, b) => a.precoCentavos - b.precoCentavos);
}

/** Tabela de mentira só para desenvolvimento e testes automáticos (FRETE_FAKE=1). Nunca em produção. */
function cotarFake(): OpcaoFrete[] {
  return [
    { id: "sf:1", tipo: "envio", nome: "PAC (teste)", precoCentavos: 2890, prazoDias: 8, detalhe: "Cotação de teste" },
    { id: "sf:2", tipo: "envio", nome: "SEDEX (teste)", precoCentavos: 4550, prazoDias: 3, detalhe: "Cotação de teste" },
  ];
}

export type ResultadoFrete = { opcoes: OpcaoFrete[]; aviso?: string };

export async function cotarFrete(cfg: Config, e: EntradaFrete): Promise<ResultadoFrete> {
  const locais = opcoesLocais(cfg, e);
  let envio: OpcaoFrete[] = [];
  let aviso: string | undefined;
  try {
    envio = process.env.FRETE_FAKE === "1" && process.env.NODE_ENV !== "production" ? cotarFake() : await cotarSuperFrete(cfg, e);
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    aviso = m === "sem_token" || m === "sem_cep_origem"
      ? "O cálculo de frete ainda não foi configurado. Escolha retirada ou fale com a gente pelo WhatsApp."
      : "Não conseguimos calcular o frete agora. Tente de novo em instantes ou fale com a gente pelo WhatsApp.";
    if (m && m !== "sem_token" && m !== "sem_cep_origem") console.error("[frete]", m);
  }
  // Frete grátis acima de um valor: a opção de envio mais barata passa a custar zero.
  if (cfg.frete_gratis_acima_centavos && e.subtotalCentavos >= cfg.frete_gratis_acima_centavos && envio.length) {
    envio = envio.map((o, i) => (i === 0 ? { ...o, precoCentavos: 0, nome: `${o.nome} · frete grátis` } : o));
  }
  return { opcoes: [...locais, ...envio], aviso: envio.length ? undefined : aviso };
}
