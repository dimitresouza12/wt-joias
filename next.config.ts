import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Painel: voltar a uma tela vista há pouco abre na hora (os dados se renovam sozinhos ao salvar qualquer coisa).
  experimental: { staleTimes: { dynamic: 15, static: 180 } },
};

export default nextConfig;
