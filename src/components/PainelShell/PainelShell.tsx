"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";
import { sairAction } from "@/app/admin/acoes";
import Icone, { type NomeIcone } from "@/components/Icone/Icone";
import TemaToggle from "@/components/TemaToggle/TemaToggle";
import styles from "./PainelShell.module.css";

type Item = { href: string; rotulo: string; icone: NomeIcone; badge?: number };
type Grupo = { titulo: string; itens: Item[] };

type Props = { email: string; nome: string; principal: boolean; aConferir: number; aEnviar: number; lojaUrl: string; tema: "claro" | "escuro"; children: React.ReactNode };

/**
 * Moldura do painel.
 * Computador: menu lateral fixo. Celular: barra de abas embaixo (o polegar alcança tudo), botão "+ Novo" no centro para
 * cadastrar produto com a câmera, e o menu completo numa gaveta ("Mais").
 */
export default function PainelShell({ email, nome, principal, aConferir, aEnviar, lojaUrl, tema, children }: Props) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  // Ao tocar num item, ele já aparece selecionado: a tela nova chega do servidor logo depois (nunca parece parado).
  const [destino, setDestino] = useState<string | null>(null);
  const lateral = useRef<HTMLElement>(null);
  const botaoMais = useRef<HTMLButtonElement>(null);

  // Fecha a gaveta ao trocar de página e com a tecla Esc (devolvendo o foco ao botão que a abriu).
  useEffect(() => { const t = setTimeout(() => { setAberto(false); setDestino(null); }, 0); return () => clearTimeout(t); }, [pathname]);
  useEffect(() => {
    if (!aberto) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setAberto(false); botaoMais.current?.focus(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [aberto]);

  // No celular o menu desliza por GSAP (no computador ele é fixo e o CSS ignora este movimento).
  useEffect(() => {
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.to(lateral.current, { x: aberto ? 0 : -(lateral.current?.offsetWidth ?? 280), duration: reduzido ? 0 : 0.6, ease: "power3.out" });
  }, [aberto]);

  const grupos: Grupo[] = [
    { titulo: "Visão geral", itens: [{ href: "/admin", rotulo: "Início", icone: "inicio" }] },
    {
      titulo: "Vendas",
      itens: [
        { href: "/admin/pedidos", rotulo: "Pedidos", icone: "pedidos", badge: aConferir + aEnviar },
        { href: "/admin/vendas", rotulo: "Relatório de vendas", icone: "vendas" },
        { href: "/admin/cupons", rotulo: "Cupons", icone: "cupom" },
      ],
    },
    {
      titulo: "Catálogo",
      itens: [
        { href: "/admin/produtos/rapido", rotulo: "Novo produto (rápido)", icone: "mais" },
        { href: "/admin/produtos", rotulo: "Produtos", icone: "produtos" },
        { href: "/admin/precos", rotulo: "Preços e estoque", icone: "estoque" },
        { href: "/admin/categorias", rotulo: "Categorias", icone: "categorias" },
      ],
    },
    {
      titulo: "Loja",
      itens: [
        { href: "/admin/config", rotulo: "Configurações", icone: "config" },
        ...(principal ? [{ href: "/admin/acessos", rotulo: "Acessos", icone: "pessoas" as const }] : []),
      ],
    },
  ];

  const caminho = destino ?? pathname;
  const ativo = (href: string) =>
    href === "/admin" ? caminho === "/admin"
      : href === "/admin/produtos" ? caminho === "/admin/produtos" || /^\/admin\/produtos\/(?!rapido)/.test(caminho)
      : caminho.startsWith(href);
  const ir = (href: string) => () => setDestino(href);
  const todos = grupos.flatMap((g) => g.itens);
  const atual = todos.find((i) => ativo(i.href))?.rotulo ?? (pathname.startsWith("/admin/conta") ? "Minha conta" : "Painel");
  const grupoAtual = grupos.find((g) => g.itens.some((i) => ativo(i.href)))?.titulo;
  const migalha = grupoAtual && grupoAtual !== "Visão geral" ? grupoAtual : null;
  const inicial = (email[0] ?? "?").toUpperCase();
  const pendentes = aConferir + aEnviar;

  const aba = (href: string, rotulo: string, icone: NomeIcone, badge?: number) => (
    <Link href={href} onClick={ir(href)} className={`${styles.aba} ${ativo(href) ? styles.abaAtiva : ""}`} aria-current={ativo(href) ? "page" : undefined}>
      <span className={styles.abaIcone}>
        <Icone nome={icone} tamanho={24} />
        {!!badge && <em className={styles.abaBadge} aria-label={`${badge} pendentes`}>{badge}</em>}
      </span>
      <span>{rotulo}</span>
    </Link>
  );

  return (
    <div className={styles.shell}>
      <a href="#conteudo" className={styles.pular}>Ir para o conteúdo</a>

      <aside ref={lateral} className={`${styles.lateral} ${aberto ? styles.lateralAberta : ""}`} aria-label="Menu do painel" id="menu-painel">
        <Link href="/admin" className={styles.marca}>
          <Image src="/logo.png" alt="" width={44} height={44} className={styles.logo} priority />
          <span className={styles.marcaTexto}><b>WT Joias</b><small>Painel da loja</small></span>
        </Link>

        <nav className={styles.nav} aria-label="Seções do painel">
          {grupos.map((g) => (
            <div key={g.titulo} className={styles.grupo}>
              <p className={styles.grupoTitulo}>{g.titulo}</p>
              {g.itens.map((i) => (
                <Link key={i.href} href={i.href} onClick={ir(i.href)} className={`${styles.item} ${ativo(i.href) ? styles.itemAtivo : ""}`} aria-current={ativo(i.href) ? "page" : undefined}>
                  <Icone nome={i.icone} />
                  <span>{i.rotulo}</span>
                  {!!i.badge && <em className={styles.badge} aria-label={`${i.badge} pendentes`}>{i.badge}</em>}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className={styles.rodape}>
          <a href={lojaUrl} target="_blank" rel="noopener noreferrer" className={styles.rodapeLink}><Icone nome="loja" /> Ver a loja</a>
          <Link href="/admin/conta" className={styles.usuario} title="Minha conta e senha">
            <span className={styles.avatar} aria-hidden="true">{inicial}</span>
            <span className={styles.usuarioTexto}><b>{nome || "Lojista"}</b><small>{email}</small></span>
          </Link>
          <form action={sairAction}><button type="submit" className={styles.rodapeLink}><Icone nome="sair" /> Sair</button></form>
        </div>
      </aside>
      {aberto && <button type="button" className={styles.fundo} onClick={() => setAberto(false)} aria-label="Fechar menu" />}

      <div className={styles.conteudo}>
        <header className={styles.topo}>
          <Link href="/admin" className={styles.topoLogo} aria-label="Início do painel"><Image src="/logo.png" alt="" width={32} height={32} /></Link>
          <span className={styles.topoTitulo}>
            {migalha && <><span className={styles.migalha}>{migalha}</span><span className={styles.barra} aria-hidden="true">/</span></>}
            <b>{atual}</b>
          </span>
          {aConferir > 0 && (
            <Link href="/admin/pedidos?s=pagamento_informado" className={styles.alertaTopo}>
              <Icone nome="alerta" tamanho={16} /> {aConferir}<span className={styles.alertaTexto}> Pix para conferir</span>
            </Link>
          )}
          <a href={lojaUrl} target="_blank" rel="noopener noreferrer" className={styles.lojaTopo} aria-label="Ver a loja"><Icone nome="loja" tamanho={20} /><span>Ver a loja</span></a>
          <TemaToggle inicial={tema} />
        </header>
        <main id="conteudo" className={styles.principal} tabIndex={-1}>{children}</main>
      </div>

      <nav className={styles.abas} aria-label="Atalhos">
        {aba("/admin", "Início", "inicio")}
        {aba("/admin/pedidos", "Pedidos", "pedidos", pendentes)}
        <Link href="/admin/produtos/rapido" onClick={ir("/admin/produtos/rapido")} className={styles.fab} aria-label="Cadastrar produto rápido com foto">
          <Icone nome="mais" tamanho={28} />
          <span>Novo</span>
        </Link>
        {aba("/admin/precos", "Estoque", "estoque")}
        <button ref={botaoMais} type="button" className={`${styles.aba} ${aberto ? styles.abaAtiva : ""}`} onClick={() => setAberto(true)} aria-expanded={aberto} aria-controls="menu-painel">
          <span className={styles.abaIcone}><Icone nome="menu" tamanho={24} /></span>
          <span>Mais</span>
        </button>
      </nav>
    </div>
  );
}
