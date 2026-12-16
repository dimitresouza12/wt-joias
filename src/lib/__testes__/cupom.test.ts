import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularDesconto, codigoCupomValido, normalizarCodigo, type RegraCupom } from "../cupom-regras";
import { parsePromo, temValor } from "../util";

const itens = [{ produtoId: "a", precoCentavos: 10000, quantidade: 2 }, { produtoId: "b", precoCentavos: 5000, quantidade: 1 }];
const regra = (r: Partial<RegraCupom>): RegraCupom => ({ tipo: "porcentagem", valor: 10, todas: true, minimoCentavos: 0, ...r });
const nenhum = new Set<string>();

test("cupom: porcentagem na loja toda e só nas peças escolhidas", () => {
  assert.deepEqual(calcularDesconto(regra({}), itens, nenhum), { descontoCentavos: 2500 });
  assert.deepEqual(calcularDesconto(regra({ todas: false }), itens, new Set(["b"])), { descontoCentavos: 500 });
});

test("cupom: valor fixo não passa das peças escolhidas nem zera o pedido", () => {
  assert.deepEqual(calcularDesconto(regra({ tipo: "valor", valor: 8000, todas: false }), itens, new Set(["b"])), { descontoCentavos: 5000 });
  assert.deepEqual(calcularDesconto(regra({ tipo: "valor", valor: 999999 }), itens, nenhum), { descontoCentavos: 24900 });
});

test("cupom: compra mínima e peça fora do cupom são recusadas", () => {
  assert.ok("erro" in calcularDesconto(regra({ minimoCentavos: 30000 }), itens, nenhum));
  assert.ok("erro" in calcularDesconto(regra({ todas: false }), itens, new Set(["x"])));
  assert.ok("erro" in calcularDesconto(regra({ todas: false }), itens, nenhum));
});

test("cupom: código é normalizado e limitado", () => {
  assert.equal(normalizarCodigo("  natal 10 "), "NATAL10");
  assert.equal(codigoCupomValido("NATAL10"), true);
  assert.equal(codigoCupomValido("AB"), false);
  assert.equal(codigoCupomValido("NATAL'10"), false);
});

test("promoção: aceita reais ou porcentagem do preço", () => {
  assert.equal(parsePromo("899,90", 100000), 89990);
  assert.equal(parsePromo("10%", 100000), 90000);
  assert.equal(parsePromo("12,5 %", 8000), 7000);
  assert.equal(parsePromo("10%", null), null);
  assert.equal(parsePromo("100%", 1000), null);
  assert.equal(parsePromo("abc%", 1000), null);
  assert.equal(temValor("%"), false);
  assert.equal(temValor("5%"), true);
});
