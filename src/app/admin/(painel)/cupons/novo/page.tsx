import { Pagina } from "@/components/AdminUI/AdminUI";
import CupomForm from "@/components/CupomForm/CupomForm";
import { listarPecas } from "../pecas";

export default async function NovoCupom() {
  return (
    <Pagina titulo="Novo cupom" sub="O cliente digita o código ao finalizar a compra.">
      <CupomForm pecas={await listarPecas()} />
    </Pagina>
  );
}
