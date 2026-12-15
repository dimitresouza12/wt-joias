"use client";

import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useCarrinho, type CarrinhoItem } from "@/context/CarrinhoContext";
import IconeWhats from "@/components/IconeWhats/IconeWhats";
import styles from "./CarrinhoBar.module.css";

type Props = { phone: string };

function montarMensagem(items: CarrinhoItem[]): string {
  const grupos = items.reduce<Record<string, CarrinhoItem[]>>((acc, item) => {
    const chave = item.group ?? "Peças";
    (acc[chave] ??= []).push(item);
    return acc;
  }, {});

  const blocos = Object.entries(grupos).map(([grupo, lista]) => {
    const linhas = lista.map((i) => `• ${i.name}${i.detail ? ` — ${i.detail}` : ""}`);
    return `*${grupo.toUpperCase()}*\n${linhas.join("\n")}`;
  });

  return (
    `Olá! Tenho interesse nas seguintes peças banhadas a ouro 18k:\n\n` +
    blocos.join("\n\n") +
    `\n\nPodem me passar disponibilidade e valores? #QueroCarrinho`
  );
}

export default function CarrinhoBar({ phone }: Props) {
  const { items, remove, clear } = useCarrinho();
  const barRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useGSAP(
    () => {
      const bar = barRef.current;
      if (!bar) return;

      if (items.length > 0) {
        if (!mounted) {
          gsap.set(bar, { y: 28, opacity: 0 });
          setMounted(true);
        }
        gsap.to(bar, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out" });
      } else if (mounted) {
        gsap.to(bar, {
          y: 28, opacity: 0, duration: 0.5, ease: "power3.in",
          onComplete: () => setMounted(false),
        });
      }
    },
    { dependencies: [items.length], scope: barRef }
  );

  if (!mounted && items.length === 0) return null;

  const href = `https://wa.me/${phone}?text=${encodeURIComponent(montarMensagem(items))}`;

  return (
    <div ref={barRef} className={styles.bar}>
      <div className={styles.info}>
        <span className={styles.count}>{items.length}</span>
        <div className={styles.chips}>
          {items.slice(0, 3).map((item) => (
            <span key={item.id} className={styles.chip}>
              {item.name}
              <button
                className={styles.chipRemove}
                onClick={() => remove(item.id)}
                aria-label={`Remover ${item.name} da seleção`}
              >
                ✕
              </button>
            </span>
          ))}
          {items.length > 3 && (
            <span className={styles.chipMore}>+{items.length - 3}</span>
          )}
        </div>
      </div>

      <div className={styles.actions}>
        <button className={styles.clear} onClick={clear}>
          Limpar
        </button>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.cta}
          aria-label="Enviar a seleção pelo WhatsApp"
        >
          <IconeWhats tamanho={17} /> Enviar
        </a>
      </div>
    </div>
  );
}
