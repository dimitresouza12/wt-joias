"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import CartaoVisual from "@/components/CartaoVisual/CartaoVisual";
import { bandeiraDoMp, bandeiraDoNumero, nomeDoBanco } from "@/lib/cartao";
import { brl, cpfValido, maskCpf, parcelaSemJuros } from "@/lib/util";
import styles from "./CartaoCampos.module.css";

/**
 * Campos do cartão, com o cartão 3D em cima. O número NUNCA vai para o nosso servidor:
 *  - modo "mp": número, validade e CVV são campos do próprio Mercado Pago (Secure Fields), que o site não consegue ler.
 *    O cartão 3D recebe deles só o começo do número (para a bandeira), o foco e se o campo está completo;
 *  - modo "sandbox" (só desenvolvimento): token de teste montado aqui, nada é cobrado.
 * Quem usa chama tokenizar() pela ref e manda só o token para /api/pedidos/<código>/cartao.
 */
export type CartaoToken = { token: string; paymentMethodId: string; issuerId?: string; parcelas: number };
export type CartaoHandle = { tokenizar: () => Promise<CartaoToken | { erro: string }> };

type Props = {
  ref: Ref<CartaoHandle>;
  totalCentavos: number;
  modo: "mp" | "sandbox";
  publicKey: string | null;
  parcelasMax: number;
  semJuros?: number;
  cpfPadrao?: string;
  onPronto?: (pronto: boolean) => void;
};

type Evento = { bin?: string; errorMessages?: unknown[] };
type Campo = { mount: (el: string | HTMLElement) => void; unmount: () => void; on: (ev: string, cb: (d: Evento) => void) => void };
type MPSdk = {
  fields: { create: (tipo: string, opts: Record<string, unknown>) => Campo; createCardToken: (d: Record<string, string>) => Promise<{ id: string }> };
  getPaymentMethods: (d: { bin: string }) => Promise<{ results: { id: string; issuer?: { id: string; name?: string } }[] }>;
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

export default function CartaoCampos({ ref, totalCentavos, modo, publicKey, parcelasMax, semJuros = 1, cpfPadrao = "", onPronto }: Props) {
  const [nome, setNome] = useState("");
  const [cpfDigitado, setCpf] = useState<string | null>(null);
  const cpf = cpfDigitado ?? cpfPadrao;
  const [numero, setNumero] = useState("");     // só no modo sandbox
  const [validade, setValidade] = useState(""); // só no modo sandbox
  const [cvv, setCvv] = useState("");           // só no modo sandbox
  const [parcela, setParcela] = useState(1);
  const [erroSdk, setErroSdk] = useState("");
  const [foco, setFoco] = useState(false);      // foco no CVV vira o cartão
  const [bin, setBin] = useState("");
  const [bandeiraMp, setBandeiraMp] = useState("");
  const [banco, setBanco] = useState("");
  const [completo, setCompleto] = useState({ numero: false, validade: false, cvv: false });
  const [doMp, setDoMp] = useState<{ chave: string; lista: { n: number; rotulo: string }[] }>({ chave: "", lista: [] });
  const mp = useRef<MPSdk | null>(null);
  const meio = useRef<{ id: string; issuer?: string }>({ id: "" });
  const binAtual = useRef("");

  // Antes de saber o cartão, só afirmamos "sem juros" no que a loja configurou.
  const padrao = Array.from({ length: parcelasMax }, (_, i) => {
    const n = i + 1;
    const semJ = n === 1 || (parcelaSemJuros(totalCentavos, semJuros)?.n ?? 1) >= n;
    return { n, rotulo: semJ ? `${n}x de ${brl(Math.round(totalCentavos / n))}${n > 1 ? " sem juros" : ""}` : `${n}x (o valor aparece ao digitar o cartão)` };
  });
  const parcelas = doMp.chave === `${bin}:${totalCentavos}` && doMp.lista.length ? doMp.lista : padrao;

  // Os campos do Mercado Pago são montados uma vez só: mudar o total não pode apagar o que já foi digitado.
  useEffect(() => {
    if (modo !== "mp" || !publicKey) { onPronto?.(true); return; }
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
      const marcar = (campo: "numero" | "validade" | "cvv") => (d: Evento) => setCompleto((c) => ({ ...c, [campo]: !d.errorMessages?.length }));
      num.on("validityChange", marcar("numero"));
      exp.on("validityChange", marcar("validade"));
      sec.on("validityChange", marcar("cvv"));
      sec.on("focus", () => setFoco(true));
      sec.on("blur", () => setFoco(false));
      num.on("binChange", async (d) => {
        const b = d.bin ?? "";
        setBin(b);
        binAtual.current = b;
        setBandeiraMp(""); setBanco(""); meio.current = { id: "" }; // número mudou: a bandeira anterior não vale mais
        if (b.length < 6) return;
        try {
          const { results } = await sdk.getPaymentMethods({ bin: b });
          if (binAtual.current === b && results[0]) { meio.current = { id: results[0].id, issuer: results[0].issuer?.id }; setBandeiraMp(results[0].id); setBanco(nomeDoBanco(results[0].issuer?.name)); }
        } catch { /* a bandeira é conferida de novo ao pagar */ }
      });
      onPronto?.(true);
    }).catch((e) => setErroSdk(e instanceof Error ? e.message : "Falha ao carregar o cartão."));
    return () => { vivo = false; onPronto?.(false); montados.forEach((c) => { try { c.unmount(); } catch { /* já desmontado */ } }); };
  }, [modo, publicKey, onPronto]);

  // Parcelas reais do cartão digitado (refeitas quando o total muda, por causa do frete).
  useEffect(() => {
    if (modo !== "mp" || bin.length < 6 || !mp.current) return;
    let vivo = true;
    mp.current.getInstallments({ amount: String(totalCentavos / 100), bin, paymentTypeId: "credit_card" }).then((inst) => {
      const custos = inst[0]?.payer_costs?.filter((c) => c.installments <= parcelasMax) ?? [];
      if (vivo && custos.length) { setDoMp({ chave: `${bin}:${totalCentavos}`, lista: custos.map((c) => ({ n: c.installments, rotulo: c.recommended_message })) }); setParcela(1); }
    }).catch(() => { /* mantém a lista padrão */ });
    return () => { vivo = false; };
  }, [modo, bin, totalCentavos, parcelasMax]);

  useImperativeHandle(ref, () => ({
    async tokenizar() {
      if (nome.trim().length < 3) return { erro: "Digite o nome como está no cartão." };
      if (!cpfValido(cpf)) return { erro: "CPF do titular inválido." };
      try {
        if (modo === "sandbox") {
          const d = numero.replace(/\D/g, "");
          if (d.length < 13 || !validade || cvv.length < 3) return { erro: "Preencha os dados do cartão de teste." };
          return { token: `sandbox-${d.slice(-4)}`, paymentMethodId: "visa", parcelas: parcela };
        }
        if (!mp.current) return { erro: erroSdk || "O cartão ainda está carregando." };
        const t = await mp.current.fields.createCardToken({ cardholderName: nome.trim(), identificationType: "CPF", identificationNumber: cpf.replace(/\D/g, "") });
        if (!meio.current.id) return { erro: "Não reconhecemos a bandeira do cartão. Confira o número." };
        return { token: t.id, paymentMethodId: meio.current.id, issuerId: meio.current.issuer, parcelas: parcela };
      } catch {
        return { erro: "Confira os dados do cartão e tente de novo." };
      }
    },
  }), [nome, cpf, modo, numero, validade, cvv, parcela, erroSdk]);

  const sandbox = modo === "sandbox";
  const digitos = sandbox ? numero.replace(/\D/g, "") : bin;

  return (
    <div className={styles.campos}>
      {sandbox && <p className={styles.teste}>Modo de teste: nenhum valor é cobrado. Cartão terminado em 1111 aprova; qualquer outro é recusado.</p>}

      <CartaoVisual
        digitos={digitos}
        numeroCompleto={sandbox ? digitos.length >= 13 : completo.numero}
        nome={nome}
        validade={sandbox ? validade : ""}
        validadeOk={sandbox ? validade.length === 5 : completo.validade}
        cvv={sandbox ? cvv.length : completo.cvv ? 3 : 0}
        bandeira={bandeiraDoMp(bandeiraMp) || bandeiraDoNumero(digitos)}
        banco={banco}
        virado={foco}
      />

      {sandbox ? (
        <>
          <label className={styles.campo}><span>Número do cartão</span><input className={styles.input} value={numero} onChange={(e) => setNumero(e.target.value.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "))} inputMode="numeric" autoComplete="off" placeholder="4111 1111 1111 1111" /></label>
          <div className={styles.dois}>
            <label className={styles.campo}><span>Validade</span><input className={styles.input} value={validade} onChange={(e) => setValidade(e.target.value.replace(/\D/g, "").slice(0, 4).replace(/^(\d{2})(\d)/, "$1/$2"))} inputMode="numeric" placeholder="MM/AA" autoComplete="off" /></label>
            <label className={styles.campo}><span>Código (CVV)</span><input className={styles.input} value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))} onFocus={() => setFoco(true)} onBlur={() => setFoco(false)} inputMode="numeric" autoComplete="off" /></label>
          </div>
        </>
      ) : (
        <>
          <div className={styles.campo}><span>Número do cartão</span><div id="mp-numero" className={styles.sdk} /></div>
          <div className={styles.dois}>
            <div className={styles.campo}><span>Validade</span><div id="mp-validade" className={styles.sdk} /></div>
            <div className={styles.campo}><span>Código (CVV)</span><div id="mp-cvv" className={styles.sdk} /></div>
          </div>
        </>
      )}

      <label className={styles.campo}>
        <span>Nome no cartão</span>
        <input className={styles.input} value={nome} onChange={(e) => setNome(e.target.value.slice(0, 40))} autoComplete="cc-name" />
      </label>
      <label className={styles.campo}>
        <span>CPF do titular</span>
        <input className={styles.input} value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" />
      </label>
      <label className={styles.campo}>
        <span>Parcelas</span>
        <select className={styles.input} value={parcela} onChange={(e) => setParcela(Number(e.target.value))}>
          {parcelas.map((p) => <option key={p.n} value={p.n}>{p.rotulo}</option>)}
        </select>
      </label>
      {erroSdk && <p className={styles.erro} role="alert">{erroSdk}</p>}
    </div>
  );
}
