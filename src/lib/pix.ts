import QRCode from "qrcode";
import { soDigitos, semAcento } from "./util";

/**
 * Pix "copia e cola" (BR Code estático, padrão do Banco Central) com o valor do pedido.
 * O Inter em conta pessoal não avisa o site quando o Pix cai: o lojista confere no extrato e confirma no painel.
 */
export type TipoChave = "telefone" | "cpf" | "cnpj" | "email" | "aleatoria";

/** Põe a chave no formato do DICT: telefone com +55, e-mail em minúsculas, CPF/CNPJ só dígitos. */
export function normalizarChave(chave: string, tipo: TipoChave): string {
  const t = chave.trim();
  if (tipo === "telefone") {
    let d = soDigitos(t);
    if (d.length === 10 || d.length === 11) d = "55" + d;
    return "+" + d;
  }
  if (tipo === "cpf" || tipo === "cnpj") return soDigitos(t);
  if (tipo === "email") return t.toLowerCase();
  return t.toLowerCase();
}

const campo = (id: string, valor: string) => id + String(valor.length).padStart(2, "0") + valor;

export function crc16(texto: string): string {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

const limpar = (s: string, max: number) =>
  semAcento(s).replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().trim().slice(0, max) || "WT JOIAS";

export function gerarBRCode(p: { chave: string; valorCentavos: number; nome: string; cidade: string; txid: string }): string {
  if (!p.chave) throw new Error("A chave Pix da loja não está configurada.");
  if (p.valorCentavos <= 0) throw new Error("Valor inválido para o Pix.");
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", p.chave);
  const txid = p.txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const corpo =
    campo("00", "01") +
    campo("01", "11") +
    campo("26", conta) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("54", (p.valorCentavos / 100).toFixed(2)) +
    campo("58", "BR") +
    campo("59", limpar(p.nome, 25)) +
    campo("60", limpar(p.cidade, 15)) +
    campo("62", campo("05", txid)) +
    "6304";
  return corpo + crc16(corpo);
}

export const qrDataUrl = (payload: string) => QRCode.toDataURL(payload, { margin: 1, width: 360, errorCorrectionLevel: "M" });
