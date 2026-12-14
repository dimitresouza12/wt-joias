// SÓ DESENVOLVIMENTO: enche o banco local de preços, estoque e ~90 dias de vendas fictícias, para ver o dashboard.
//   npm run db:demo            cria (preços nas peças sem preço + pedidos de demonstração)
//   npm run db:demo -- limpar  remove os pedidos de demonstração e zera preços e estoque
// Recusa rodar fora de localhost. Os pedidos de demonstração usam e-mails @demo.test.
import pg from "pg";

const URL = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5434/wtjoias";
if (!/localhost|127\.0\.0\.1/.test(URL)) {
  console.error("Recusado: o banco não é local.");
  process.exit(1);
}

const c = new pg.Client({ connectionString: URL });
await c.connect();

if (process.argv.includes("limpar")) {
  await c.query("delete from pedidos where comprador_email like '%@demo.test'");
  await c.query("delete from variacoes where ordem > 0"); // as variações extras que a demonstração criou
  await c.query("update variacoes set preco_centavos = null, preco_promo_centavos = null, estoque = 0");
  console.log("Demonstração removida.");
  await c.end();
  process.exit(0);
}

// 1) preços e estoque plausíveis por categoria (só onde ainda não há preço)
const faixa: Record<string, [number, number]> = {
  "catalogo-correntes-2mm": [89, 159], "catalogo-correntes-4mm": [189, 389], "catalogo-pingentes-p": [59, 119], "catalogo-pingentes-m": [99, 219],
  "catalogo-pulseiras-finas": [69, 129], "catalogo-pulseiras-4mm": [149, 289], "catalogo-braceletes": [249, 449], "catalogo-dedeiras": [129, 249], "catalogo-escapularios": [79, 159],
};
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const entre = (a: number, b: number) => Math.round(a + rnd() * (b - a));

const { rows: vars } = await c.query(
  `select v.id, v.produto_id, ca.slug as cat, p.nome from variacoes v join produtos p on p.id = v.produto_id join categorias ca on ca.id = p.categoria_id
   where v.preco_centavos is null order by p.id, v.ordem`);
for (const v of vars) {
  const [a, b] = faixa[v.cat] ?? [89, 199];
  const preco = entre(a, b) * 100 - 10; // termina em ,90
  const promo = rnd() < 0.12 ? Math.round((preco * 0.85) / 100) * 100 - 10 : null;
  const estoque = rnd() < 0.08 ? 0 : rnd() < 0.2 ? entre(1, 2) : entre(3, 14);
  await c.query("update variacoes set preco_centavos = $2, preco_promo_centavos = $3, estoque = $4 where id = $1", [v.id, preco, promo, estoque]);
}
// alguns produtos com 3 comprimentos, para a demonstração das variações
const { rows: correntes } = await c.query(
  `select p.id from produtos p join categorias ca on ca.id = p.categoria_id where ca.slug in ('catalogo-correntes-2mm','catalogo-correntes-4mm') order by p.ordem limit 6`);
for (const p of correntes) {
  await c.query("delete from variacoes where produto_id = $1 and ordem > 0", [p.id]);
  const { rows: [base] } = await c.query("select preco_centavos from variacoes where produto_id = $1 order by ordem limit 1", [p.id]);
  await c.query("update variacoes set rotulo = '50 cm' where produto_id = $1", [p.id]);
  for (const [i, cm] of [60, 70].entries()) {
    await c.query("insert into variacoes (produto_id, rotulo, preco_centavos, estoque, peso_g, ordem) values ($1,$2,$3,$4,$5,$6)", [p.id, `${cm} cm`, base.preco_centavos + (i + 1) * 2000, entre(0, 9), 12 + i * 4, i + 1]);
  }
}

// 2) pedidos de demonstração
const nomes = ["Carlos Henrique Lima", "Rafael Souza Alves", "Thiago Medeiros", "João Pedro Nogueira", "Lucas Ferreira", "Mateus Cavalcante", "Gabriel Rocha", "Pedro Henrique Dias", "Rodrigo Barros", "Felipe Araújo", "André Luiz Costa", "Bruno Martins", "Diego Fernandes", "Marcos Vinícius", "Ítalo Carvalho", "Davi Lucas Moreira", "Samuel Teixeira", "Renato Pinheiro"];
const cidades: [string, string][] = [["Sobral", "CE"], ["Fortaleza", "CE"], ["Crato", "CE"], ["Juazeiro do Norte", "CE"], ["Teresina", "PI"], ["Recife", "PE"], ["Natal", "RN"], ["São Paulo", "SP"], ["Brasília", "DF"], ["Salvador", "BA"]];
const { rows: vendaveis } = await c.query(
  `select v.id, p.nome, v.rotulo, v.preco_centavos, v.preco_promo_centavos, v.peso_g,
     (select url from produto_fotos f where f.produto_id = p.id order by ordem limit 1) as foto
   from variacoes v join produtos p on p.id = v.produto_id where v.preco_centavos > 0`);
// popularidade: poucos produtos concentram as vendas
const peso = vendaveis.map(() => Math.pow(rnd(), 2.2) + 0.03);
const total = peso.reduce((s, x) => s + x, 0);
const sorteia = () => { let r = rnd() * total; for (let i = 0; i < peso.length; i++) { r -= peso[i]; if (r <= 0) return vendaveis[i]; } return vendaveis[0]; };

let criados = 0;
for (let dia = 89; dia >= 0; dia--) {
  const base = 1.2 + (89 - dia) / 89 * 1.6 + (dia % 7 === 5 || dia % 7 === 6 ? 0.8 : 0); // cresce com o tempo e sobe no fim de semana
  const qtd = Math.max(0, Math.round(base + (rnd() - 0.5) * 2.2));
  for (let k = 0; k < qtd; k++) {
    const nItens = rnd() < 0.7 ? 1 : rnd() < 0.8 ? 2 : 3;
    const itens = Array.from({ length: nItens }, () => sorteia());
    const quando = new Date(Date.now() - dia * 86400000 - entre(0, 12) * 3600000);
    const [cidade, uf] = cidades[Math.floor(rnd() * cidades.length)];
    const local = cidade === "Sobral";
    const metodo = rnd() < 0.68 ? "pix" : "cartao";
    const parcelas = metodo === "cartao" ? [1, 2, 3, 6, 10, 12][Math.floor(rnd() * 6)] : 1;
    const frete = local ? 0 : [2890, 3490, 4550, 5290][Math.floor(rnd() * 4)];
    const sub = itens.reduce((s, i) => s + (i.preco_promo_centavos ?? i.preco_centavos), 0);
    let status = "entregue";
    if (dia < 1) status = ["pagamento_informado", "pago", "aguardando_pagamento", "em_separacao"][Math.floor(rnd() * 4)];
    else if (dia < 4) status = ["pago", "em_separacao", "enviado"][Math.floor(rnd() * 3)];
    else if (dia < 10) status = rnd() < 0.5 ? "enviado" : "entregue";
    if (rnd() < 0.04 && dia > 3) status = "cancelado";
    const nome = nomes[Math.floor(rnd() * nomes.length)];
    const vendido = ["pago", "em_separacao", "enviado", "entregue"].includes(status);
    const codigo = Buffer.from(`${Date.now()}${dia}${k}${Math.random()}`).toString("base64url").slice(0, 22).padEnd(22, "x");
    const { rows: [p] } = await c.query(
      `insert into pedidos (codigo, status, metodo, comprador_nome, comprador_cpf, comprador_email, comprador_whatsapp, entrega_tipo, end_cep, end_logradouro, end_numero, end_bairro, end_cidade, end_uf,
         frete_servico, frete_centavos, subtotal_centavos, total_centavos, parcelas, pago_em, criado_em, atualizado_em, rastreio)
       values ($1,$2,$3,$4,'52998224725',$5,'88999990000',$6,'62010010','Rua Floriano Peixoto','100','Centro',$7,$8,$9,$10,$11,$12,$13,$14,$15,$15,$16) returning id`,
      [codigo, status, metodo, nome, `${nome.split(" ")[0].toLowerCase()}${criados}@demo.test`, local ? "local" : "envio", cidade, uf,
        local ? `Entrega grátis em Sobral` : "SEDEX", frete, sub, sub + frete, parcelas, vendido ? new Date(quando.getTime() + entre(5, 90) * 60000) : null, quando,
        status === "enviado" || status === "entregue" ? `BR${entre(100000000, 999999999)}SF` : null]);
    for (const i of itens) {
      await c.query("insert into pedido_itens (pedido_id, variacao_id, produto_nome, variacao_rotulo, foto_url, preco_centavos, quantidade, peso_g) values ($1,$2,$3,$4,$5,$6,1,$7)",
        [p.id, i.id, i.nome, i.rotulo, i.foto, i.preco_promo_centavos ?? i.preco_centavos, i.peso_g]);
    }
    criados++;
  }
}
console.log(`Demonstração: ${vars.length} variações com preço e ${criados} pedidos.`);
await c.end();
