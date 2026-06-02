# WT Joias — Banhado a Ouro 18K

Vitrine digital de joias em ouro 18K legítimo (750) para público masculino de alto padrão. Site cinematográfico com animações GSAP e scroll suave via Lenis.

🔗 **[Visite o site](https://wtjoias.com.br/)** — https://wtjoias.com.br/

## 🎯 Marca & Conceito

- **Posicionamento**: Grife de joias premium, banhadas a ouro 18K de alta qualidade
- **Público**: Homens de alto padrão que valorizam presença e qualidade
- **Modelo**: Vitrine de Desejo — sem e-commerce, sem preço estático, sem checkout
- **Conversão**: 100% via WhatsApp (botão flutuante + CTAs internos com hashtags)

## 🛍️ Catálogo

- **Correntes 2mm** — Mais vendidas, finas, perfeitas com pingentes
- **Correntes 4mm+** — Robustas, elos espelhados, fecho de segurança
- **Pingentes Finos** — Para correntes até 2mm (crucifixos, medalhas, cravejados)
- **Pingentes Grandes** — Para correntes até 6mm, look imponente
- **Pulseiras Finas** — 1mm, delicadas, uso diário
- **Pulseiras 4mm+** — Robustas, acabamento espelhado
- **Braceletes** — Rígidos, presença máxima no pulso
- **Promoção Dia dos Namorados** — 20% OFF conjuntos femininos e kits masculinos

## 🎨 Stack Técnico

- **Framework**: Next.js 15 (App Router)
- **Animações**: GSAP + @gsap/react (useGSAP)
- **Scroll**: Lenis (smooth scroll) + ScrollTrigger
- **Styling**: CSS Modules (sem Tailwind inline)
- **Imagens**: Next.js Image component com otimização automática
- **Fonte padrão**: Inter (Semi Bold para títulos)
- **Cores**:
  - `--bg`: #050505 (preto absoluto)
  - `--surface`: #121212
  - `--gold`: #c9a24c (ouro polido)

## 📦 Estrutura de Componentes

```
src/
├── app/
│   ├── layout.tsx (Provider Lenis aqui)
│   └── page.tsx (Home com todas as seções)
├── components/
│   ├── Hero/
│   ├── PromoNamorados/ (com lightbox para fotos)
│   ├── Conceito/
│   ├── ScrollCamera/
│   ├── Galeria/ (com lightbox)
│   ├── VideoGaleria/
│   ├── WhatsAppCTA/
│   ├── WhatsAppButton/
│   ├── AnuncioBanner/
│   ├── Footer/ (© 2026 WT Joias + link Otimiza Aí)
│   └── [Component]/
│       ├── [Component].tsx
│       └── [Component].module.css
```

**Regra**: Um componente = um `.tsx` + um `.module.css`. Sem exceções.

## 🎬 Animações — Padrão do Projeto

- **Ease**: `power3.out` (padrão)
- **Duration mínima**: 0.6s (sites cinematográficos são lentos com intenção)
- **Proibido**: bounce, elastic, ease-in-out, translateY < 24px, durations round (500ms, 1000ms)

### Lenis + ScrollTrigger

1. Inicializar Lenis uma única vez em `layout.tsx` como Provider
2. Alimentar ScrollTrigger: `lenis.on('scroll', ScrollTrigger.update)`
3. **NUNCA** usar `window.addEventListener('scroll')` quando Lenis ativo

## ✨ Recursos Recentes

### Lightbox em PromoNamorados
- Botão "Ver em tela cheia" em cada foto de produto
- Modal com GSAP (scale + fade, 0.42s power3.out)
- Fechar via ESC, click overlay ou botão X
- Suporte touch devices (botão sempre visível)

### Footer
- Copyright © 2026 WT Joias. Todos os direitos reservados.
- Link "Desenvolvido por Otimiza Aí" → https://otimizai.net.br/
- Centrado, typography discreta

## 🚀 Como Rodar

```bash
# Instalar dependências
npm install

# Dev server (com Turbopack)
npm run dev
# Abre em http://localhost:3000

# Build produção
npm run build

# Executar build
npm start
```

## 📱 Responsividade

- Mobile-first approach
- Breakpoints: 700px, 1024px
- Viewport metadados otimizados para devices reais

## 📞 Conversão via WhatsApp

**Número**: +55 88 99406-8397

**CTAs com tags**:
- `#QueroCordao` — Cordões e correntes
- `#QueroPingente` — Pingentes
- `#QueroAcessorios` — Pulseiras, anéis, braceletes

Mensagens pré-preenchidas reduzem atrito. Atendimento rápido e discreto.

## 🎯 Next Steps

- [ ] Integração com analytics (Google Analytics ou Fathom)
- [ ] Sistema de avaliações/testimonials
- [ ] Live inventory sync
- [ ] Blog/Editorial (histórias das peças)
- [ ] Mobile app (iOS/Android)

## 📄 Licença

© 2026 WT Joias. Todos os direitos reservados.

Desenvolvido por [Otimiza Aí](https://otimizai.net.br/)
