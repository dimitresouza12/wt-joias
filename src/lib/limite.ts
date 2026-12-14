/**
 * Limite de tentativas em memória (uma instância do site). Serve para frear abuso simples: login, cotação de frete,
 * criação de pedidos. Não substitui o WAF do Cloudflare.
 */
const g = globalThis as unknown as { __limite?: Map<string, number[]> };
const mapa = (g.__limite ??= new Map<string, number[]>());

/** Retorna true se ainda pode; false se estourou `max` ocorrências dentro da janela. Conta a tentativa atual. */
export function podeTentar(chave: string, max: number, janelaMs: number): boolean {
  const agora = Date.now();
  const lista = (mapa.get(chave) ?? []).filter((t) => agora - t < janelaMs);
  if (lista.length >= max) {
    mapa.set(chave, lista);
    return false;
  }
  lista.push(agora);
  mapa.set(chave, lista);
  if (mapa.size > 5000) for (const [k, v] of mapa) if (!v.some((t) => agora - t < janelaMs)) mapa.delete(k);
  return true;
}

export function ipDe(req: Request): string {
  // Atrás do Cloudflare/Easypanel o IP real vem nestes cabeçalhos.
  const h = req.headers;
  return h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "desconhecido";
}
