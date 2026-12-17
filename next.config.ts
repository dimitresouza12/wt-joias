import type { NextConfig } from "next";

/**
 * Cabeçalhos de proteção, na loja e no painel. A política de conteúdo é curta de propósito: não lista de onde vêm
 * scripts e quadros, para não quebrar o cartão do Mercado Pago; só impede que outro site coloque o nosso num quadro.
 */
const protecao = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Painel: voltar a uma tela vista há pouco abre na hora (os dados se renovam sozinhos ao salvar qualquer coisa).
  experimental: { staleTimes: { dynamic: 15, static: 180 } },
  poweredByHeader: false,
  headers: async () => [{ source: "/:caminho*", headers: protecao }],
};

export default nextConfig;
