import Hero              from "@/components/Hero/Hero";
import Conceito          from "@/components/Conceito/Conceito";
import Oferta            from "@/components/Oferta/Oferta";
import CatalogoCTA       from "@/components/CatalogoCTA/CatalogoCTA";
import ScrollCamera      from "@/components/ScrollCamera/ScrollCamera";
import Galeria           from "@/components/Galeria/Galeria";
import WhatsAppCTA       from "@/components/WhatsAppCTA/WhatsAppCTA";
import WhatsAppButton    from "@/components/WhatsAppButton/WhatsAppButton";
import CarrinhoBar       from "@/components/CarrinhoBar/CarrinhoBar";
import Sacola            from "@/components/Sacola/Sacola";
import MarcaNumeros      from "@/components/MarcaNumeros/MarcaNumeros";
import AnuncioBanner     from "@/components/AnuncioBanner/AnuncioBanner";
import VideoGaleria      from "@/components/VideoGaleria/VideoGaleria";
import Footer            from "@/components/Footer/Footer";
import { getVitrine, vitrineDeReserva, type CategoriaVitrine } from "@/lib/catalogo";
import { CONFIG_PADRAO, getConfig, publica, semJurosDe } from "@/lib/config";
import {
  MSG_ACESSORIOS, MSG_CATALOGO, MSG_CONSULTOR, MSG_CORDAO, MSG_OFERTA, MSG_PINGENTE,
} from "@/data/catalogo-inicial";

// A vitrine vem do banco a cada visita. Com cache, a página montada no build (sem banco) apareceria depois de cada
// implantação, mostrando peças à venda como "sob consulta".
export const dynamic = "force-dynamic";

const dec = (m: string) => decodeURIComponent(m);

export default async function Page() {
  const cfg = await getConfig().catch(() => CONFIG_PADRAO);
  let categorias: CategoriaVitrine[] = [];
  try {
    categorias = await getVitrine(cfg.whatsapp);
  } catch (e) {
    console.error("[vitrine] banco indisponível, usando o catálogo de reserva:", e instanceof Error ? e.message : e);
    categorias = vitrineDeReserva(); // só quando o banco falha: catálogo esvaziado pelo lojista fica vazio
  }

  const WA_PHONE = cfg.whatsapp;
  const WA_BASE = `https://wa.me/${WA_PHONE}?text=`;

  return (
    <main>
      {/* Faixa ticker */}
      <AnuncioBanner ctaHref={WA_BASE + MSG_CATALOGO} />

      {/* 01 — Hero */}
      <Hero
        videoSrc="/hero.mp4"
        lines={["O BRILHO DO OURO 18K.", "SUA MARCA REGISTRADA."]}
        goldLineIndex={1}
        subHeadline="Cordões, pulseiras e anéis com acabamento premium, banhados a ouro 18k. Peças com estilo e qualidade para quem valoriza presença. Escolha seu modelo."
        navLinks={[
          {
            label: "Catálogo",
            href:  "#catalogo",
            sub: [
              { label: "Correntes",  href: "#catalogo-correntes-2mm"   },
              { label: "Pingentes",  href: "#catalogo-pingentes-p"     },
              { label: "Pulseiras",  href: "#catalogo-pulseiras-finas" },
              { label: "Braceletes", href: "#catalogo-braceletes"      },
              { label: "Dedeiras",     href: "#catalogo-dedeiras"        },
              { label: "Escapulários", href: "#catalogo-escapularios"    },
            ],
          },
          { label: "Coleção",   href: "#colecao"   },
          { label: "Conceito",  href: "#conceito"  },
        ]}
        whatsappHref={WA_BASE + MSG_CONSULTOR}
      />

      {/* 02 — Catálogo completo com fotos — logo após o Hero para reduzir rolagem até as peças */}
      <Galeria categorias={categorias} semJuros={semJurosDe(cfg)} />

      {/* 02.1 — CTA "ver catálogo completo" — só depois do cliente navegar pelo catálogo do site */}
      <CatalogoCTA ctaHref={WA_BASE + MSG_CATALOGO} />

      {/* 03 — Números da marca */}
      <MarcaNumeros />

      {/* 04 — Oferta: Corrente + Pingente = Pulseira 20% OFF */}
      {cfg.oferta_ativa && <Oferta ctaHref={WA_BASE + MSG_OFERTA} />}

      {/* 05 — Conceito & Diferenciais */}
      <Conceito
        eyebrow="O Conceito"
        title="ESTILO QUE SE PROVA EM CADA DETALHE."
        body="Na WT Joias, cada peça é cuidadosamente selecionada e acabada com banho de ouro 18k de alta qualidade, garantindo brilho duradouro e aparência premium. Modelos exclusivos com design sofisticado para quem exige o melhor."
        diferenciais={[
          {
            number: "01",
            title: "Banhado a Ouro 18k",
            text: "Todas as peças passam por processo de banho de ouro 18k, garantindo brilho intenso, acabamento espelhado e durabilidade no uso diário.",
          },
          {
            number: "02",
            title: "Acabamento Premium",
            text: "Peças com polimento espelhado, soldas imperceptíveis e fechos de alta segurança — atenção ao detalhe em cada centímetro.",
          },
          {
            number: "03",
            title: "Envio Seguro com Seguro",
            text: "Logística com seguro total para todo o Brasil. Sua joia chega em embalagem discreta e rastreada, porta a porta.",
          },
        ]}
      />

      {/* 06 — Vitrine cinematográfica */}
      <ScrollCamera
        sectionId="colecao"
        sectionTitle="COLEÇÃO"
        card1={{
          src: "/correntes-2mm/corrente-2mm-veneziana.jpeg",
          alt: "Correntes e cordões banhados a ouro 18k",
          badge: "Cordões & Correntes",
          name: "PRESENÇA INCONFUNDÍVEL",
          description: "Correntes 2mm e 4mm+ com acabamento espelhado. Feitas para se destacar no dia a dia.",
          ctaLabel: "Ver Modelos Disponíveis",
          ctaHref: WA_BASE + MSG_CORDAO,
        }}
        card2={{
          src: "/pingentes-m/pingente-m-01.jpeg",
          alt: "Pingentes banhados a ouro 18k",
          badge: "Pingentes",
          name: "SUA HISTÓRIA EM OURO",
          description: "Crucifixos, medalhas e peças cravejadas. Suas conquistas em acabamento premium.",
          ctaLabel: "Ver Modelos Disponíveis",
          ctaHref: WA_BASE + MSG_PINGENTE,
        }}
        card3={{
          src: "/pulseiras-4mm/pulseira-4mm-01.jpeg",
          alt: "Pulseiras banhadas a ouro 18k",
          badge: "Pulseiras & Braceletes",
          name: "TOQUE FINAL DE PODER",
          description: "Pulseiras finas, 4mm+ e braceletes. A sofisticação que fecha o conjunto com autoridade.",
          ctaLabel: "Ver Modelos Disponíveis",
          ctaHref: WA_BASE + MSG_ACESSORIOS,
        }}
      />

      {/* 07 — Vídeos das peças */}
      <VideoGaleria />

      {/* 08 — CTA Final */}
      <WhatsAppCTA
        phone={WA_PHONE}
        message={dec(MSG_CONSULTOR)}
        eyebrow="Pronto para encomendar?"
        headline="FALE COM UM CONSULTOR"
        sub="Nossa equipe envia o catálogo do dia, fotos reais das peças disponíveis e todas as informações sobre os modelos banhados a ouro 18k. Atendimento rápido e discreto pelo WhatsApp."
      />

      {/* Botão flutuante */}
      <WhatsAppButton
        phone={WA_PHONE}
        message={dec(MSG_CONSULTOR)}
      />

      {/* Barra de seleção múltipla (carrinho de cotação) */}
      <CarrinhoBar phone={WA_PHONE} />

      {/* Sacola de compra (peças com preço) */}
      <Sacola semJuros={semJurosDe(cfg)} freteGratisAcima={cfg.frete_gratis_acima_centavos} />

      {/* Rodapé */}
      <Footer vendedor={publica(cfg)} />
    </main>
  );
}
