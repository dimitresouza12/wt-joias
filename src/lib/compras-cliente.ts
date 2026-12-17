/** Pedidos feitos (ou abertos) neste aparelho: só os códigos ficam guardados, os dados vêm do servidor. */
const CHAVE = "wt_compras";

export function lerCompras(): string[] {
  try {
    const l = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return Array.isArray(l) ? l.filter((c): c is string => typeof c === "string") : [];
  } catch { return []; }
}

export function guardarCompra(codigo: string) {
  try { localStorage.setItem(CHAVE, JSON.stringify([codigo, ...lerCompras().filter((c) => c !== codigo)].slice(0, 20))); } catch { /* sem armazenamento */ }
}
