"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export type CarrinhoItem = {
  id: string;
  name: string;
  detail?: string;
  group?: string;
};

type CarrinhoContextValue = {
  items: CarrinhoItem[];
  isSelected: (id: string) => boolean;
  toggle: (item: CarrinhoItem) => void;
  remove: (id: string) => void;
  clear: () => void;
};

const CarrinhoContext = createContext<CarrinhoContextValue | null>(null);

export function CarrinhoProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CarrinhoItem[]>([]);

  const isSelected = useCallback(
    (id: string) => items.some((i) => i.id === id),
    [items]
  );

  const toggle = useCallback((item: CarrinhoItem) => {
    setItems((prev) =>
      prev.some((i) => i.id === item.id)
        ? prev.filter((i) => i.id !== item.id)
        : [...prev, item]
    );
  }, []);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({ items, isSelected, toggle, remove, clear }),
    [items, isSelected, toggle, remove, clear]
  );

  return <CarrinhoContext.Provider value={value}>{children}</CarrinhoContext.Provider>;
}

export function useCarrinho() {
  const ctx = useContext(CarrinhoContext);
  if (!ctx) throw new Error("useCarrinho deve ser usado dentro de CarrinhoProvider");
  return ctx;
}
