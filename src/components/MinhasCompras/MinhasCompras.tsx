"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { guardarCompra, lerCompras } from "@/lib/compras-cliente";
import type { CompraResumo, Status } from "@/lib/pedidos";
import { brl } from "@/lib/util";
import styles from "./MinhasCompras.module.css";

const SITUACAO: Record<Status, string> = {
  aguardando_pagamento: "Falta pagar", pagamento_informado: "Conferindo o pagamento", pago: "Pago", em_separacao: "Preparando",
  enviado: "Enviado", entregue: "Entregue", expirado: "Expirou", cancelado: "Cancelado", reembolsado: "Reembolsado",
};
const BOM: Status[] = ["pago", "em_separacao", "enviado", "entregue"];
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Fortaleza" });
const mascCpf = (v: string) => v.replace(/\D/g, "").slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");

/** Os pedidos deste aparelho, com situação atualizada, e a busca por número + CPF para os feitos em outro. */
export default function MinhasCompras({ whatsapp, pago }: { whatsapp: string; pago?: number }) {
  const raiz = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [pedidos, setPedidos] = useState<CompraResumo[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [numero, setNumero] = useState("");
  const [cpf, setCpf] = useState("");
  const [erro, setErro] = useState("");
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      const codigos = lerCompras();
      if (!codigos.length) { if (ativo) setPedidos([]); return; }
      try {
        const r = await fetch("/api/compras", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigos }) });
        if (!r.ok) throw new Error();
        const j = (await r.json()) as { pedidos: CompraResumo[] };
        if (ativo) { setPedidos(j.pedidos); setFalhou(false); }
      } catch { if (ativo) setFalhou(true); }
    }
    carregar();
    const id = window.setInterval(carregar, 30_000);
    const voltou = () => { if (document.visibilityState === "visible") carregar(); };
    document.addEventListener("visibilitychange", voltou);
    return () => { ativo = false; window.clearInterval(id); document.removeEventListener("visibilitychange", voltou); };
  }, []);

  useGSAP(() => {
    gsap.fromTo(raiz.current?.querySelectorAll("[data-entra]") ?? [], { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: "power3.out" });
  }, { scope: raiz, dependencies: [!!pedidos] });

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    setErro(""); setBuscando(true);
    try {
      const r = await fetch("/api/compras/buscar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ numero: Number(numero.replace(/\D/g, "")), cpf }) });
      const j = await r.json();
      if (!r.ok) { setErro(j.erro ?? "Não foi possível buscar."); return; }
      guardarCompra(j.codigo);
      router.push(`/pedido/${j.codigo}`);
    } catch { setErro("Sem conexão. Tente de novo."); } finally { setBuscando(false); }
  }

  const zap = (texto: string) => `https://wa.me/${whatsapp}?text=${encodeURIComponent(texto)}`;

  return (
    <div ref={raiz} className={styles.pagina}>
      <h1 className={styles.h1}>Minhas compras</h1>
      {!!pago && <p className={styles.ok} role="status">Pagamento do pedido #{pago} confirmado. Acompanhe a entrega por aqui.</p>}

      {!pedidos && <p className={styles.vazio}>{falhou ? "Sem conexão. Tentando de novo…" : "Carregando…"}</p>}
      {pedidos?.length === 0 && <p className={styles.vazio}>Nenhum pedido neste aparelho. Se você já comprou, busque abaixo pelo número do pedido.</p>}

      {!!pedidos?.length && (
        <ul className={styles.lista}>
          {pedidos.map((p) => (
            <li key={p.codigo} className={styles.cartao} data-entra>
              <div className={styles.topo}>
                <b className={styles.num}>Pedido #{p.numero}</b>
                <span className={`${styles.situacao} ${BOM.includes(p.status) ? styles.situacaoBoa : ""}`}>{SITUACAO[p.status]}</span>
              </div>
              <div className={styles.corpo}>
                <div className={styles.foto}>{p.foto && <Image src={p.foto} alt="" fill sizes="64px" style={{ objectFit: "cover" }} />}</div>
                <div className={styles.texto}>
                  <span>{p.itens}</span>
                  <small>{dia(p.criadoEm)} · {brl(p.totalCentavos)}</small>
                </div>
              </div>
              <div className={styles.botoes}>
                <Link href={`/pedido/${p.codigo}`} className={styles.botao}>{p.status === "aguardando_pagamento" ? "Pagar agora" : "Acompanhar"}</Link>
                <a href={zap(`Olá! Sobre o meu pedido #${p.numero} da WT Joias.`)} target="_blank" rel="noopener noreferrer" className={styles.botaoSec}>Falar no WhatsApp</a>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pedidos && (
        <form className={styles.busca} onSubmit={buscar} data-entra>
          <h2 className={styles.h2}>Achar um pedido</h2>
          <p className={styles.nota}>Comprou em outro aparelho? Informe o número do pedido e o CPF usado na compra.</p>
          <div className={styles.campos}>
            <label className={styles.campo}><span>Número do pedido</span><input value={numero} onChange={(e) => setNumero(e.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={9} required /></label>
            <label className={styles.campo}><span>CPF</span><input value={cpf} onChange={(e) => setCpf(mascCpf(e.target.value))} inputMode="numeric" required /></label>
          </div>
          {erro && <p className={styles.erro} role="alert">{erro}</p>}
          <button type="submit" className={styles.botao} disabled={buscando}>{buscando ? "Buscando…" : "Buscar pedido"}</button>
        </form>
      )}

      <p className={styles.nota}>Dúvidas? <a href={zap("Olá! Preciso de ajuda com uma compra na WT Joias.")} target="_blank" rel="noopener noreferrer" className={styles.ligacao}>Fale com a gente no WhatsApp</a>.</p>
    </div>
  );
}
