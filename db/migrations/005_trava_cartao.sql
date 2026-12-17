-- Trava de uma cobrança no cartão. Enquanto vale, o pedido não aceita outra tentativa (nem troca de pagamento,
-- nem expira). Num pedido "pagamento_informado" no cartão, marca que não sabemos se a cobrança saiu: passado o
-- prazo sem notícia do Mercado Pago, o pedido volta a aceitar pagamento.
alter table pedidos add column cartao_trava_ate timestamptz;
