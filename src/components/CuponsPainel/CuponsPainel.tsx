"use client";

import { useEffect, useRef, useState } from "react";
import { Pagina } from "@/components/AdminUI/AdminUI";
import ui from "@/components/AdminUI/AdminUI.module.css";
import CupomForm, { type CupomDados, type PecaOpcao } from "@/components/CupomForm/CupomForm";
import Icone from "@/components/Icone/Icone";
import ListaCupons from "@/components/ListaCupons/ListaCupons";
import styles from "./CuponsPainel.module.css";

export type CupomLinha = { dados: CupomDados; desconto: string; detalhes: string; situacao: string };

/** A tela de cupons: a lista e, por cima dela, o cartão onde se cria ou altera um cupom. */
export default function CuponsPainel({ cupons, pecas }: { cupons: CupomLinha[]; pecas: PecaOpcao[] }) {
  const janela = useRef<HTMLDialogElement>(null);
  // null = fechado; "novo" ou os dados do cupom que está sendo alterado.
  const [aberto, setAberto] = useState<CupomDados | "novo" | null>(null);
  const [aviso, setAviso] = useState("");
  const cupom = aberto && aberto !== "novo" ? aberto : undefined;

  useEffect(() => { if (aberto && !janela.current?.open) janela.current?.showModal(); }, [aberto]);

  const abrir = (qual: CupomDados | "novo") => { setAviso(""); setAberto(qual); };
  const fechar = () => janela.current?.close();
  const feito = (mensagem: string) => { setAviso(mensagem); fechar(); };

  return (
    <Pagina titulo="Cupons" sub="Códigos de desconto que o cliente digita no carrinho." ok={aviso}
      acoes={<button type="button" className={ui.botao} onClick={() => abrir("novo")}>+ Novo cupom</button>}>
      <ListaCupons cupons={cupons} onAbrir={abrir} />

      {/* Não fecha ao tocar fora: perderia o que já foi digitado. */}
      <dialog ref={janela} className={styles.janela} aria-labelledby="titulo-cupom" onClose={() => setAberto(null)}>
        {aberto && (
          <div className={styles.conteudo}>
            <header className={styles.cab}>
              <h2 id="titulo-cupom" className={styles.titulo}>{cupom ? `Cupom ${cupom.codigo}` : "Novo cupom"}</h2>
              <button type="button" className={styles.fechar} onClick={fechar} aria-label="Fechar"><Icone nome="fechar" tamanho={20} /></button>
            </header>
            <CupomForm key={cupom?.id ?? "novo"} cupom={cupom} pecas={pecas} onFeito={feito} onCancelar={fechar} />
          </div>
        )}
      </dialog>
    </Pagina>
  );
}
