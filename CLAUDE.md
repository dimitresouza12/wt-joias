# Regras do Projeto — WT Joias

## Marca
- Grife de joias em ouro 18k legítimo (750), público masculino de alto padrão.
- O site é uma Vitrine de Desejo COM loja: peça com preço cadastrado no painel vende no site (sacola, checkout, Pix e cartão); peça sem preço fica "sob consulta" e converte pelo WhatsApp.
- O WhatsApp continua sendo o canal secundário (botão fixo + CTAs internos com tags #QueroCordao, #QueroPingente, #QueroAcessorios).
- O lojista é independente: preços, fotos, estoque e textos de produto vêm do banco, editados em /admin. Nunca fixar preço no código.
- Dinheiro é sempre inteiro em centavos. Preço, frete e total são SEMPRE recalculados no servidor; nunca confiar no que o navegador mandou.
- Número de cartão nunca passa pelo nosso servidor (só token do Mercado Pago) e nunca é logado.

## Animação
- Todo scroll usa Lenis. Nunca scroll nativo.
- Todo movimento usa GSAP. Nunca CSS transition em animações de entrada.
- Ease padrão do projeto: power3.out
- Duration mínima de entrada: 0.6s
- Nenhuma animação abaixo de 0.6s — sites cinematográficos são lentos com intenção.

## Lenis + ScrollTrigger
- Inicializar Lenis uma única vez no layout.tsx como Provider.
- Lenis deve alimentar o ScrollTrigger via lenis.on('scroll', ScrollTrigger.update).
- NUNCA usar window.addEventListener('scroll') quando Lenis estiver ativo.
- Exceção: o painel /admin usa rolagem nativa (o LenisProvider não inicia nele). Gavetas e janelas roláveis da loja levam data-lenis-prevent.

## Componentes
- Um componente = um .tsx + um .module.css. Sem exceções.
- Sem Tailwind inline. Todo CSS em .module.css.
- Todo componente com GSAP: useGSAP do @gsap/react, cleanup no return.

## Paleta (variáveis em globals.css)
Tema claro champagne. O Hero, a ScrollCamera, o AnuncioBanner e o lightbox continuam escuros (classe global `tema-escuro`, que redefine as variáveis nesses blocos).
- --bg: #ede0c4 (champagne) · --surface: #f5ebd5 · --surface2: #e0cfa6
- --ink: #16130f (texto) · --ink-rgb para rgba(var(--ink-rgb), .5) · --muted e --border derivam dele
- --gold: #7d5d16 (ouro fechado: texto e detalhes sobre o claro)
- --gold-fill: #c9a24c (ouro polido: botões, preenchimentos, anel pulsante) com --on-gold: #16130f por cima
- Em `.tema-escuro`: --bg #050505, --surface #121212, --ink #fff, --gold #c9a24c.
- Nunca usar cor fixa (#fff, #050505, rgba(255,255,255,x)) em seção clara: usar as variáveis.
- Grid de peças: 4 colunas (8 peças = 2 linhas certas), cards em subgrid (foto, nome e detalhe alinhados na linha). Containers das seções em max-width 1280px.

## Loja e painel
- Banco: Postgres via `pg` em src/lib/db.ts; migrações SQL em db/migrations (nunca editar uma migração já aplicada: criar a próxima).
- O painel vive em painel.wtjoias.com.br (PAINEL_HOST); a loja responde 404 em /admin. A separação é feita em src/middleware.ts. Em desenvolvimento o painel abre em http://painel.localhost:3000.
- Visual do painel: tema GELO (fundo #f4f5f7, cartões brancos) e fonte Plus Jakarta Sans nos títulos, ambos isolados no wrapper PainelTema: a loja continua champagne + Syne. O painel tem DOIS modos, claro (gelo) e escuro (preto quente + ouro), pelas variáveis do PainelTema (`data-tema`); a escolha fica no cookie `wt_painel_tema` e o botão TemaToggle fica no topo. Em CSS do painel use sempre as variáveis (--erro, --ok, --gold, --on-ink, --serie-2…), nunca cor fixa. Exceção aprovada pelo dono: o gráfico de faturamento (GraficoVendas) tem um degradê suave só sob a linha e uma dica que acompanha o mouse/dedo; fora isso, nada de degradês, brilhos ou sombras decorativas. Estilo sóbrio e plano, sem "cara de IA": sem degradês, brilhos, sombras decorativas, emoji, ícones em quadradinho colorido, pontinho em selo, saudação ou texto em caixa alta espaçada. Cantos discretos (variáveis --radius), linhas finas, ouro só no botão principal e em marcas de estado. Menu lateral claro; no celular, barra de abas embaixo (Início, Pedidos, botão Novo, Estoque, Mais) e menu em gaveta. Listas longas (pedidos, produtos, vendas) têm busca e paginação. Gráficos em SVG feitos à mão (sem biblioteca).
- Celular em primeiro lugar no painel: alvos de toque de 44 px ou mais, campos com 16 px (o iPhone não dá zoom), barra de salvar acima da barra de abas, sem rolagem lateral. Fluxos rápidos: /admin/produtos/rapido (foto da câmera + nome + preço + estoque), TrocarFoto (câmera no cartão do produto), "Esgotar" em preço e estoque. Foto sempre passa por reduzirFoto (src/lib/imagem-cliente.ts) antes de subir. Mudou o painel: rodar `npm run e2e:mobile`. Prévia do site: componente PreviewPeca, que repete as regras da vitrine (a partir de, esgotado, sob consulta); mudou a vitrine, ajustar o PreviewPeca junto.
- Toda Server Action e rota de /api/admin começa por requireAdmin()/adminOuNull(). Rotas públicas têm limite de tentativas (src/lib/limite.ts).
- Mudança no catálogo ou no estoque chama revalidatePath("/") para a vitrine atualizar na hora.
- Pagamento por provedor: Pix manual (src/lib/pix.ts, o lojista confirma no painel) e cartão Mercado Pago (src/lib/mp.ts). Frete: SuperFrete (src/lib/frete.ts).
- Testes: `npm test` (unitários) e `npm run e2e` (navegador, precisa do `npm run dev`). Rodar os dois antes de entregar mudança em pedidos, pagamento ou frete.

## O que nunca fazer
- bounce ou elastic em qualquer animação
- ease-in-out (parece slideshow de PowerPoint)
- translateY menor que 24px em entradas (não tem peso visual)
- Duration round como 500ms ou 1000ms (parece relógio)
