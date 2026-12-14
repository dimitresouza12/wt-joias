// Catálogo de partida: os mesmos textos e fotos que o site tinha fixos no código.
// Usado para (1) popular o banco na primeira vez (scripts/seed-catalogo.ts) e (2) como vitrine de reserva se o banco cair.
export type PecaInicial = { src: string; images?: string[]; alt: string; name: string; detail?: string; ctaHref: string };
export type CategoriaInicial = {
  id: string; eyebrow: string; title: string; description: string; group?: string; pecas: PecaInicial[]; initialCount?: number;
};

export const WA_PHONE = "5588994068397";
export const WA_BASE  = `https://wa.me/${WA_PHONE}?text=`;

const enc = (s: string) => encodeURIComponent(s);

export const MSG_CATALOGO    = enc("Olá! Acessei o site de vocês e gostaria de receber o catálogo de joias disponíveis banhadas a ouro 18k.");
export const MSG_CORDAO      = enc("Olá! Tenho interesse nos cordões e correntes banhados a ouro 18k. Podem me mostrar os modelos disponíveis? #QueroCordao");
export const MSG_PINGENTE    = enc("Olá! Tenho interesse em pingentes e peças personalizadas banhadas a ouro 18k. Podem me mostrar os modelos disponíveis? #QueroPingente");
export const MSG_ACESSORIOS  = enc("Olá! Tenho interesse em pulseiras, anéis e dediras banhados a ouro 18k. Podem me mostrar os modelos disponíveis? #QueroAcessorios");
export const MSG_CONSULTOR   = enc("Olá! Acessei o site da WT Joias e gostaria de falar com um consultor para ver as peças banhadas a ouro 18k disponíveis.");
export const MSG_OFERTA      = enc("Olá! Vi a oferta do site da WT Joias: na compra de uma corrente + pingente, a pulseira combinando sai com 20% de desconto. Podem me ajudar a montar meu conjunto? #QueroOferta");

const cotar = (nome: string, tag: string) =>
  WA_BASE + enc(`Olá! Vi no site da WT Joias a peça '${nome}' banhada a ouro 18k e gostaria de saber se está disponível e o valor. ${tag}`);

// ── helpers para gerar itens de catálogo ─────────────────────────────

type CorrenteModelo = { slug: string; nome: string; detalhe?: string };

const CORRENTES_2MM_MODELOS: CorrenteModelo[] = [
  { slug: "veneziana",     nome: "Veneziana 1mm" },
  { slug: "trevo-preto",   nome: "Trevo Preto 1,5mm" },
  { slug: "tijolinho",     nome: "Tijolinho 1,5mm" },
  { slug: "baiana",        nome: "Baiana 2mm" },
  { slug: "cadeado",       nome: "Cadeado 3mm" },
  { slug: "elo-alongado",  nome: "Elo Alongado 2mm" },
  { slug: "grummet",       nome: "Grummet 2mm" },
  { slug: "grummet-3x1",   nome: "Grummet 3x1 2mm" },
  { slug: "piastrine",     nome: "Piastrine 2mm" },
  { slug: "cadeado-duplo", nome: "Cadeado Duplo 2,5mm" },
  { slug: "grummet-dupla", nome: "Grummet Dupla 3mm" },
];

const corrente2mmPecas = CORRENTES_2MM_MODELOS.map((modelo) => ({
  src: `/correntes-2mm/corrente-2mm-${modelo.slug}.jpeg`,
  alt: `${modelo.nome} banhada a ouro 18k`,
  name: modelo.nome,
  detail: modelo.detalhe ?? "Banhada a ouro 18k",
  ctaHref: cotar(modelo.nome, "#QueroCorrente"),
}));

const CORRENTES_4MM_MODELOS: CorrenteModelo[] = [
  { slug: "cartier-4mm",         nome: "Cartier 4mm" },
  { slug: "cartier-5mm",         nome: "Cartier 5mm" },
  { slug: "tijolinho-cubo",      nome: "Tijolinho Cubo 4mm" },
  { slug: "tijolinho-5mm",       nome: "Tijolinho 5mm" },
  { slug: "tijolinho-38mm",      nome: "Tijolinho 3,8mm" },
  { slug: "tijolinho-alongado",  nome: "Tijolinho Alongado 4mm" },
  { slug: "elos-trancados-8mm",  nome: "Elos Trançados 8mm" },
  { slug: "elos-trancados-5mm",  nome: "Elos Trançados 5mm" },
  { slug: "flat",                nome: "Flat 4mm" },
  { slug: "elo-longo",           nome: "Elo Longo 4mm" },
  { slug: "cadeado-8mm",         nome: "Cadeado 8mm" },
  { slug: "cadeado",             nome: "Cadeado 4mm" },
  { slug: "cadeado-duplo",       nome: "Cadeado Duplo 4mm" },
  { slug: "meia-cana",           nome: "Meia Cana 4mm" },
  { slug: "grummet-dupla",       nome: "Grummet Dupla 4mm" },
  { slug: "grummet",             nome: "Grummet 4mm" },
  { slug: "peruana",             nome: "Peruana 4mm" },
  { slug: "piastrine",           nome: "Piastrine 4mm" },
];

const corrente4mmPecas = CORRENTES_4MM_MODELOS.map((modelo) => ({
  src: `/correntes-4mm/corrente-4mm-${modelo.slug}.jpeg`,
  alt: `${modelo.nome} banhada a ouro 18k`,
  name: modelo.nome,
  detail: modelo.detalhe ?? "Banhada a ouro 18k",
  ctaHref: cotar(modelo.nome, "#QueroCorrente"),
}));

const pingenteP = (n: number) => {
  const num = String(n).padStart(2, "0");
  return {
    src: `/pingentes-p/pingente-p-${num}.jpeg`,
    alt: `Pingente banhado a ouro 18k — correntes até 2mm — modelo ${num}`,
    name: `Pingente · Modelo ${num}`,
    detail: "Correntes até 2mm",
    ctaHref: cotar(`Pingente P${num} (correntes até 2mm)`, "#QueroPingente"),
  };
};

const pingenteM = (n: number) => {
  const num = String(n).padStart(2, "0");
  return {
    src: `/pingentes-m/pingente-m-${num}.jpeg`,
    alt: `Pingente grande banhado a ouro 18k — correntes até 6mm — modelo ${num}`,
    name: `Pingente · Modelo ${num}`,
    detail: "Correntes até 6mm",
    ctaHref: cotar(`Pingente M${num} (correntes até 6mm)`, "#QueroPingente"),
  };
};

const pulseira4mm = (n: number) => {
  const num = String(n).padStart(2, "0");
  return {
    src: `/pulseiras-4mm/pulseira-4mm-${num}.jpeg`,
    alt: `Pulseira 4mm+ banhada a ouro 18k — modelo ${num}`,
    name: `Pulseira 4mm+ · Modelo ${num}`,
    detail: "Banhada a ouro 18k",
    ctaHref: cotar(`Pulseira 4mm+ Modelo ${num}`, "#QueroAcessorios"),
  };
};

const pulseiraFina = (n: number) => {
  const num = String(n).padStart(2, "0");
  return {
    src: `/pulseiras-finas/pulseira-fina-${num}.jpeg`,
    alt: `Pulseira fina banhada a ouro 18k — modelo ${num}`,
    name: `Pulseira Fina · Modelo ${num}`,
    detail: "1mm · Banhada a ouro 18k",
    ctaHref: cotar(`Pulseira Fina Modelo ${num}`, "#QueroAcessorios"),
  };
};

const escapulario = (n: number) => {
  const num = String(n).padStart(2, "0");
  return {
    src: `/escapularios/escapulario-${num}.jpeg`,
    alt: `Escapulário banhado a ouro 18k — modelo ${num}`,
    name: `Escapulário · Modelo ${num}`,
    detail: "Banhado a ouro 18k",
    ctaHref: cotar(`Escapulário Modelo ${num}`, "#QueroEscapulario"),
  };
};

const dedeira = (n: number) => {
  const num = String(n).padStart(2, "0");
  return {
    src: `/dedeiras/dedeira-${num}.jpeg`,
    alt: `Dedeira banhada a ouro 18k — modelo ${num}`,
    name: `Dedeira · Modelo ${num}`,
    detail: "Banhada a ouro 18k",
    ctaHref: cotar(`Dedeira Modelo ${num}`, "#QueroAcessorios"),
  };
};

// ── catálogo completo ─────────────────────────────────────────────────

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

export const categoriasIniciais: CategoriaInicial[] = [
  {
    id: "catalogo-correntes-2mm",
    eyebrow: "Mais Vendidas · 1mm – 3mm",
    title: "CORRENTES 1MM – 3MM",
    description: "As mais vendidas da casa. Correntes finas banhadas a ouro 18k, perfeitas para usar com pingentes ou soltas. Elo fino, caimento leve e presença garantida.",
    group: "Correntes",
    pecas: corrente2mmPecas,
  },
  {
    id: "catalogo-correntes-4mm",
    eyebrow: "Correntes · 4mm ou mais",
    title: "CORRENTES 4MM+",
    description: "Correntes com presença. Elos mais robustos, acabamento espelhado e fecho gaveta de segurança. Para quem quer ser visto.",
    group: "Correntes",
    pecas: corrente4mmPecas,
  },
  {
    id: "catalogo-pingentes-p",
    eyebrow: "Pingentes P · Correntes até 2mm",
    title: "PINGENTES P",
    description: "Coleção de pingentes delicados banhados a ouro 18k. Servem em correntes de até 2mm. Crucifixos, medalhas e peças cravejadas.",
    group: "Pingentes",
    pecas: range(22).map(pingenteP),
  },
  {
    id: "catalogo-pingentes-m",
    eyebrow: "Pingentes · Correntes até 6mm",
    title: "PINGENTES GRANDES",
    description: "Pingentes com presença. Servem em correntes de até 6mm. Para quem busca um look mais imponente e marcante.",
    group: "Pingentes",
    pecas: range(12).map(pingenteM),
  },
  {
    id: "catalogo-pulseiras-finas",
    eyebrow: "Pulseiras · 1mm ou mais",
    title: "PULSEIRAS FINAS",
    description: "Pulseiras delicadas banhadas a ouro 18k. Elo fino, caimento suave. As mais buscadas para uso diário.",
    group: "Pulseiras",
    pecas: range(7).map(pulseiraFina),
  },
  {
    id: "catalogo-pulseiras-4mm",
    eyebrow: "Pulseiras · 4mm ou mais",
    title: "PULSEIRAS 4MM+",
    description: "Pulseiras com presença. Elo robusto, acabamento espelhado, fecho gaveta de segurança. Do modelo mais discreto ao mais imponente.",
    group: "Pulseiras",
    pecas: range(17).map(pulseira4mm),
  },
  {
    id: "catalogo-braceletes",
    eyebrow: "Braceletes",
    title: "BRACELETES",
    description: "Braceletes rígidos banhados a ouro 18k. Acabamento premium e presença de sobra no pulso.",
    group: "Braceletes",
    pecas: [
      {
        src: "/braceletes/bracelete-escamado-22mm.jpeg",
        alt: "Bracelete Escamado 22mm banhado a ouro 18k",
        name: "Bracelete Escamado 22mm",
        detail: "Elo escamado · Acabamento espelhado",
        ctaHref: cotar("Bracelete Escamado 22mm", "#QueroAcessorios"),
      },
      {
        src: "/braceletes/bracelete-escamado-22mm-b.jpeg",
        alt: "Bracelete Escamado 22mm variação banhado a ouro 18k",
        name: "Bracelete Escamado 22mm",
        detail: "Variação · Acabamento espelhado",
        ctaHref: cotar("Bracelete Escamado 22mm (var. B)", "#QueroAcessorios"),
      },
    ],
  },
  {
    id: "catalogo-dedeiras",
    eyebrow: "Dedeiras",
    title: "DEDEIRAS",
    description: "Anéis dedeira banhados a ouro 18k. Design marcante com cravejados e detalhes religiosos, para quem assina presença em cada gesto.",
    group: "Dedeiras",
    pecas: range(4).map(dedeira),
  },
  {
    id: "catalogo-escapularios",
    eyebrow: "Escapulários",
    title: "ESCAPULÁRIOS",
    description: "Escapulários banhados a ouro 18k. Fé e estilo unidos em peças de acabamento premium. Para quem carrega sua devoção com presença.",
    group: "Escapulários",
    pecas: range(8).map(escapulario),
  },
];

