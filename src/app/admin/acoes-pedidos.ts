"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { carregarPedidoAdmin, type PedidoDetalhado } from "@/lib/pedido-admin";
import { ErroPedido, editarDadosPedido, mudarStatus, podeIr, salvarRastreio, type Status } from "@/lib/pedidos";

/** Ações do pedido chamadas pelo cartão do painel: devolvem o pedido atualizado em vez de trocar de página. */
export type Resposta = { ok?: string; erro?: string; pedido: PedidoDetalhado | null };

const texto = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

const PARA_STATUS: Record<string, Status> = {
  confirmar: "pago", nao_localizado: "aguardando_pagamento", separar: "em_separacao", enviar: "enviado", entregar: "entregue", cancelar: "cancelado", reembolsar: "reembolsado",
};

export async function lerPedidoAction(id: string): Promise<PedidoDetalhado | null> {
  await requireAdmin();
  return carregarPedidoAdmin(id);
}

/** Atualiza a lista e os contadores do painel e, quando o estoque muda, a vitrine. */
function atualizar() {
  revalidatePath("/admin", "layout");
  revalidatePath("/");
}

export async function agirPedidoAction(f: FormData): Promise<Resposta> {
  const a = await requireAdmin();
  const id = texto(f, "id");
  const acao = texto(f, "acao");
  const atual = await carregarPedidoAdmin(id);
  if (!atual) return { erro: "Pedido não encontrado.", pedido: null };
  const quem = `admin:${a.email}`;
  try {
    let ok = "Pedido atualizado.";
    if (acao === "rastreio") {
      await salvarRastreio(id, texto(f, "rastreio", 60), quem);
      ok = "Rastreio salvo.";
    } else if (acao === "nota") {
      await q("update pedidos set observacao_admin = $2 where id = $1", [id, texto(f, "observacao", 1000)]);
      ok = "Anotação salva.";
    } else {
      const para = PARA_STATUS[acao];
      if (!para || !podeIr(atual.status, para)) return { erro: "Esta ação não vale para a situação atual do pedido.", pedido: atual };
      await mudarStatus(id, para, quem, acao === "enviar" ? { rastreio: texto(f, "rastreio", 60) } : {});
    }
    atualizar();
    return { ok, pedido: await carregarPedidoAdmin(id) };
  } catch (e) {
    if (e instanceof ErroPedido) return { erro: e.message, pedido: await carregarPedidoAdmin(id) };
    throw e;
  }
}

export async function editarPedidoAction(f: FormData): Promise<Resposta> {
  const a = await requireAdmin();
  const id = texto(f, "id");
  const atual = await carregarPedidoAdmin(id);
  if (!atual) return { erro: "Pedido não encontrado.", pedido: null };
  try {
    await editarDadosPedido(
      id,
      { nome: texto(f, "nome", 120), cpf: texto(f, "cpf", 20), email: texto(f, "email", 160), whatsapp: texto(f, "whatsapp", 30) },
      atual.entrega.tipo === "retirada" ? undefined : {
        cep: texto(f, "cep", 10), logradouro: texto(f, "logradouro", 160), numero: texto(f, "numero", 20), complemento: texto(f, "complemento", 80),
        bairro: texto(f, "bairro", 80), cidade: texto(f, "cidade", 80), uf: texto(f, "uf", 2),
      },
      `admin:${a.email}`,
    );
    atualizar();
    return { ok: "Dados salvos.", pedido: await carregarPedidoAdmin(id) };
  } catch (e) {
    if (e instanceof ErroPedido) return { erro: e.message, pedido: atual };
    throw e;
  }
}
