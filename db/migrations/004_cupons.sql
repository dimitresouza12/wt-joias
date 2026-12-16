-- Cupons de desconto. "todas" = vale para a loja inteira; senão, só para as peças ligadas em cupom_produtos.
-- (Sem "todas", um cupom que perdesse as suas peças passaria a valer para tudo.)
create table cupons (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  tipo text not null check (tipo in ('porcentagem','valor')),
  valor int not null check (valor > 0),
  todas boolean not null default true,
  minimo_centavos int not null default 0 check (minimo_centavos >= 0),
  usos_max int check (usos_max is null or usos_max > 0),
  valido_ate date,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  check (tipo <> 'porcentagem' or valor <= 90)
);

create table cupom_produtos (
  cupom_id uuid not null references cupons(id) on delete cascade,
  produto_id uuid not null references produtos(id) on delete cascade,
  primary key (cupom_id, produto_id)
);

alter table pedidos
  add column cupom_id uuid references cupons(id) on delete set null,
  add column cupom_codigo text,
  add column desconto_centavos int not null default 0 check (desconto_centavos >= 0);
