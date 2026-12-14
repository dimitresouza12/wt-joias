# WT Joias — Banhado a Ouro 18K

Loja online de joias banhadas a ouro 18k para público masculino de alto padrão. Site cinematográfico (GSAP + Lenis) com **catálogo, sacola, checkout (Pix e cartão), frete e painel do lojista**.

🔗 **[Visite o site](https://wtjoias.com.br/)** — https://wtjoias.com.br/

## 🎯 Marca & Conceito

- **Posicionamento**: grife de joias premium, banhadas a ouro 18k de alta qualidade
- **Modelo**: vitrine de desejo **com loja**. Peça com preço cadastrado vende no site; peça sem preço aparece como "sob consulta" e continua convertendo pelo WhatsApp (botão flutuante + CTAs com hashtags)
- **O lojista é independente**: cadastra produtos, fotos, preços, estoque e especificações sozinho, pelo painel em `/admin`

## 🛒 Como funciona

**Cliente**: escolhe a peça → comprimento e quantidade → sacola → dados e CEP → frete → paga → acompanha em `/pedido/<código>` (e por e-mail).

| Parte | Como é |
|---|---|
| Pix | QR Code e copia e cola gerados no site (BR Code com o valor do pedido, chave do Inter). O Inter em **conta pessoa física não avisa o site** quando o Pix cai: o cliente toca em "Já paguei" (pode anexar comprovante) e o lojista **confere no extrato e confirma no painel** |
| Cartão | Mercado Pago, dentro do site (Secure Fields: o número do cartão nunca passa pelo nosso servidor), até 12x. Confirmação automática por webhook |
| Frete | SuperFrete (PAC, SEDEX, Mini Envios) cotado em tempo real; entrega grátis na cidade do lojista; retirada na loja |
| Etiqueta | O lojista gera no próprio SuperFrete e cola o código de rastreio no painel; o cliente recebe e-mail com o link de rastreio |
| Estoque | Reservado ao criar o pedido (atômico). Pix não pago em 24 h expira e devolve o estoque |

**Painel** (em `painel.wtjoias.com.br`): dashboard de vendas (faturamento, comparação com o período anterior, gráfico diário, mais vendidos, Pix x cartão, estoque baixo, fila de trabalho), pedidos (conferir Pix, separar, enviar, cancelar), relatório de vendas com planilha CSV, produtos (várias fotos, variações com preço/promoção/estoque, especificações), **preços e estoque em massa com prévia de como a peça fica no site**, categorias e configurações. O painel foi pensado para o celular: tema gelo, barra de abas no polegar, **cadastro rápido de peça com foto da câmera** (`/admin/produtos/rapido`), troca de foto da capa com um toque na lista de produtos e atalho "Esgotar" no estoque.

**Dois endereços, um só sistema**: a loja (`wtjoias.com.br`) e o painel (`painel.wtjoias.com.br`) são o mesmo site e o mesmo banco. O `src/middleware.ts` separa o que cada endereço entrega: a loja responde 404 em `/admin`, e o painel responde 404 para páginas da loja. O login do painel só vale no endereço do painel.

## 🎨 Stack

- **Framework**: Next.js 15 (App Router, Turbopack), React 19
- **Banco**: Postgres (`pg`, migrações SQL em `db/migrations`)
- **Animações**: GSAP + `@gsap/react`; scroll com Lenis (exceto no `/admin`)
- **Estilo**: CSS Modules (sem Tailwind). Tema claro **champagne** (`--bg #ede0c4`), com abertura, coleção, faixa e lightbox escuros
- **Fotos**: enviadas pelo painel, convertidas para WebP (`sharp`) e guardadas em `UPLOAD_DIR`
- **E-mail**: Resend (sem chave, grava na tabela `emails_saida`)

## 🚀 Como rodar (desenvolvimento)

```bash
npm install
npm run dev          # sobe o Postgres local, migra, importa o catálogo e abre o site (http://localhost:3000) e o painel (http://painel.localhost:3000)
npm run db:demo      # (só desenvolvimento) preços, estoque e 90 dias de vendas fictícias para ver o dashboard; `npm run db:demo -- limpar` remove
npm run db:stop      # para o Postgres local (ele fica de pé de propósito depois de fechar o site)
npm test             # testes unitários (Pix, CPF, dinheiro)
npm run e2e          # teste ponta a ponta no navegador (precisa do `npm run dev` rodando e do banco SEM a demonstração: rode `npm run db:demo -- limpar` antes)
npm run e2e:mobile   # painel no celular: layout, toque, acessibilidade (axe) e os fluxos rápidos de foto, preço e estoque (precisa do `npm run dev` e dos dados de demonstração)
```

Na primeira vez, copie `.env.example` para `.env.local` e preencha. Para testar sem credenciais reais, ponha `FRETE_FAKE=1` e `CARTAO_SANDBOX=1` (só valem fora de produção). Crie o acesso ao painel com:

```bash
ADMIN_EMAIL=email@dominio.com ADMIN_PASSWORD='uma-senha-longa' npm run admin:criar
```

## 🌐 Publicar no Easypanel

1. **Postgres**: criar um serviço Postgres (nome sugerido `wt-joias-db`) e copiar a URL interna para `DATABASE_URL`. **Não é preciso rodar comando**: na subida (`npm start`, `scripts/start.mts`) o site cria as tabelas, importa as 101 peças (sem preço) se o banco estiver vazio e cria o primeiro acesso do painel com `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
2. **Volume persistente** para as fotos: montar em `/data/uploads` e definir `UPLOAD_DIR=/data/uploads`. **Entrar no backup junto com o banco.**
3. **Variáveis**: `DATABASE_URL`, `AUTH_SECRET` (32+ bytes aleatórios), `UPLOAD_DIR`, `SITE_URL=https://wtjoias.com.br`, `PAINEL_HOST=painel.wtjoias.com.br`, `PAINEL_URL=https://painel.wtjoias.com.br`, `SUPERFRETE_TOKEN`, `MP_ACCESS_TOKEN`, `MP_PUBLIC_KEY`, `MP_WEBHOOK_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`. Nunca definir `FRETE_FAKE` nem `CARTAO_SANDBOX` em produção.
4. **Domínios**: no serviço do Easypanel, cadastrar **os dois** domínios (`wtjoias.com.br` e `painel.wtjoias.com.br`), com HTTPS. No Cloudflare, criar o registro `painel` apontando para o mesmo servidor, também com proxy ligado.
5. **Acessos**: a conta de `ADMIN_EMAIL` é a principal. O lojista cria a própria conta por um link de convite (48 h, uso único) gerado em **Minha conta → Acessos ao painel**. Definir `ADMIN_EMAIL` e `ADMIN_PASSWORD` (10 caracteres ou mais) antes da primeira implantação. Depois de entrar no painel, trocar a senha e apagar `ADMIN_PASSWORD`. Para redefinir uma senha esquecida: `npm run admin:criar` no console.
6. **Webhook do Mercado Pago**: cadastrar `https://wtjoias.com.br/api/mp/webhook` (aplicação do tipo **API de Orders**, evento "Order (Mercado Pago)") e copiar o segredo para `MP_WEBHOOK_SECRET`.
7. **Cloudflare**: manter o site atrás do proxy e **restringir a origem aos IPs da Cloudflare**. O limite de tentativas (login, pedidos, CEP) usa o IP do cabeçalho `cf-connecting-ip`; se a origem ficar aberta, esse cabeçalho pode ser forjado.
8. **Teste real**: um pedido de R$ 1,00 no Pix e outro no cartão antes de divulgar.
9. O banco e as fotos precisam de **backup diário**.

> O adaptador do Mercado Pago foi escrito contra a documentação oficial e testado no modo sandbox local, mas **não contra a API real** (faltavam as credenciais). Valide com as credenciais de teste da conta do lojista antes de ligar o cartão.

## 📦 Estrutura

```
src/
├── app/
│   ├── page.tsx              vitrine (lê o catálogo do banco; reserva estática se o banco cair)
│   ├── checkout/  pedido/[codigo]/  trocas-e-devolucoes/  privacidade/  termos/
│   ├── admin/                painel (login, (painel)/dashboard|pedidos|vendas|produtos|precos|categorias|config)
│   └── api/                  pedidos, frete, cep, carrinho, cartão, webhook MP, fotos
├── components/               um componente = um .tsx + um .module.css
├── lib/                      db, auth, pedidos, frete, pix, mp, email, arquivos, config
└── data/catalogo-inicial.ts  catálogo de partida (seed e vitrine de reserva)
db/migrations/                SQL versionado
scripts/                      db, seed, criar-admin, e2e
```

**Regra**: um componente = um `.tsx` + um `.module.css`. Sem exceções.

## 🎬 Animações — padrão do projeto

- **Ease**: `power3.out`. **Duração mínima**: 0.6 s. **Proibido**: bounce, elastic, ease-in-out, `translateY` < 24 px em entradas, durações redondas (500 ms, 1000 ms)
- Lenis inicializado uma única vez em `LenisProvider` (desligado em `/admin`), alimentando o ScrollTrigger. Nunca `window.addEventListener('scroll')`. Painéis roláveis usam `data-lenis-prevent`

## 📞 WhatsApp

**Número**: +55 88 99406-8397 (configurável no painel). Tags de conversa: `#QueroCordao`, `#QueroPingente`, `#QueroAcessorios`.

## 📄 Licença

© 2026 WT Joias. Todos os direitos reservados.

Desenvolvido por [Otimiza Aí](https://otimizai.net.br/)
