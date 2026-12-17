/** Bandeira pelo começo do número. Serve para desenhar o cartão na hora; quem decide a cobrança é o Mercado Pago. */
export type Bandeira = "visa" | "master" | "amex" | "elo" | "hipercard" | "diners" | "";

const ELO = /^(401178|401179|431274|438935|451416|457393|45763[12]|504175|5067|509|627780|636297|636368|65003[1-35-9]|65004|65005[01]|6504|65050|65051|65052|65053|65054|65055|65056|65057|65058|65059|65070|65071|65072|6509|65165|65166|65167|65500|65501|65502|65503|65504|65505)/;

export function bandeiraDoNumero(digitos: string): Bandeira {
  const d = digitos.replace(/\D/g, "");
  if (!d) return "";
  if (ELO.test(d)) return "elo"; // antes da Visa: parte dos cartões Elo começa com 4
  if (/^(606282|3841[046]0)/.test(d)) return "hipercard";
  if (/^3[47]/.test(d)) return "amex";
  if (/^3(0[0-5]|[68])/.test(d)) return "diners";
  if (d.startsWith("4")) return "visa";
  if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(d)) return "master";
  return "";
}

/** O Mercado Pago chama o débito de "debvisa", "debmaster"…; para o desenho é a mesma bandeira. */
export function bandeiraDoMp(id: string): Bandeira {
  const b = id.replace(/^deb/, "");
  return b === "visa" || b === "master" || b === "amex" || b === "elo" || b === "hipercard" || b === "diners" ? b : "";
}

/** Como o número é agrupado no cartão. */
export const gruposDoCartao = (b: Bandeira) => (b === "amex" ? [4, 6, 5] : b === "diners" ? [4, 6, 4] : [4, 4, 4, 4]);

/** Nome do banco como o Mercado Pago informa. Quando ele só repete a bandeira ("Visa"), não há banco a mostrar. */
export function nomeDoBanco(emissor: string | undefined): string {
  const nome = (emissor ?? "").replace(/\s+S[./]?A\.?$/i, "").replace(/ (Do|Da|De) /g, (m) => m.toLowerCase()).trim();
  return /^(visa|mastercard|master|american express|amex|elo|hipercard|diners( club)?)$/i.test(nome) ? "" : nome;
}
