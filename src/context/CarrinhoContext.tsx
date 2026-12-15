"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

/** Seleção para cotação pelo WhatsApp (peças "sob consulta"). Não tem preço nem quantidade. */
export type CarrinhoItem = {
  id: string;
  name: string;
  detail?: string;
  group?: string;
};

/** Linha da sacola de compra. O preço aqui é só para exibir: o servidor sempre recalcula. */
export type SacolaLinha = {
  variacaoId: string;
  produtoSlug: string;
  nome: string;
  rotulo: string;
  precoCentavos: number;
  precoCheioCentavos?: number | null; // preço "de", quando há promoção
  quantidade: number;
  foto: string;
  max: number; // estoque conhecido quando a peça foi adicionada
};

type CarrinhoContextValue = {
  items: CarrinhoItem[];
  isSelected: (id: string) => boolean;
  toggle: (item: CarrinhoItem) => void;
  remove: (id: string) => void;
  clear: () => void;

  sacola: SacolaLinha[];
  sacolaPronta: boolean; // true depois de ler o localStorage (evita piscar a sacola vazia)
  sacolaQtd: number;
  sacolaTotalCentavos: number;
  addSacola: (l: SacolaLinha) => void;
  alterarQtd: (variacaoId: string, quantidade: number) => void;
  removerSacola: (variacaoId: string) => void;
  limparSacola: () => void;
  atualizarSacola: (parcial: { variacaoId: string; precoCentavos: number; precoCheioCentavos?: number; max: number }[]) => void;
  gavetaAberta: boolean;
  abrirGaveta: () => void;
  fecharGaveta: () => void;
};

const CarrinhoContext = createContext<CarrinhoContextValue | null>(null);
const CHAVE = "wt_sacola_v1";

/*
 * A sacola vive no navegador do cliente (localStorage) e é lida como um "store externo": no servidor ela é sempre vazia,
 * no navegador vem do localStorage, e o React concilia as duas sem piscar nem avisar de divergência.
 */
const VAZIA: SacolaLinha[] = [];
let cacheBruto: string | null = null;
let cacheValor: SacolaLinha[] = VAZIA;
const ouvintes = new Set<() => void>();

function lerSacola(): SacolaLinha[] {
  let bruto = "[]";
  try { bruto = localStorage.getItem(CHAVE) ?? "[]"; } catch { /* localStorage indisponível */ }
  if (bruto !== cacheBruto) {
    cacheBruto = bruto;
    try {
      const v = JSON.parse(bruto);
      cacheValor = Array.isArray(v)
        ? v.filter((l): l is SacolaLinha => !!l && typeof l.variacaoId === "string" && Number.isInteger(l.quantidade) && l.quantidade > 0).slice(0, 30)
        : VAZIA;
    } catch { cacheValor = VAZIA; }
    if (!cacheValor.length) cacheValor = VAZIA;
  }
  return cacheValor;
}

function escreverSacola(prox: SacolaLinha[]) {
  try { localStorage.setItem(CHAVE, JSON.stringify(prox)); } catch { /* modo privado cheio */ }
  ouvintes.forEach((f) => f());
}

function assinar(cb: () => void) {
  ouvintes.add(cb);
  window.addEventListener("storage", cb); // outras abas
  return () => { ouvintes.delete(cb); window.removeEventListener("storage", cb); };
}
const semAssinatura = () => () => {};

export function CarrinhoProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CarrinhoItem[]>([]);
  const [gavetaAberta, setGaveta] = useState(false);
  const sacola = useSyncExternalStore(assinar, lerSacola, () => VAZIA);
  const sacolaPronta = useSyncExternalStore(semAssinatura, () => true, () => false);

  const isSelected = useCallback((id: string) => items.some((i) => i.id === id), [items]);
  const toggle = useCallback((item: CarrinhoItem) => {
    setItems((prev) => (prev.some((i) => i.id === item.id) ? prev.filter((i) => i.id !== item.id) : [...prev, item]));
  }, []);
  const remove = useCallback((id: string) => setItems((prev) => prev.filter((i) => i.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  const addSacola = useCallback((l: SacolaLinha) => {
    const prev = lerSacola();
    const i = prev.findIndex((x) => x.variacaoId === l.variacaoId);
    if (i < 0) { escreverSacola([...prev, { ...l, quantidade: Math.min(l.quantidade, Math.max(1, l.max)) }].slice(0, 30)); return; }
    const c = [...prev];
    c[i] = { ...c[i], ...l, quantidade: Math.min(c[i].quantidade + l.quantidade, Math.max(1, l.max)) };
    escreverSacola(c);
  }, []);
  const alterarQtd = useCallback((variacaoId: string, quantidade: number) => {
    escreverSacola(lerSacola().map((l) => (l.variacaoId === variacaoId ? { ...l, quantidade: Math.max(1, Math.min(quantidade, Math.max(1, l.max), 10)) } : l)));
  }, []);
  const removerSacola = useCallback((variacaoId: string) => escreverSacola(lerSacola().filter((l) => l.variacaoId !== variacaoId)), []);
  const limparSacola = useCallback(() => escreverSacola([]), []);
  const atualizarSacola = useCallback((novos: { variacaoId: string; precoCentavos: number; precoCheioCentavos?: number; max: number }[]) => {
    escreverSacola(lerSacola().map((l) => {
      const n = novos.find((x) => x.variacaoId === l.variacaoId);
      return n ? { ...l, precoCentavos: n.precoCentavos, precoCheioCentavos: n.precoCheioCentavos, max: n.max, quantidade: Math.max(1, Math.min(l.quantidade, Math.max(1, n.max))) } : l;
    }));
  }, []);
  const abrirGaveta = useCallback(() => setGaveta(true), []);
  const fecharGaveta = useCallback(() => setGaveta(false), []);

  const sacolaQtd = sacola.reduce((s, l) => s + l.quantidade, 0);
  const sacolaTotalCentavos = sacola.reduce((s, l) => s + l.quantidade * l.precoCentavos, 0);

  const value = useMemo(
    () => ({
      items, isSelected, toggle, remove, clear,
      sacola, sacolaPronta, sacolaQtd, sacolaTotalCentavos, addSacola, alterarQtd, removerSacola, limparSacola, atualizarSacola,
      gavetaAberta, abrirGaveta, fecharGaveta,
    }),
    [items, isSelected, toggle, remove, clear, sacola, sacolaPronta, sacolaQtd, sacolaTotalCentavos, addSacola, alterarQtd, removerSacola, limparSacola, atualizarSacola, gavetaAberta, abrirGaveta, fecharGaveta],
  );

  return <CarrinhoContext.Provider value={value}>{children}</CarrinhoContext.Provider>;
}

export function useCarrinho() {
  const ctx = useContext(CarrinhoContext);
  if (!ctx) throw new Error("useCarrinho deve ser usado dentro de CarrinhoProvider");
  return ctx;
}
