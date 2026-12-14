import test from "node:test";
import assert from "node:assert/strict";
import { crc16, gerarBRCode, normalizarChave } from "../pix";
import { cpfValido, parseReais, whatsappValido, mesmaCidade } from "../util";

test("CRC16 bate com o exemplo do manual do Banco Central", () => {
  const corpo = "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304";
  assert.equal(crc16(corpo), "1D3D");
});

test("BR Code traz valor, chave de telefone e termina com CRC válido", () => {
  const code = gerarBRCode({ chave: normalizarChave("(88) 99406-8397", "telefone"), valorCentavos: 15990, nome: "WT Joias", cidade: "Fortaleza", txid: "WT1001" });
  assert.ok(code.includes("0014br.gov.bcb.pix0114+5588994068397"));
  assert.ok(code.includes("5406159.90"));
  assert.ok(code.includes("5908WT JOIAS"));
  assert.equal(code.slice(-4), crc16(code.slice(0, -4)));
});

test("chaves são normalizadas", () => {
  assert.equal(normalizarChave("88994068397", "telefone"), "+5588994068397");
  assert.equal(normalizarChave("+55 88 99406-8397", "telefone"), "+5588994068397");
  assert.equal(normalizarChave("529.982.247-25", "cpf"), "52998224725");
  assert.equal(normalizarChave(" A@B.com ", "email"), "a@b.com");
});

test("valor zero ou chave vazia são recusados", () => {
  assert.throws(() => gerarBRCode({ chave: "", valorCentavos: 100, nome: "x", cidade: "y", txid: "a" }));
  assert.throws(() => gerarBRCode({ chave: "+5588994068397", valorCentavos: 0, nome: "x", cidade: "y", txid: "a" }));
});

test("CPF: válido e inválidos", () => {
  assert.equal(cpfValido("529.982.247-25"), true);
  assert.equal(cpfValido("111.111.111-11"), false);
  assert.equal(cpfValido("123.456.789-00"), false);
  assert.equal(cpfValido("123"), false);
});

test("dinheiro, whatsapp e cidade", () => {
  assert.equal(parseReais("R$ 1.234,56"), 123456);
  assert.equal(parseReais("12,5"), 1250);
  assert.equal(parseReais("abc"), null);
  assert.equal(whatsappValido("+55 (88) 99406-8397"), "88994068397");
  assert.equal(whatsappValido("123"), null);
  assert.equal(mesmaCidade("Sobral", " sobral "), true);
  assert.equal(mesmaCidade("São Paulo", "sao paulo"), true);
  assert.equal(mesmaCidade("", ""), false);
});
