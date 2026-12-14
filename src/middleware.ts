import { NextResponse, type NextRequest } from "next/server";

/**
 * Separa o painel da loja por endereço:
 *  - painel.wtjoias.com.br  -> só o painel (/admin, /api/admin e os arquivos que ele usa); a raiz abre o painel.
 *  - wtjoias.com.br         -> só a loja; /admin e /api/admin respondem 404.
 * É o mesmo site e o mesmo banco; muda só o que cada endereço entrega. O login do painel fica preso ao endereço do
 * painel (cookie sem "domain"). Sem PAINEL_HOST (desenvolvimento simples), nada é separado.
 */
export function middleware(req: NextRequest) {
  const painel = (process.env.PAINEL_HOST ?? "").trim().toLowerCase();
  if (!painel) return NextResponse.next();

  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").split(",")[0].split(":")[0].trim().toLowerCase();
  const caminho = req.nextUrl.pathname;
  const ehRotaDoPainel = caminho === "/admin" || caminho.startsWith("/admin/") || caminho.startsWith("/api/admin/");
  const naoEncontrado = () => new NextResponse("Não encontrado", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });

  if (host === painel) {
    if (caminho === "/") {
      const url = req.nextUrl.clone();
      url.pathname = "/admin";
      return NextResponse.rewrite(url);
    }
    const arquivoEstatico = /\.[a-z0-9]{2,5}$/i.test(caminho); // logo, ícone, fontes
    if (ehRotaDoPainel || arquivoEstatico || caminho.startsWith("/api/fotos/")) return NextResponse.next();
    return naoEncontrado();
  }

  if (ehRotaDoPainel) return naoEncontrado();
  return NextResponse.next();
}

export const config = {
  // Não passa pelo middleware: arquivos internos do Next (JS/CSS/imagens otimizadas).
  matcher: ["/((?!_next/static|_next/image|_next/webpack-hmr).*)"],
};
