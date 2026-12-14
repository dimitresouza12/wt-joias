"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useCarrinho } from "@/context/CarrinhoContext";
import type { OpcaoFrete } from "@/lib/frete";
import { brl, cepValido, cpfValido, emailValido, maskCep, maskCpf, maskTel, soDigitos, whatsappValido } from "@/lib/util";
import styles from "./Checkout.module.css";

type Props = { retiradaAtiva: boolean; retiradaEndereco: string; cartaoAtivo: boolean; parcelasMax: number };
type Linha = { variacaoId: string; disponivel: boolean; motivo?: string; precoCentavos: number; estoque: number };

const vazioEnd = { cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" };

/** Dados do comprador, entrega com frete e forma de pagamento. O pedido nasce aqui; o pagamento acontece em /pedido/<código>. */
export default function Checkout({ retiradaAtiva, retiradaEndereco, cartaoAtivo }: Props) {
  const router = useRouter();
  const { sacola, sacolaPronta, sacolaTotalCentavos, limparSacola, atualizarSacola } = useCarrinho();
  const raiz = useRef<HTMLDivElement>(null);

  const [verificadas, setVerificadas] = useState<Record<string, Linha>>({});
  const [dados, setDados] = useState({ nome: "", cpf: "", email: "", whatsapp: "" });
  const [tipo, setTipo] = useState<"envio" | "retirada">("envio");
  const [end, setEnd] = useState(vazioEnd);
  const [opcoes, setOpcoes] = useState<OpcaoFrete[] | null>(null);
  const [avisoFrete, setAvisoFrete] = useState("");
  const [freteId, setFreteId] = useState("");
  const [metodo, setMetodo] = useState<"pix" | "cartao">("pix");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState("");
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [calculando, setCalculando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useGSAP(() => {
    gsap.fromTo(raiz.current?.querySelectorAll("[data-entra]") ?? [], { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.12, ease: "power3.out" });
  }, { scope: raiz, dependencies: [sacolaPronta] });

  // Confere preço e estoque de cada peça ao abrir.
  useEffect(() => {
    if (!sacolaPronta || !sacola.length) return;
    let ativo = true;
    fetch("/api/carrinho", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ linhas: sacola.map((l) => ({ variacaoId: l.variacaoId, quantidade: l.quantidade })) }) })
      .then((r) => r.json())
      .then((j: { linhas?: Linha[] }) => {
        if (!ativo || !j.linhas) return;
        setVerificadas(Object.fromEntries(j.linhas.map((l) => [l.variacaoId, l])));
        atualizarSacola(j.linhas.filter((l) => l.disponivel).map((l) => ({ variacaoId: l.variacaoId, precoCentavos: l.precoCentavos, max: l.estoque })));
      })
      .catch(() => { /* sem rede: o servidor confere de qualquer forma ao criar o pedido */ });
    return () => { ativo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sacolaPronta]);

  const indisponiveis = sacola.filter((l) => verificadas[l.variacaoId] && !verificadas[l.variacaoId].disponivel);
  const opcao = opcoes?.find((o) => o.id === freteId);
  const frete = tipo === "retirada" ? 0 : opcao?.precoCentavos ?? 0;
  const total = sacolaTotalCentavos + frete;

  const set = (k: keyof typeof dados, v: string) => { setDados((d) => ({ ...d, [k]: v })); setErros((e) => ({ ...e, [k]: "" })); };
  const setE = (k: keyof typeof end, v: string) => { setEnd((d) => ({ ...d, [k]: v })); setErros((e) => ({ ...e, [k]: "" })); if (k !== "numero" && k !== "complemento") { setOpcoes(null); setFreteId(""); } };

  async function buscarCep(valor: string) {
    const masc = maskCep(valor);
    setEnd((d) => ({ ...d, cep: masc }));
    setOpcoes(null); setFreteId(""); setAvisoFrete("");
    if (soDigitos(masc).length !== 8) return;
    setBuscandoCep(true);
    try {
      const r = await fetch(`/api/cep/${soDigitos(masc)}`);
      const j = await r.json();
      if (!r.ok) { setErros((e) => ({ ...e, cep: j.erro ?? "CEP não encontrado." })); return; }
      setEnd((d) => ({ ...d, logradouro: j.logradouro || d.logradouro, bairro: j.bairro || d.bairro, cidade: j.cidade, uf: j.uf }));
      setErros((e) => ({ ...e, cep: "" }));
    } finally { setBuscandoCep(false); }
  }

  function validarDados() {
    const e: Record<string, string> = {};
    if (dados.nome.trim().split(/\s+/).length < 2 || dados.nome.trim().length < 5) e.nome = "Informe nome e sobrenome.";
    if (!cpfValido(dados.cpf)) e.cpf = "CPF inválido.";
    if (!emailValido(dados.email.trim())) e.email = "E-mail inválido.";
    if (!whatsappValido(dados.whatsapp)) e.whatsapp = "Informe o DDD e o número.";
    return e;
  }

  async function calcularFrete() {
    const e = validarDados();
    if (!cepValido(end.cep)) e.cep = "CEP inválido.";
    if (!end.logradouro.trim()) e.logradouro = "Informe a rua.";
    if (!end.numero.trim()) e.numero = "Informe o número (ou S/N).";
    if (!end.bairro.trim()) e.bairro = "Informe o bairro.";
    if (!end.cidade.trim() || end.uf.length !== 2) e.cep = e.cep || "Confira o CEP: não achamos a cidade.";
    setErros(e);
    if (Object.keys(e).length) { setErroGeral("Confira os campos destacados."); return; }
    setErroGeral(""); setCalculando(true); setAvisoFrete("");
    try {
      const r = await fetch("/api/frete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ linhas: sacola.map((l) => ({ variacaoId: l.variacaoId, quantidade: l.quantidade })), cep: soDigitos(end.cep) }) });
      const j = await r.json();
      if (!r.ok) { setErroGeral(j.erro ?? "Não foi possível calcular o frete."); return; }
      setOpcoes(j.opcoes);
      setAvisoFrete(j.aviso ?? "");
      setFreteId(j.opcoes[0]?.id ?? "");
    } finally { setCalculando(false); }
  }

  async function finalizar() {
    const e = validarDados();
    setErros(e);
    if (Object.keys(e).length) { setErroGeral("Confira os seus dados."); return; }
    if (tipo === "envio" && !opcao) { setErroGeral("Calcule e escolha o frete."); return; }
    setErroGeral(""); setEnviando(true);
    try {
      const r = await fetch("/api/pedidos", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          linhas: sacola.map((l) => ({ variacaoId: l.variacaoId, quantidade: l.quantidade })),
          comprador: { nome: dados.nome, cpf: dados.cpf, email: dados.email, whatsapp: dados.whatsapp },
          entrega: tipo === "retirada" ? { freteId: "retirada" } : { freteId, endereco: { ...end, cep: soDigitos(end.cep) } },
          metodo,
        }),
      });
      const j = await r.json();
      if (!r.ok) { setErroGeral(j.erro ?? "Não foi possível criar o pedido."); return; }
      limparSacola();
      router.push(`/pedido/${j.codigo}`);
    } catch {
      setErroGeral("Sem conexão. Tente de novo.");
    } finally { setEnviando(false); }
  }

  const campo = (k: keyof typeof dados, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement>, mask?: (v: string) => string) => (
    <label className={styles.campo}>
      <span>{rotulo}</span>
      <input className={`${styles.input} ${erros[k] ? styles.inputErro : ""}`} value={dados[k]} onChange={(e) => set(k, mask ? mask(e.target.value) : e.target.value)} aria-invalid={!!erros[k]} {...props} />
      {erros[k] && <small className={styles.erro}>{erros[k]}</small>}
    </label>
  );
  const campoEnd = (k: keyof typeof end, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={styles.campo}>
      <span>{rotulo}</span>
      <input className={`${styles.input} ${erros[k] ? styles.inputErro : ""}`} value={end[k]} onChange={(e) => setE(k, e.target.value)} aria-invalid={!!erros[k]} {...props} />
      {erros[k] && <small className={styles.erro}>{erros[k]}</small>}
    </label>
  );

  const resumo = useMemo(() => sacola, [sacola]);

  if (!sacolaPronta) return <div className={styles.carregando}>Carregando…</div>;
  if (sacola.length === 0) {
    return (
      <div className={styles.vazia}>
        <h1 className={styles.h1}>Sua sacola está vazia</h1>
        <p>Escolha uma peça no catálogo para começar.</p>
        <Link href="/#catalogo" className={styles.botao}>Ver o catálogo</Link>
      </div>
    );
  }

  return (
    <div ref={raiz} className={styles.pagina}>
      <h1 className={styles.h1} data-entra>Finalizar compra</h1>

      <div className={styles.grade}>
        <div className={styles.coluna}>
          {indisponiveis.length > 0 && (
            <div className={styles.alerta} role="alert" data-entra>
              {indisponiveis.map((l) => <p key={l.variacaoId}><b>{l.nome}</b>: {verificadas[l.variacaoId].motivo} <button type="button" className={styles.link} onClick={() => limparSacola()}>Esvaziar sacola</button></p>)}
            </div>
          )}

          <section className={styles.bloco} data-entra>
            <h2 className={styles.h2}><span>1</span> Seus dados</h2>
            <div className={styles.dois}>
              {campo("nome", "Nome completo", { autoComplete: "name", maxLength: 120 })}
              {campo("cpf", "CPF", { inputMode: "numeric", autoComplete: "off", placeholder: "000.000.000-00" }, maskCpf)}
              {campo("email", "E-mail", { type: "email", autoComplete: "email", maxLength: 160 })}
              {campo("whatsapp", "WhatsApp", { inputMode: "tel", autoComplete: "tel", placeholder: "(88) 90000-0000" }, maskTel)}
            </div>
            <p className={styles.nota}>O CPF é exigido para emitir o envio e confirmar o pagamento. Não mostramos nem compartilhamos.</p>
          </section>

          <section className={styles.bloco} data-entra>
            <h2 className={styles.h2}><span>2</span> Entrega</h2>
            {retiradaAtiva && (
              <div className={styles.abas} role="radiogroup" aria-label="Como receber">
                <button type="button" role="radio" aria-checked={tipo === "envio"} className={`${styles.aba} ${tipo === "envio" ? styles.abaOn : ""}`} onClick={() => setTipo("envio")}>Receber em casa</button>
                <button type="button" role="radio" aria-checked={tipo === "retirada"} className={`${styles.aba} ${tipo === "retirada" ? styles.abaOn : ""}`} onClick={() => setTipo("retirada")}>Retirar na loja · grátis</button>
              </div>
            )}
            {tipo === "retirada" ? (
              <p className={styles.nota}>{retiradaEndereco || "Combinamos o horário e o local pelo WhatsApp depois do pagamento."}</p>
            ) : (
              <>
                <div className={styles.dois}>
                  <label className={styles.campo}>
                    <span>CEP {buscandoCep && <em>buscando…</em>}</span>
                    <input className={`${styles.input} ${erros.cep ? styles.inputErro : ""}`} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" value={end.cep} onChange={(e) => buscarCep(e.target.value)} aria-invalid={!!erros.cep} />
                    {erros.cep && <small className={styles.erro}>{erros.cep}</small>}
                  </label>
                  {campoEnd("numero", "Número", { autoComplete: "off", maxLength: 12 })}
                </div>
                <div className={styles.dois}>
                  {campoEnd("logradouro", "Rua", { autoComplete: "address-line1", maxLength: 120 })}
                  {campoEnd("complemento", "Complemento (opcional)", { maxLength: 60 })}
                </div>
                <div className={styles.tres}>
                  {campoEnd("bairro", "Bairro", { maxLength: 80 })}
                  {campoEnd("cidade", "Cidade", { maxLength: 80 })}
                  {campoEnd("uf", "UF", { maxLength: 2, style: { textTransform: "uppercase" } })}
                </div>
                <button type="button" className={styles.botaoSec} onClick={calcularFrete} disabled={calculando}>{calculando ? "Calculando…" : opcoes ? "Recalcular frete" : "Calcular frete"}</button>

                {avisoFrete && <p className={styles.alerta}>{avisoFrete}</p>}
                {opcoes && opcoes.length > 0 && (
                  <fieldset className={styles.opcoes}>
                    <legend className={styles.legenda}>Escolha o frete</legend>
                    {opcoes.map((o) => (
                      <label key={o.id} className={`${styles.opcao} ${freteId === o.id ? styles.opcaoOn : ""}`}>
                        <input type="radio" name="frete" value={o.id} checked={freteId === o.id} onChange={() => setFreteId(o.id)} />
                        <span className={styles.opcaoTexto}>
                          <b>{o.nome}</b>
                          <small>{o.prazoDias ? `até ${o.prazoDias} dias úteis` : o.detalhe}{o.prazoDias && o.detalhe ? ` · ${o.detalhe}` : ""}</small>
                        </span>
                        <b className={styles.opcaoPreco}>{o.precoCentavos ? brl(o.precoCentavos) : "Grátis"}</b>
                      </label>
                    ))}
                  </fieldset>
                )}
              </>
            )}
          </section>

          <section className={styles.bloco} data-entra>
            <h2 className={styles.h2}><span>3</span> Pagamento</h2>
            <div className={styles.metodos} role="radiogroup" aria-label="Forma de pagamento">
              <label className={`${styles.metodo} ${metodo === "pix" ? styles.metodoOn : ""}`}>
                <input type="radio" name="metodo" checked={metodo === "pix"} onChange={() => setMetodo("pix")} />
                <span><b>Pix</b><small>QR Code e copia e cola, na próxima tela</small></span>
              </label>
              {cartaoAtivo && (
                <label className={`${styles.metodo} ${metodo === "cartao" ? styles.metodoOn : ""}`}>
                  <input type="radio" name="metodo" checked={metodo === "cartao"} onChange={() => setMetodo("cartao")} />
                  <span><b>Cartão de crédito</b><small>Em até 12x, sem sair do site</small></span>
                </label>
              )}
            </div>
          </section>

          {erroGeral && <p className={styles.alerta} role="alert">{erroGeral}</p>}
          <button type="button" className={styles.finalizar} onClick={finalizar} disabled={enviando || indisponiveis.length > 0 || (tipo === "envio" && !opcao)}>
            {enviando ? "Criando pedido…" : `Finalizar pedido · ${brl(total)}`}
          </button>
          <p className={styles.nota}>Ao finalizar, você concorda com os <Link href="/termos" className={styles.link}>termos de compra</Link> e a <Link href="/trocas-e-devolucoes" className={styles.link}>política de trocas</Link>.</p>
        </div>

        <aside className={styles.resumo} data-entra>
          <h2 className={styles.h2}>Resumo</h2>
          <ul className={styles.itens}>
            {resumo.map((l) => (
              <li key={l.variacaoId} className={styles.item}>
                <div className={styles.foto}><Image src={l.foto} alt="" fill sizes="64px" style={{ objectFit: "cover" }} /><span className={styles.qtd}>{l.quantidade}</span></div>
                <div className={styles.itemDados}><b>{l.nome}</b><small>{l.rotulo}</small></div>
                <span>{brl(l.precoCentavos * l.quantidade)}</span>
              </li>
            ))}
          </ul>
          <dl className={styles.totais}>
            <div><dt>Subtotal</dt><dd>{brl(sacolaTotalCentavos)}</dd></div>
            <div><dt>Frete</dt><dd>{tipo === "retirada" ? "Grátis" : opcao ? (opcao.precoCentavos ? brl(opcao.precoCentavos) : "Grátis") : "—"}</dd></div>
            <div className={styles.totalLinha}><dt>Total</dt><dd>{brl(total)}</dd></div>
          </dl>
          <Link href="/#catalogo" className={styles.link}>← Adicionar mais peças</Link>
        </aside>
      </div>
    </div>
  );
}
