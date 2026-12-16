/** Utilitários pequenos usados no servidor e no navegador. Dinheiro é sempre inteiro em centavos. */

export const brl = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "1.234,56", "R$ 12,5" ou "12.5" -> centavos. Retorna null se não for um valor válido. */
export function parseReais(texto: string): number | null {
  const t = texto.replace(/[^\d.,-]/g, "").trim();
  if (!t) return null;
  let n: number;
  if (t.includes(",")) n = Number(t.replace(/\./g, "").replace(",", "."));
  else n = Number(t);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/** Promoção preenchida? "%" sozinho é campo vazio. */
export const temValor = (texto: string) => !!texto.replace("%", "").trim();

/** Promoção em reais ("899,90") ou desconto ("10%") -> preço final em centavos. null se não der para entender. */
export function parsePromo(texto: string, precoCentavos: number | null): number | null {
  if (!texto.includes("%")) return parseReais(texto);
  const m = /^\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*%\s*$/.exec(texto);
  if (!m || !precoCentavos) return null;
  const pct = Number(m[1].replace(",", "."));
  return pct > 0 ? Math.round(precoCentavos * (1 - pct / 100)) : null;
}

export const soDigitos = (s: string) => s.replace(/\D/g, "");

export function cpfValido(valor: string): boolean {
  const c = soDigitos(valor);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for (const t of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += Number(c[i]) * (t + 1 - i);
    const dv = ((soma * 10) % 11) % 10;
    if (dv !== Number(c[t])) return false;
  }
  return true;
}

export const emailValido = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 160;

/** Telefone brasileiro com DDD (10 ou 11 dígitos), aceitando o 55 na frente. Devolve só dígitos ou null. */
export function whatsappValido(valor: string): string | null {
  let d = soDigitos(valor);
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  return d.length === 10 || d.length === 11 ? d : null;
}

export const descontoPct = (cheioCentavos: number, finalCentavos: number) => Math.round((1 - finalCentavos / cheioCentavos) * 100);

/** Parcelamento sem juros que a loja pode anunciar (nenhuma parcela abaixo de R$ 5). null = não anunciar. */
export function parcelaSemJuros(centavos: number, vezes = 1) {
  const n = Math.min(vezes, Math.floor(centavos / 500));
  return n >= 2 ? { n, centavos: Math.round(centavos / n) } : null;
}

export const cepValido = (s: string) => soDigitos(s).length === 8;

export const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Compara cidades ignorando acento, maiúsculas e espaços extras. */
export const mesmaCidade = (a: string, b: string) =>
  !!a && !!b && semAcento(a).toLowerCase().replace(/\s+/g, " ").trim() === semAcento(b).toLowerCase().replace(/\s+/g, " ").trim();

export const slugify = (s: string) =>
  semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "item";

/** Link de WhatsApp com mensagem pronta. */
export const linkWhatsApp = (telefone: string, mensagem: string) => `https://wa.me/${soDigitos(telefone)}?text=${encodeURIComponent(mensagem)}`;

export const cotarPeca = (telefone: string, nome: string, tag: string) =>
  linkWhatsApp(telefone, `Olá! Vi no site da WT Joias a peça '${nome}' banhada a ouro 18k e gostaria de saber se está disponível e o valor. ${tag}`.trim());

/* ── Máscaras de formulário (usadas no navegador) ── */
export const maskCpf = (v: string) => {
  const d = soDigitos(v).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1-$2");
};
export const maskTel = (v: string) => {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
export const maskCep = (v: string) => {
  const d = soDigitos(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};
