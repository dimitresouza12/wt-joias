import { test } from "node:test";
import assert from "node:assert/strict";
import { bandeiraDoMp, bandeiraDoNumero, gruposDoCartao, nomeDoBanco } from "../cartao";

test("reconhece a bandeira pelo começo do número", () => {
  const casos: [string, string][] = [
    ["42356477", "visa"], ["50314332", ""], ["51629200", "master"], ["22210000", "master"], ["27200000", "master"],
    ["37515390", "amex"], ["34000000", "amex"], ["30569300", "diners"], ["60628200", "hipercard"],
    ["40117800", "elo"], ["50670000", "elo"], ["63629700", "elo"], ["65003100", "elo"], ["", ""], ["99", ""],
  ];
  for (const [n, esperado] of casos) assert.equal(bandeiraDoNumero(n), esperado, n);
});

test("débito do Mercado Pago usa o desenho da mesma bandeira", () => {
  assert.equal(bandeiraDoMp("debvisa"), "visa");
  assert.equal(bandeiraDoMp("master"), "master");
  assert.equal(bandeiraDoMp("pix"), "");
});

test("Amex agrupa em 4-6-5", () => {
  assert.deepEqual(gruposDoCartao("amex"), [4, 6, 5]);
  assert.deepEqual(gruposDoCartao("visa"), [4, 4, 4, 4]);
});

test("mostra o banco do cliente, não a bandeira repetida", () => {
  assert.equal(nomeDoBanco("Nubank"), "Nubank");
  assert.equal(nomeDoBanco("Banco Do Brasil S.A."), "Banco do Brasil");
  for (const n of ["Visa", "Mastercard", "American Express", "Elo", "", undefined]) assert.equal(nomeDoBanco(n), "", String(n));
});
