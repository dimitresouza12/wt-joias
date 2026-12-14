-- Convites de acesso ao painel: o administrador principal gera um link e a pessoa cria a própria senha.
-- Guardamos só o hash do token; o convite some quando é usado.
create table admin_convites (
  token_hash text primary key,
  email text not null unique,
  expira_em timestamptz not null,
  criado_por uuid not null references admins(id) on delete cascade,
  criado_em timestamptz not null default now()
);
