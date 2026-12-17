"use client";

import { useState } from "react";
import { salvarCupomAction } from "@/app/admin/acoes-cupons";
import ui from "@/components/AdminUI/AdminUI.module.css";
import ApagarCupom from "@/components/ApagarCupom/ApagarCupom";
import { normalizarCodigo } from "@/lib/cupom-regras";
import { semAcento } from "@/lib/util";
import styles from "./CupomForm.module.css";

export type CupomDados = {
  id: string; codigo: string; tipo: "porcentagem" | "valor"; valor: string; todas: boolean; minimo: string; usos: string; validade: string; ativo: boolean; produtos: string[];
};
export type PecaOpcao = { id: string; nome: string; categoria: string };

const NOVO: CupomDados = { id: "", codigo: "", tipo: "porcentagem", valor: "", todas: true, minimo: "", usos: "", validade: "", ativo: true, produtos: [] };

/** Formulário de um cupom: código, desconto (em % ou em reais), limites e em quais peças vale. */
export default function CupomForm({ cupom = NOVO, pecas, onFeito, onCancelar }: {
  cupom?: CupomDados; pecas: PecaOpcao[]; onFeito: (mensagem: string) => void; onCancelar: () => void;
}) {
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [d, setD] = useState(cupom);
  const [busca, setBusca] = useState("");
  const set = <K extends keyof CupomDados>(k: K, v: CupomDados[K]) => setD((x) => ({ ...x, [k]: v }));
  const marcar = (id: string, sim: boolean) => set("produtos", sim ? [...d.produtos, id] : d.produtos.filter((p) => p !== id));

  const termo = semAcento(busca).toLowerCase().trim();
  const visiveis = termo ? pecas.filter((p) => semAcento(`${p.nome} ${p.categoria}`).toLowerCase().includes(termo)) : pecas;

  async function salvar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); // envio por onSubmit: assim o React não limpa os campos quando o servidor devolve um erro
    const dados = new FormData(e.currentTarget);
    setSalvando(true);
    setErro("");
    try {
      const r = await salvarCupomAction(dados);
      if ("erro" in r) setErro(r.erro);
      else onFeito(r.ok);
    } catch {
      setErro("Não consegui salvar. Tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={salvar}>
      {d.id && <input type="hidden" name="id" value={d.id} />}

      <div className={styles.corpo}>
        <div className={styles.grade}>
          <label className={styles.campo}><span>Código</span>
            <input name="codigo" value={d.codigo} onChange={(e) => set("codigo", normalizarCodigo(e.target.value))} maxLength={30} required className={ui.input} placeholder="Ex.: NATAL10" autoComplete="off" autoCapitalize="characters" />
            <small>É o que o cliente digita no carrinho.</small>
          </label>
          <label className={styles.campo}><span>Tipo de desconto</span>
            <select name="tipo" value={d.tipo} onChange={(e) => { set("tipo", e.target.value as CupomDados["tipo"]); set("valor", ""); }} className={ui.input}>
              <option value="porcentagem">Porcentagem (%)</option>
              <option value="valor">Valor em reais (R$)</option>
            </select>
          </label>
          <label className={styles.campo}><span>{d.tipo === "porcentagem" ? "Desconto (%)" : "Desconto (R$)"}</span>
            <input name="valor" value={d.valor} onChange={(e) => set("valor", e.target.value)} inputMode="decimal" required className={ui.input} placeholder={d.tipo === "porcentagem" ? "10" : "50,00"} autoComplete="off" />
          </label>
          <label className={styles.campo}><span>Compra mínima (R$)</span>
            <input name="minimo" value={d.minimo} onChange={(e) => set("minimo", e.target.value)} inputMode="decimal" className={ui.input} placeholder="sem mínimo" autoComplete="off" />
          </label>
          <label className={styles.campo}><span>Limite de usos</span>
            <input name="usos_max" value={d.usos} onChange={(e) => set("usos", e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={ui.input} placeholder="sem limite" autoComplete="off" />
          </label>
          <label className={styles.campo}><span>Vale até</span>
            <input name="valido_ate" type="date" value={d.validade} onChange={(e) => set("validade", e.target.value)} className={ui.input} />
            <small>Em branco, não vence.</small>
          </label>
        </div>

        <label className={styles.opcao}><input type="checkbox" name="ativo" checked={d.ativo} onChange={(e) => set("ativo", e.target.checked)} /> Cupom ativo</label>

        <fieldset className={styles.vale}>
          <legend>Onde o cupom vale</legend>
          <label className={styles.opcao}><input type="radio" name="vale" value="todas" checked={d.todas} onChange={() => set("todas", true)} /> A loja toda</label>
          <label className={styles.opcao}><input type="radio" name="vale" value="pecas" checked={!d.todas} onChange={() => set("todas", false)} /> Só nas peças que eu escolher</label>

          {!d.todas && (
            <div className={styles.pecas}>
              <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} className={ui.input} placeholder="Buscar peça pelo nome ou categoria" aria-label="Buscar peça" />
              <p className={styles.contagem} role="status">{d.produtos.length} {d.produtos.length === 1 ? "peça escolhida" : "peças escolhidas"}</p>
              <ul className={styles.lista} data-lenis-prevent>
                {visiveis.map((p) => (
                  <li key={p.id}>
                    <label className={styles.peca}>
                      <input type="checkbox" checked={d.produtos.includes(p.id)} onChange={(e) => marcar(p.id, e.target.checked)} />
                      <span>{p.nome}<small>{p.categoria}</small></span>
                    </label>
                  </li>
                ))}
                {!visiveis.length && <li className={styles.nada}>Nenhuma peça encontrada.</li>}
              </ul>
              {/* A busca esconde linhas; os escolhidos vão sempre por aqui. */}
              {d.produtos.map((id) => <input key={id} type="hidden" name="produto" value={id} />)}
            </div>
          )}
        </fieldset>

      </div>

      <footer className={`${styles.rodape} ${d.id ? styles.editando : ""}`}>
        {/* No rodapé, que não rola: o aviso nunca fica escondido. */}
        {erro && <p className={`${ui.aviso} ${ui.avisoErro} ${styles.erro}`} role="alert">{erro}</p>}
        {d.id && <ApagarCupom id={d.id} codigo={cupom.codigo} onApagado={onFeito} />}
        <button type="button" className={`${ui.botaoSec} ${styles.cancelar}`} onClick={onCancelar}>Cancelar</button>
        <button type="submit" className={ui.botao} disabled={salvando}>{salvando ? "Salvando…" : "Salvar cupom"}</button>
      </footer>
    </form>
  );
}
