"use client";

import { useEffect, useRef, useState } from "react";
import { brl, cpfValido, maskCpf } from "@/lib/util";
import styles from "./CartaoForm.module.css";

/**
 * Formulário de cartão. O número NUNCA vai para o nosso servidor:
 *  - modo "mp": os campos número/validade/CVV são do Mercado Pago (Secure Fields), que devolve um token;
 *  - modo "sandbox" (só desenvolvimento): token de teste montado aqui, nada é cobrado.
 * Só o token chega em /api/pedidos/<código>/cartao.
 */
type Props = {
  codigo: string;
  totalCentavos: number;
  modo: "mp" | "sandbox";
  publicKey: string | null;
  parcelasMax: number;
  onAprovado: () => void;
  onTrocarParaPix: () => void;
};

type Parcela = { n: number; rotulo: string };
type Campo = { mount: (el: string | HTMLElement) => void; unmount: () => void; on: (ev: string, cb: (d: { bin?: string }) => void) => void };
type MPSdk = {
  fields: { create: (tipo: string, opts: Record<string, unknown>) => Campo; createCardToken: (d: Record<string, string>) => Promise<{ id: string }> };
  getPaymentMethods: (d: { bin: string }) => Promise<{ results: { id: string; issuer?: { id: string } }[] }>;
  getInstallments: (d: { amount: string; bin: string; paymentTypeId: string }) => Promise<{ payer_costs: { installments: number; recommended_message: string }[] }[]>;
};
declare global { interface Window { MercadoPago?: new (chave: string, opts: { locale: string }) => MPSdk } }

const SDK = "https://sdk.mercadopago.com/js/v2";
const carregarSdk = () => new Promise<void>((ok, falha) => {
  if (window.MercadoPago) return ok();
  const s = document.createElement("script");
  s.src = SDK; s.async = true;
  s.onload = () => ok();
  s.onerror = () => falha(new Error("Não foi possível carregar o pagamento por cartão."));
  document.head.appendChild(s);
});

export default function CartaoForm({ codigo, totalCentavos, modo, publicKey, parcelasMax, onAprovado, onTrocarParaPix }: Props) {
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [numero, setNumero] = useState("");   // só no modo sandbox
  const [validade, setValidade] = useState(""); // só no modo sandbox
  const [cvv, setCvv] = useState("");          // só no modo sandbox
  const [parcelas, setParcelas] = useState<Parcela[]>(
    Array.from({ length: parcelasMax }, (_, i) => ({ n: i + 1, rotulo: `${i + 1}x de ${brl(Math.round(totalCentavos / (i + 1)))} sem juros` })),
  );
  const [parcela, setParcela] = useState(1);
  const [pronto, setPronto] = useState(modo === "sandbox");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const mp = useRef<MPSdk | null>(null);
  const meio = useRef<{ id: string; issuer?: string }>({ id: "" });

  useEffect(() => {
    if (modo !== "mp" || !publicKey) return;
    let vivo = true;
    const montados: Campo[] = [];
    carregarSdk().then(() => {
      if (!vivo || !window.MercadoPago) return;
      const sdk = new window.MercadoPago(publicKey, { locale: "pt-BR" });
      mp.current = sdk;
      const estilo = { style: { color: "#16130f", fontSize: "16px", placeholderColor: "#8a8272" } };
      const num = sdk.fields.create("cardNumber", { placeholder: "Número do cartão", ...estilo });
      const exp = sdk.fields.create("expirationDate", { placeholder: "MM/AA", ...estilo });
      const sec = sdk.fields.create("securityCode", { placeholder: "CVV", ...estilo });
      num.mount("mp-numero"); exp.mount("mp-validade"); sec.mount("mp-cvv");
      montados.push(num, exp, sec);
      num.on("binChange", async ({ bin }) => {
        if (!bin || bin.length < 6) return;
        try {
          const { results } = await sdk.getPaymentMethods({ bin });
          if (results[0]) meio.current = { id: results[0].id, issuer: results[0].issuer?.id };
          const inst = await sdk.getInstallments({ amount: String(totalCentavos / 100), bin, paymentTypeId: "credit_card" });
          const custos = inst[0]?.payer_costs?.filter((c) => c.installments <= parcelasMax) ?? [];
          if (custos.length) { setParcelas(custos.map((c) => ({ n: c.installments, rotulo: c.recommended_message }))); setParcela(1); }
        } catch { /* mantém a lista padrão */ }
      });
      setPronto(true);
    }).catch((e) => setErro(e instanceof Error ? e.message : "Falha ao carregar o cartão."));
    return () => { vivo = false; montados.forEach((c) => { try { c.unmount(); } catch { /* já desmontado */ } }); };
  }, [modo, publicKey, totalCentavos, parcelasMax]);

  async function pagar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (nome.trim().length < 3) return setErro("Digite o nome como está no cartão.");
    if (!cpfValido(cpf)) return setErro("CPF do titular inválido.");
    setEnviando(true);
    try {
      let token: string, paymentMethodId: string, issuerId: string | undefined;
      if (modo === "sandbox") {
        const d = numero.replace(/\D/g, "");
        if (d.length < 13 || !validade || cvv.length < 3) { setEnviando(false); return setErro("Preencha os dados do cartão de teste."); }
        token = `sandbox-${d.slice(-4)}`; paymentMethodId = "visa";
      } else {
        const t = await mp.current!.fields.createCardToken({ cardholderName: nome.trim(), identificationType: "CPF", identificationNumber: cpf.replace(/\D/g, "") });
        token = t.id; paymentMethodId = meio.current.id; issuerId = meio.current.issuer;
        if (!paymentMethodId) { setEnviando(false); return setErro("Não reconhecemos a bandeira do cartão. Confira o número."); }
      }
      const r = await fetch(`/api/pedidos/${codigo}/cartao`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, paymentMethodId, issuerId, parcelas: parcela }) });
      const j = await r.json();
      if (!r.ok) return setErro(j.erro ?? "Não foi possível processar o cartão.");
      if (j.status === "aprovado") return onAprovado();
      if (j.status === "em_analise") return onAprovado(); // a página passa a mostrar "conferindo" e atualiza sozinha
      setErro(j.mensagem);
    } catch (err) {
      setErro(err instanceof Error && err.message ? "Confira os dados do cartão e tente de novo." : "Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={pagar} className={styles.form} noValidate>
      {modo === "sandbox" && <p className={styles.teste}>Modo de teste: nenhum valor é cobrado. Cartão terminado em 1111 aprova; qualquer outro é recusado.</p>}
      <label className={styles.campo}>
        <span>Nome no cartão</span>
        <input className={styles.input} value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="cc-name" />
      </label>
      <label className={styles.campo}>
        <span>CPF do titular</span>
        <input className={styles.input} value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" />
      </label>
      {modo === "mp" ? (
        <>
          <div className={styles.campo}><span>Número do cartão</span><div id="mp-numero" className={styles.sdk} /></div>
          <div className={styles.dois}>
            <div className={styles.campo}><span>Validade</span><div id="mp-validade" className={styles.sdk} /></div>
            <div className={styles.campo}><span>Código (CVV)</span><div id="mp-cvv" className={styles.sdk} /></div>
          </div>
        </>
      ) : (
        <>
          <label className={styles.campo}><span>Número do cartão</span><input className={styles.input} value={numero} onChange={(e) => setNumero(e.target.value.replace(/[^\d ]/g, "").slice(0, 23))} inputMode="numeric" autoComplete="off" placeholder="4111 1111 1111 1111" /></label>
          <div className={styles.dois}>
            <label className={styles.campo}><span>Validade</span><input className={styles.input} value={validade} onChange={(e) => setValidade(e.target.value.slice(0, 5))} placeholder="MM/AA" autoComplete="off" /></label>
            <label className={styles.campo}><span>Código (CVV)</span><input className={styles.input} value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" autoComplete="off" /></label>
          </div>
        </>
      )}
      <label className={styles.campo}>
        <span>Parcelas</span>
        <select className={styles.input} value={parcela} onChange={(e) => setParcela(Number(e.target.value))}>
          {parcelas.map((p) => <option key={p.n} value={p.n}>{p.rotulo}</option>)}
        </select>
      </label>
      {erro && <p className={styles.erro} role="alert">{erro}</p>}
      <button type="submit" className={styles.pagar} disabled={enviando || !pronto}>{enviando ? "Processando…" : !pronto ? "Carregando…" : `Pagar ${brl(totalCentavos)}`}</button>
      <button type="button" className={styles.trocar} onClick={onTrocarParaPix}>Prefiro pagar no Pix</button>
      <p className={styles.seguro}>🔒 Pagamento seguro. Os dados do cartão não passam pelo nosso servidor.</p>
    </form>
  );
}
