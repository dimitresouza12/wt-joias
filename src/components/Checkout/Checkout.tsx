"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import CartaoCampos, { type CartaoHandle, type CartaoToken } from "@/components/CartaoCampos/CartaoCampos";
import Icone from "@/components/Icone/Icone";
import { useCarrinho } from "@/context/CarrinhoContext";
import type { OpcaoFrete } from "@/lib/frete";
import { brl, cepValido, cpfValido, emailValido, maskCep, maskCpf, maskTel, parcelaSemJuros, soDigitos, whatsappValido } from "@/lib/util";
import { guardarCompra } from "@/lib/compras-cliente";
import styles from "./Checkout.module.css";

type Cartao = { modo: "mp" | "sandbox"; publicKey: string | null; parcelasMax: number; semJuros: number };
type Props = { retiradaAtiva: boolean; retiradaEndereco: string; pix: boolean; cartao: Cartao | null };
type Linha = { variacaoId: string; disponivel: boolean; motivo?: string; precoCentavos: number; precoCheioCentavos?: number; estoque: number };
type Frete = { chave: string; opcoes: OpcaoFrete[]; aviso: string };

const vazioEnd = { cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" };

/**
 * Checkout numa página só: contato, entrega (o frete aparece sozinho pelo CEP) e pagamento. No cartão, o token é gerado
 * antes de criar o pedido; se o banco recusar, a pessoa tenta de novo na página do pedido.
 */
export default function Checkout({ retiradaAtiva, retiradaEndereco, pix, cartao }: Props) {
  const router = useRouter();
  const { sacola, sacolaPronta, sacolaQtd, sacolaTotalCentavos, limparSacola, atualizarSacola } = useCarrinho();
  const raiz = useRef<HTMLDivElement>(null);
  const detalhes = useRef<HTMLDivElement>(null);
  const campoCartao = useRef<CartaoHandle>(null);

  const [verificadas, setVerificadas] = useState<Record<string, Linha>>({});
  const [dados, setDados] = useState({ nome: "", cpf: "", email: "", whatsapp: "" });
  const [tipo, setTipo] = useState<"envio" | "retirada">("envio");
  const [end, setEnd] = useState(vazioEnd);
  const [freteRes, setFreteRes] = useState<Frete>({ chave: "", opcoes: [], aviso: "" });
  const [tentativa, setTentativa] = useState(0);
  const [freteId, setFreteId] = useState("");
  const [metodo, setMetodo] = useState<"pix" | "cartao">(cartao ? "cartao" : "pix");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState("");
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [cartaoPronto, setCartaoPronto] = useState(false);
  const [aberto, setAberto] = useState(false); // resumo no celular
  const [cupomTexto, setCupomTexto] = useState("");
  const [cupomPedido, setCupomPedido] = useState(""); // código que o cliente mandou aplicar
  const [cupomRes, setCupomRes] = useState<{ chave: string; descontoCentavos: number; codigo: string; erro: string }>({ chave: "", descontoCentavos: 0, codigo: "", erro: "" });

  useGSAP(() => {
    gsap.fromTo(raiz.current?.querySelectorAll("[data-entra]") ?? [], { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: "power3.out" });
  }, { scope: raiz, dependencies: [sacolaPronta] });

  useEffect(() => {
    if (aberto && detalhes.current) gsap.fromTo(detalhes.current, { opacity: 0, y: -24 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" });
  }, [aberto]);

  // Confere preço e estoque de cada peça ao abrir.
  useEffect(() => {
    if (!sacolaPronta || !sacola.length) return;
    let ativo = true;
    fetch("/api/carrinho", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ linhas: sacola.map((l) => ({ variacaoId: l.variacaoId, quantidade: l.quantidade })) }) })
      .then((r) => r.json())
      .then((j: { linhas?: Linha[] }) => {
        if (!ativo || !j.linhas) return;
        setVerificadas(Object.fromEntries(j.linhas.map((l) => [l.variacaoId, l])));
        atualizarSacola(j.linhas.filter((l) => l.disponivel).map((l) => ({ variacaoId: l.variacaoId, precoCentavos: l.precoCentavos, precoCheioCentavos: l.precoCheioCentavos, max: l.estoque })));
      })
      .catch(() => { /* sem rede: o servidor confere de qualquer forma ao criar o pedido */ });
    return () => { ativo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sacolaPronta]);

  // Frete: calculado sozinho quando o CEP fica completo, e refeito se o carrinho mudar.
  const cep = soDigitos(end.cep);
  const itens = sacola.map((l) => `${l.variacaoId}:${l.quantidade}`).join(",");
  const chaveFrete = tipo === "envio" && cep.length === 8 && itens ? `${cep}|${itens}|${tentativa}` : "";
  useEffect(() => {
    if (!chaveFrete) return;
    let ativo = true;
    const [cepChave, lista] = chaveFrete.split("|");
    const linhas = lista.split(",").map((x) => { const [variacaoId, q] = x.split(":"); return { variacaoId, quantidade: Number(q) }; });
    const fim = (opcoes: OpcaoFrete[], aviso: string) => { if (ativo) setFreteRes({ chave: chaveFrete, opcoes, aviso }); };
    fetch("/api/frete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ linhas, cep: cepChave }) })
      .then(async (r) => { const j = await r.json(); if (r.ok) fim(j.opcoes, j.aviso ?? ""); else fim([], j.erro ?? "Não foi possível calcular o frete."); })
      .catch(() => fim([], "Sem conexão para calcular o frete."));
    return () => { ativo = false; };
  }, [chaveFrete]);

  const freteAtual = chaveFrete && freteRes.chave === chaveFrete ? freteRes : null;
  const calculando = !!chaveFrete && !freteAtual;
  const opcao = freteAtual ? freteAtual.opcoes.find((o) => o.id === freteId) ?? freteAtual.opcoes[0] : undefined;

  const indisponiveis = sacola.filter((l) => verificadas[l.variacaoId] && !verificadas[l.variacaoId].disponivel);
  const frete = tipo === "retirada" ? 0 : opcao?.precoCentavos ?? 0;
  // Cupom: conferido no servidor, e de novo sempre que a sacola muda.
  const chaveCupom = cupomPedido && itens ? `${cupomPedido}|${itens}` : "";
  useEffect(() => {
    if (!chaveCupom) return;
    let ativo = true;
    const [codigo, lista] = chaveCupom.split("|");
    const linhas = lista.split(",").map((x) => { const [variacaoId, q] = x.split(":"); return { variacaoId, quantidade: Number(q) }; });
    const fim = (descontoCentavos: number, nome: string, erro: string) => { if (ativo) setCupomRes({ chave: chaveCupom, descontoCentavos, codigo: nome, erro }); };
    fetch("/api/cupom", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ linhas, codigo }) })
      .then(async (r) => { const j = await r.json(); if (r.ok) fim(j.descontoCentavos, j.codigo, ""); else fim(0, "", j.erro ?? "Não foi possível conferir o cupom."); })
      .catch(() => fim(0, "", "Sem conexão para conferir o cupom."));
    return () => { ativo = false; };
  }, [chaveCupom]);
  const cupomAtual = chaveCupom && cupomRes.chave === chaveCupom ? cupomRes : null;
  const cupom = cupomAtual && !cupomAtual.erro ? cupomAtual : null;
  const conferindoCupom = !!chaveCupom && !cupomAtual;
  const aplicarCupom = () => setCupomPedido(cupomTexto.trim().toUpperCase());
  const tirarCupom = () => { setCupomPedido(""); setCupomTexto(""); setErroGeral(""); };

  const total = sacolaTotalCentavos - (cupom?.descontoCentavos ?? 0) + frete;
  const cheio = sacola.reduce((s, l) => s + (l.precoCheioCentavos ?? l.precoCentavos) * l.quantidade, 0);
  const desconto = cheio - sacolaTotalCentavos;
  const parc = cartao ? parcelaSemJuros(total, cartao.semJuros) : null;

  const set = (k: keyof typeof dados, v: string) => { setDados((d) => ({ ...d, [k]: v })); setErros((e) => ({ ...e, [k]: "" })); };
  const setE = (k: keyof typeof end, v: string) => { setEnd((d) => ({ ...d, [k]: v })); setErros((e) => ({ ...e, [k]: "" })); };

  async function buscarCep(valor: string) {
    const masc = maskCep(valor);
    setEnd((d) => ({ ...d, cep: masc }));
    setErros((e) => ({ ...e, cep: "" }));
    if (soDigitos(masc).length !== 8) return;
    setBuscandoCep(true);
    try {
      const r = await fetch(`/api/cep/${soDigitos(masc)}`);
      const j = await r.json();
      if (!r.ok) { setErros((e) => ({ ...e, cep: j.erro ?? "CEP não encontrado." })); return; }
      setEnd((d) => ({ ...d, logradouro: j.logradouro || d.logradouro, bairro: j.bairro || d.bairro, cidade: j.cidade, uf: j.uf }));
    } finally { setBuscandoCep(false); }
  }

  function validar() {
    const e: Record<string, string> = {};
    if (!emailValido(dados.email.trim())) e.email = "E-mail inválido.";
    if (!whatsappValido(dados.whatsapp)) e.whatsapp = "Informe o DDD e o número.";
    if (dados.nome.trim().split(/\s+/).length < 2 || dados.nome.trim().length < 5) e.nome = "Informe nome e sobrenome.";
    if (!cpfValido(dados.cpf)) e.cpf = "CPF inválido.";
    if (tipo === "envio") {
      if (!cepValido(end.cep)) e.cep = "CEP inválido.";
      else if (!end.cidade.trim() || end.uf.length !== 2) e.cep = "Confira o CEP: não achamos a cidade.";
      if (!end.logradouro.trim()) e.logradouro = "Informe a rua.";
      if (!end.numero.trim()) e.numero = "Informe o número (ou S/N).";
      if (!end.bairro.trim()) e.bairro = "Informe o bairro.";
    }
    return e;
  }

  async function finalizar() {
    const e = validar();
    setErros(e);
    if (Object.keys(e).length) {
      setErroGeral("Confira os campos destacados.");
      window.setTimeout(() => raiz.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    if (tipo === "envio" && !opcao) { setErroGeral("Informe o CEP e escolha a forma de entrega."); return; }
    setErroGeral(""); setEnviando(true);
    try {
      let token: CartaoToken | null = null;
      if (metodo === "cartao") {
        const t = await campoCartao.current!.tokenizar();
        if ("erro" in t) { setErroGeral(t.erro); return; }
        token = t;
      }
      const r = await fetch("/api/pedidos", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          linhas: sacola.map((l) => ({ variacaoId: l.variacaoId, quantidade: l.quantidade })),
          comprador: { nome: dados.nome, cpf: dados.cpf, email: dados.email, whatsapp: dados.whatsapp },
          entrega: tipo === "retirada" ? { freteId: "retirada" } : { freteId: opcao!.id, endereco: { ...end, cep } },
          metodo,
          cupom: cupom?.codigo,
        }),
      });
      const j = await r.json();
      if (!r.ok) { setErroGeral(j.erro ?? "Não foi possível criar o pedido."); return; }
      guardarCompra(j.codigo);
      if (token) await cobrar(j.codigo, token);
      limparSacola();
      router.push(`/pedido/${j.codigo}`);
    } catch {
      setErroGeral("Sem conexão. Tente de novo.");
    } finally { setEnviando(false); }
  }

  // O pedido já existe: aprovado ou não, seguimos para a página dele, levando o motivo se não passou.
  async function cobrar(codigo: string, token: CartaoToken) {
    let aviso = "";
    try {
      const r = await fetch(`/api/pedidos/${codigo}/cartao`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(token) });
      const j = await r.json();
      if (!r.ok) aviso = j.erro ?? "Não foi possível processar o cartão.";
      else if (j.status !== "aprovado" && j.status !== "em_analise") aviso = j.mensagem;
    } catch {
      aviso = "Não conseguimos confirmar o pagamento. Confira a situação do pedido antes de tentar de novo.";
    }
    try { if (aviso) sessionStorage.setItem(`wt_cartao_${codigo}`, aviso); } catch { /* sem sessionStorage */ }
  }

  const prontoCartao = useCallback((p: boolean) => setCartaoPronto(p), []);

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

  if (!sacolaPronta) return <div className={styles.carregando}>Carregando…</div>;
  if (sacola.length === 0) {
    return (
      <div className={styles.vazia}>
        <h1 className={styles.h1}>Seu carrinho está vazio</h1>
        <p>Escolha uma peça no catálogo para começar.</p>
        <Link href="/#catalogo" className={styles.botao}>Ver o catálogo</Link>
      </div>
    );
  }

  return (
    <div ref={raiz} className={styles.pagina}>
      <h1 className={styles.titulo}>Finalizar compra</h1>

      <aside className={styles.resumo}>
        <button type="button" className={styles.alternar} onClick={() => setAberto((a) => !a)} aria-expanded={aberto}>
          <span><Icone nome="pedidos" tamanho={18} /> {aberto ? "Ocultar" : "Ver"} resumo ({sacolaQtd})</span>
          <b>{brl(total)}</b>
        </button>
        <div ref={detalhes} className={`${styles.detalhes} ${aberto ? styles.detalhesAbertos : ""}`}>
          <ul className={styles.itens}>
            {sacola.map((l) => (
              <li key={l.variacaoId} className={styles.item}>
                <div className={styles.foto}><Image src={l.foto} alt="" fill sizes="64px" style={{ objectFit: "cover" }} /><span className={styles.qtd}>{l.quantidade}</span></div>
                <div className={styles.itemDados}><b>{l.nome}</b><small>{l.rotulo}</small></div>
                <span className={styles.itemPreco}>
                  {!!l.precoCheioCentavos && <s>{brl(l.precoCheioCentavos * l.quantidade)}</s>}
                  {brl(l.precoCentavos * l.quantidade)}
                </span>
              </li>
            ))}
          </ul>
          <dl className={styles.totais}>
            <div><dt>Subtotal</dt><dd>{brl(cheio)}</dd></div>
            {desconto > 0 && <div className={styles.desconto}><dt>Descontos</dt><dd>−{brl(desconto)}</dd></div>}
            {cupom && <div className={styles.desconto}><dt>Cupom {cupom.codigo}</dt><dd>−{brl(cupom.descontoCentavos)}</dd></div>}
            <div><dt>Frete</dt><dd>{tipo === "retirada" ? "Grátis" : opcao ? (opcao.precoCentavos ? brl(opcao.precoCentavos) : "Grátis") : "Informe o CEP"}</dd></div>
            <div className={styles.totalLinha}><dt>Total</dt><dd>{brl(total)}</dd></div>
            {parc && <p className={styles.parcela}>ou {parc.n}x de {brl(parc.centavos)} sem juros no cartão</p>}
          </dl>
          <Link href="/#catalogo" className={styles.link}>Adicionar mais peças</Link>
        </div>
      </aside>

      <div className={styles.coluna}>
        {indisponiveis.length > 0 && (
          <div className={styles.alerta} role="alert">
            {indisponiveis.map((l) => <p key={l.variacaoId}><b>{l.nome}</b>: {verificadas[l.variacaoId].motivo} <button type="button" className={styles.link} onClick={() => limparSacola()}>Esvaziar carrinho</button></p>)}
          </div>
        )}

        <section className={styles.bloco} data-entra>
          <h2 className={styles.h2}>Contato</h2>
          <div className={styles.dois}>
            {campo("email", "E-mail", { type: "email", autoComplete: "email", maxLength: 160 })}
            {campo("whatsapp", "WhatsApp", { inputMode: "tel", autoComplete: "tel", placeholder: "(88) 90000-0000" }, maskTel)}
          </div>
        </section>

        <section className={styles.bloco} data-entra>
          <h2 className={styles.h2}>Entrega</h2>
          {retiradaAtiva && (
            <div className={styles.abas} role="radiogroup" aria-label="Como receber">
              <button type="button" role="radio" aria-checked={tipo === "envio"} className={`${styles.aba} ${tipo === "envio" ? styles.abaOn : ""}`} onClick={() => setTipo("envio")}>Receber em casa</button>
              <button type="button" role="radio" aria-checked={tipo === "retirada"} className={`${styles.aba} ${tipo === "retirada" ? styles.abaOn : ""}`} onClick={() => setTipo("retirada")}>Retirar na loja · grátis</button>
            </div>
          )}
          <div className={styles.dois}>
            {campo("nome", "Nome completo", { autoComplete: "name", maxLength: 120 })}
            {campo("cpf", "CPF", { inputMode: "numeric", autoComplete: "off", placeholder: "000.000.000-00" }, maskCpf)}
          </div>
          {tipo === "retirada" ? (
            <p className={styles.nota}>{retiradaEndereco || "Combinamos o horário e o local pelo WhatsApp depois do pagamento."}</p>
          ) : (
            <>
              <div className={styles.meio}>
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
            </>
          )}
        </section>

        {tipo === "envio" && (
          <section className={styles.bloco} data-entra>
            <h2 className={styles.h2}>Forma de entrega</h2>
            {!chaveFrete && <p className={styles.espera}>Informe o CEP para ver as formas de frete.</p>}
            {calculando && <p className={styles.espera} role="status">Calculando o frete…</p>}
            {freteAtual?.aviso && (
              <p className={styles.alerta}>{freteAtual.aviso} <button type="button" className={styles.link} onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</button></p>
            )}
            {!!freteAtual?.opcoes.length && (
              <fieldset className={styles.opcoes}>
                <legend className={styles.oculto}>Escolha o frete</legend>
                {freteAtual.opcoes.map((o) => (
                  <label key={o.id} className={`${styles.opcao} ${opcao?.id === o.id ? styles.opcaoOn : ""}`}>
                    <input type="radio" name="frete" value={o.id} checked={opcao?.id === o.id} onChange={() => setFreteId(o.id)} />
                    <span className={styles.opcaoTexto}>
                      <b>{o.nome}</b>
                      <small>{o.prazoDias ? `até ${o.prazoDias} dias úteis` : o.detalhe}{o.prazoDias && o.detalhe ? ` · ${o.detalhe}` : ""}</small>
                    </span>
                    <b className={styles.opcaoPreco}>{o.precoCentavos ? brl(o.precoCentavos) : "Grátis"}</b>
                  </label>
                ))}
              </fieldset>
            )}
          </section>
        )}

        <section className={styles.bloco} data-entra>
          <h2 className={styles.h2}>Cupom de desconto</h2>
          {cupom ? (
            <p className={styles.cupomOk} role="status">
              <span><b>{cupom.codigo}</b> aplicado: −{brl(cupom.descontoCentavos)}</span>
              <button type="button" className={styles.cupomTirar} onClick={tirarCupom}>Remover</button>
            </p>
          ) : (
            <div className={styles.cupom}>
              <input className={styles.input} value={cupomTexto} onChange={(e) => { setCupomTexto(e.target.value.toUpperCase()); setCupomPedido(""); }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); aplicarCupom(); } }}
                maxLength={30} placeholder="Tem um código?" aria-label="Código do cupom" autoComplete="off" autoCapitalize="characters" />
              <button type="button" className={styles.cupomBotao} onClick={aplicarCupom} disabled={!cupomTexto.trim() || conferindoCupom}>{conferindoCupom ? "Conferindo…" : "Aplicar"}</button>
            </div>
          )}
          {cupomAtual?.erro && <small className={styles.erro} role="alert">{cupomAtual.erro}</small>}
        </section>

        <section className={styles.bloco} data-entra>
          <h2 className={styles.h2}>Pagamento</h2>
          <p className={styles.nota}><Icone nome="cadeado" tamanho={14} /> As transações são seguras e criptografadas.</p>
          {!cartao && !pix && <p className={styles.alerta}>O pagamento pelo site está indisponível agora. Fale com a gente pelo WhatsApp.</p>}
          <div className={styles.metodos} role="radiogroup" aria-label="Forma de pagamento">
            {cartao && (
              <div className={`${styles.metodo} ${metodo === "cartao" ? styles.metodoOn : ""}`}>
                <label className={styles.metodoTopo}>
                  <input type="radio" name="metodo" checked={metodo === "cartao"} onChange={() => setMetodo("cartao")} />
                  <span><b>Cartão de crédito</b><small>Em até {cartao.parcelasMax}x, sem sair do site</small></span>
                  <Icone nome="cartao" tamanho={24} />
                </label>
                {metodo === "cartao" && (
                  <div className={styles.metodoCorpo}>
                    <CartaoCampos ref={campoCartao} totalCentavos={total} modo={cartao.modo} publicKey={cartao.publicKey} parcelasMax={cartao.parcelasMax} semJuros={cartao.semJuros} cpfPadrao={dados.cpf} onPronto={prontoCartao} />
                  </div>
                )}
              </div>
            )}
            {pix && (
              <div className={`${styles.metodo} ${metodo === "pix" ? styles.metodoOn : ""}`}>
                <label className={styles.metodoTopo}>
                  <input type="radio" name="metodo" checked={metodo === "pix"} onChange={() => setMetodo("pix")} />
                  <span><b>Pix</b><small>QR Code e copia e cola, na próxima tela</small></span>
                  <Icone nome="pix" tamanho={24} />
                </label>
              </div>
            )}
          </div>
        </section>

        {erroGeral && <p className={styles.alerta} role="alert">{erroGeral}</p>}
        <button type="button" className={styles.finalizar} onClick={finalizar}
          disabled={enviando || indisponiveis.length > 0 || (!cartao && !pix) || (metodo === "cartao" && !cartaoPronto)}>
          {enviando ? "Processando…" : `Finalizar compra · ${brl(total)}`}
        </button>
        <p className={styles.nota}>Ao finalizar, você concorda com os <Link href="/termos" className={styles.link}>termos de compra</Link> e a <Link href="/trocas-e-devolucoes" className={styles.link}>política de trocas</Link>. O CPF é usado para o envio e o pagamento.</p>
      </div>
    </div>
  );
}
