-- Pix automático (Mercado Pago): a cobrança gerada para cada pedido. pix_falhou = o Mercado Pago não respondeu e o pedido seguiu no Pix manual.
alter table pedidos
  add column pix_mp_id text,
  add column pix_payload text,
  add column pix_falhou boolean not null default false;
