# Regras do Projeto — WT Joias

## Marca
- Grife de joias em ouro 18k legítimo (750), público masculino de alto padrão.
- O site é Vitrine de Desejo. Sem e-commerce, sem preço estático, sem checkout.
- Toda conversão acontece via WhatsApp (botão fixo + CTAs internos com tags #QueroCordao, #QueroPingente, #QueroAcessorios).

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

## Componentes
- Um componente = um .tsx + um .module.css. Sem exceções.
- Sem Tailwind inline. Todo CSS em .module.css.
- Todo componente com GSAP: useGSAP do @gsap/react, cleanup no return.

## Paleta (variáveis em globals.css)
Tema claro off-white. O Hero, a ScrollCamera, o AnuncioBanner e o lightbox continuam escuros (classe global `tema-escuro`, que redefine as variáveis nesses blocos).
- --bg: #f6f1e7 (off-white quente) · --surface: #fffdf8 · --surface2: #ece4d4
- --ink: #16130f (texto) · --ink-rgb para rgba(var(--ink-rgb), .5) · --muted e --border derivam dele
- --gold: #96742a (ouro fechado: texto e detalhes sobre o claro)
- --gold-fill: #c9a24c (ouro polido: botões, preenchimentos, anel pulsante) com --on-gold: #16130f por cima
- Em `.tema-escuro`: --bg #050505, --surface #121212, --ink #fff, --gold #c9a24c.
- Nunca usar cor fixa (#fff, #050505, rgba(255,255,255,x)) em seção clara: usar as variáveis.
- Grid de peças: 4 colunas (8 peças = 2 linhas certas), cards em subgrid (foto, nome e detalhe alinhados na linha). Containers das seções em max-width 1280px.

## O que nunca fazer
- bounce ou elastic em qualquer animação
- ease-in-out (parece slideshow de PowerPoint)
- translateY menor que 24px em entradas (não tem peso visual)
- Duration round como 500ms ou 1000ms (parece relógio)
