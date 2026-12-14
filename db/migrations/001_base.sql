-- WT Joias: loja online. Valores em centavos. Preço vazio significa "sob consulta".

create table admins (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  nome text not null,
  senha_hash text not null,
  senha_alterada_em timestamptz,
  criado_em timestamptz not null default now()
);

create table categorias (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  titulo text not null,
  eyebrow text not null default '',
  descricao text not null default '',
  grupo text not null default '',
  quantidade_inicial int not null default 8 check (quantidade_inicial between 1 and 100),
  ordem int not null default 0,
  visivel boolean not null default true,
  criado_em timestamptz not null default now()
);

create table produtos (
  id uuid primary key default gen_random_uuid(),
  categoria_id uuid not null references categorias(id) on delete restrict,
  slug text not null unique,
  nome text not null,
  detalhe text not null default 'Banhada a ouro 18k',
  descricao text not null default '',
  tag_whatsapp text not null default '',
  especificacoes jsonb not null default '[]'::jsonb,
  ativo boolean not null default true,
  destaque boolean not null default false,
  ordem int not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index produtos_categoria_idx on produtos (categoria_id, ordem);

create table produto_fotos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references produtos(id) on delete cascade,
  url text not null,
  alt text not null default '',
  ordem int not null default 0
);
create index produto_fotos_produto_idx on produto_fotos (produto_id, ordem);

create table variacoes (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references produtos(id) on delete cascade,
  rotulo text not null default 'Único',
  sku text,
  preco_centavos int check (preco_centavos is null or preco_centavos >= 0),
  preco_promo_centavos int check (preco_promo_centavos is null or preco_promo_centavos >= 0),
  estoque int not null default 0 check (estoque >= 0),
  peso_g int check (peso_g is null or peso_g >= 0),
  ativo boolean not null default true,
  ordem int not null default 0
);
create index variacoes_produto_idx on variacoes (produto_id, ordem);

create sequence pedido_numero_seq start 1001;

create table pedidos (
  id uuid primary key default gen_random_uuid(),
  numero int not null unique default nextval('pedido_numero_seq'),
  codigo text not null unique,
  status text not null default 'aguardando_pagamento' check (status in
    ('aguardando_pagamento','pagamento_informado','pago','em_separacao','enviado','entregue','expirado','cancelado','reembolsado')),
  metodo text not null check (metodo in ('pix','cartao')),
  comprador_nome text not null,
  comprador_cpf text not null,
  comprador_email text not null,
  comprador_whatsapp text not null,
  entrega_tipo text not null check (entrega_tipo in ('envio','local','retirada')),
  end_cep text, end_logradouro text, end_numero text, end_complemento text, end_bairro text, end_cidade text, end_uf text,
  frete_servico text,
  frete_prazo_dias int,
  frete_centavos int not null default 0 check (frete_centavos >= 0),
  subtotal_centavos int not null check (subtotal_centavos >= 0),
  total_centavos int not null check (total_centavos >= 0),
  parcelas int not null default 1 check (parcelas between 1 and 12),
  pix_txid text,
  comprovante_chave text,
  pagamento_informado_em timestamptz,
  pago_em timestamptz,
  mp_payment_id text,
  mp_status text,
  rastreio text,
  enviado_em timestamptz,
  entregue_em timestamptz,
  expira_em timestamptz,
  observacao_admin text not null default '',
  ip text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index pedidos_status_idx on pedidos (status, criado_em desc);
create index pedidos_expira_idx on pedidos (expira_em) where status = 'aguardando_pagamento';

create table pedido_itens (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references pedidos(id) on delete cascade,
  variacao_id uuid references variacoes(id) on delete set null,
  produto_nome text not null,
  variacao_rotulo text not null,
  foto_url text,
  preco_centavos int not null check (preco_centavos >= 0),
  quantidade int not null check (quantidade > 0),
  peso_g int
);
create index pedido_itens_pedido_idx on pedido_itens (pedido_id);

create table pedido_eventos (
  id bigserial primary key,
  pedido_id uuid not null references pedidos(id) on delete cascade,
  quando timestamptz not null default now(),
  quem text not null,
  tipo text not null,
  detalhe text not null default ''
);
create index pedido_eventos_pedido_idx on pedido_eventos (pedido_id, quando);

create table config (
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz not null default now()
);

create table webhook_eventos (
  id text primary key,
  recebido_em timestamptz not null default now()
);

create table emails_saida (
  id bigserial primary key,
  para text not null,
  assunto text not null,
  texto text not null,
  html text,
  criado_em timestamptz not null default now()
);
