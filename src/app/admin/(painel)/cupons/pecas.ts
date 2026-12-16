import type { PecaOpcao } from "@/components/CupomForm/CupomForm";
import { q } from "@/lib/db";

export const listarPecas = () => q<PecaOpcao>(
  "select p.id, p.nome, c.titulo as categoria from produtos p join categorias c on c.id = p.categoria_id order by c.ordem, p.ordem, p.nome");
