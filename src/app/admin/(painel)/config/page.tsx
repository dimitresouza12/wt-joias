import { mpPronto, pixDisponivel } from "@/lib/mp";
import ChavePix from "@/components/ChavePix/ChavePix";
import TesteEmail from "@/components/TesteEmail/TesteEmail";
import { emailConfigurado } from "@/lib/email";
import { salvarConfigAction } from "@/app/admin/acoes";
import { Ajuste, Bloco, Pagina, css } from "@/components/AdminUI/AdminUI";
import ConfigPainel, { type AbaConfig } from "@/components/ConfigPainel/ConfigPainel";
import { getConfig } from "@/lib/config";
import { modoCartao } from "@/lib/mp";

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; aba?: string }> }) {
  const { ok, erro, aba } = await searchParams;
  const c = await getConfig();
  const modo = modoCartao();
  const emailOk = emailConfigurado();
  const freteOk = !!process.env.SUPERFRETE_TOKEN || process.env.FRETE_FAKE === "1";
  const zap = c.whatsapp.replace(/^55/, "").replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");
  const nota = (alerta: boolean, texto: string) => <p className={`${css.nota} ${alerta ? css.notaAlerta : ""}`}>{texto}</p>;

  const abas: AbaConfig[] = [
    {
      id: "pagamentos", titulo: "Pagamentos", icone: "cartao",
      desc: "Como o cliente paga: Pix na sua conta do Inter e cartão de crédito pelo Mercado Pago.",
      resumo: !pixDisponivel(c) ? "Falta a chave Pix" : modo === "off" ? "Cartão não conectado" : "Pix e cartão prontos", alerta: !pixDisponivel(c) || modo === "off",
      conteudo: (
        <>
          <Bloco titulo="Pix" desc="A chave que recebe o dinheiro e o nome que o cliente vê ao pagar.">
            <Ajuste rotulo="Confirmar o Pix sozinho" dica="Pelo Mercado Pago: o pedido vira “pago” sem ninguém conferir. O dinheiro cai na conta do Mercado Pago, que cobra uma taxa por Pix.">
              <span className={css.check}><input type="checkbox" name="pix_automatico" defaultChecked={c.pix_automatico} /> Ativado</span>
            </Ajuste>
            <Ajuste rotulo="Validade do QR Code (minutos)" dica="Só no automático. Depois disso o pedido expira. Mínimo de 30."><input name="pix_expira_minutos" type="number" min={30} max={1440} defaultValue={c.pix_expira_minutos} className={css.input} /></Ajuste>
            {c.pix_automatico && !mpPronto() && nota(true, "O Mercado Pago ainda não foi conectado: por enquanto o Pix segue manual.")}
            <ChavePix tipo={c.pix_tipo} chave={c.pix_chave} />
            <Ajuste rotulo="Nome no QR Code" dica="Até 25 letras. Aparece para o cliente ao pagar."><input name="pix_nome" defaultValue={c.pix_nome} maxLength={25} className={css.input} /></Ajuste>
            <Ajuste rotulo="Cidade no QR Code" dica="Até 15 letras."><input name="pix_cidade" defaultValue={c.pix_cidade} maxLength={15} className={css.input} /></Ajuste>
            {nota(false, "No Pix manual (chave abaixo), o site não é avisado quando o dinheiro cai: confira no app do banco e toque em “Confirmar que o Pix caiu” no pedido.")}
          </Bloco>

          <Bloco titulo="Cartão de crédito" desc="Venda no cartão direto no site. O número do cartão nunca passa pelo nosso servidor.">
            <Ajuste rotulo="Aceitar cartão no site"><span className={css.check}><input type="checkbox" name="cartao_ativo" defaultChecked={c.cartao_ativo} /> Ativado</span></Ajuste>
            <Ajuste rotulo="Parcelas, no máximo"><input name="parcelas_max" type="number" min={1} max={12} defaultValue={c.parcelas_max} className={css.input} /></Ajuste>
            <Ajuste rotulo="Parcelas sem juros" dica="A loja anuncia “6x sem juros”, por exemplo. Use o mesmo número do Mercado Pago; 1 não anuncia nada."><input name="parcelas_sem_juros" type="number" min={1} max={12} defaultValue={c.parcelas_sem_juros} className={css.input} /></Ajuste>
            {nota(modo === "off", modo === "mp" ? "Mercado Pago conectado." : modo === "sandbox" ? "Modo de teste (sem cobrança real)." : "O Mercado Pago ainda não foi conectado: o cartão fica indisponível na loja até a Otimiza Aí cadastrar as chaves.")}
          </Bloco>
        </>
      ),
    },
    {
      id: "envio", titulo: "Envio", icone: "caminhao",
      desc: "De onde a peça sai, o tamanho da caixa e as opções sem frete para quem mora perto.",
      resumo: !freteOk ? "Frete não conectado" : c.cep_origem ? "Frete conectado" : "Falta o CEP de origem", alerta: !freteOk || !c.cep_origem,
      conteudo: (
        <>
          <Bloco titulo="Frete dos Correios" desc="O SuperFrete calcula o frete em tempo real com o CEP de origem e a caixa.">
            <Ajuste rotulo="CEP de onde você envia"><input name="cep_origem" defaultValue={c.cep_origem} inputMode="numeric" maxLength={9} className={css.input} placeholder="00000-000" /></Ajuste>
            <Ajuste rotulo="Frete grátis acima de (R$)" dica="Deixe vazio para não oferecer."><input name="frete_gratis_acima" defaultValue={c.frete_gratis_acima_centavos == null ? "" : (c.frete_gratis_acima_centavos / 100).toFixed(2).replace(".", ",")} inputMode="decimal" className={css.input} /></Ajuste>
            <Ajuste rotulo="Medidas da caixa (cm)" grupo>
              <div className={css.trio}>
                <label className={css.mini}>Altura<input name="caixa_altura_cm" type="number" min={1} defaultValue={c.caixa_altura_cm} className={css.input} /></label>
                <label className={css.mini}>Largura<input name="caixa_largura_cm" type="number" min={1} defaultValue={c.caixa_largura_cm} className={css.input} /></label>
                <label className={css.mini}>Comprim.<input name="caixa_comprimento_cm" type="number" min={1} defaultValue={c.caixa_comprimento_cm} className={css.input} /></label>
              </div>
            </Ajuste>
            <Ajuste rotulo="Peso da caixa vazia (g)"><input name="peso_embalagem_g" type="number" min={0} defaultValue={c.peso_embalagem_g} className={css.input} /></Ajuste>
            {nota(!freteOk, freteOk ? "SuperFrete conectado: o frete é calculado em tempo real." : "O SuperFrete ainda não foi conectado: o frete dos Correios fica indisponível até a Otimiza Aí cadastrar o token.")}
          </Bloco>

          <Bloco titulo="Entrega na sua cidade e retirada" desc="Opções sem frete para quem mora perto ou prefere buscar a peça.">
            <Ajuste rotulo="Entrega grátis na minha cidade"><span className={css.check}><input type="checkbox" name="entrega_local_ativa" defaultChecked={c.entrega_local_ativa} /> Ativada</span></Ajuste>
            <Ajuste rotulo="Nome da cidade" dica="Quem informar um CEP dessa cidade vê a entrega grátis."><input name="cidade_local" defaultValue={c.cidade_local} className={css.input} placeholder="Ex.: Sobral" /></Ajuste>
            <Ajuste rotulo="Retirada na loja"><span className={css.check}><input type="checkbox" name="retirada_ativa" defaultChecked={c.retirada_ativa} /> Oferecer retirada</span></Ajuste>
            <Ajuste rotulo="Endereço ou instrução de retirada"><input name="retirada_endereco" defaultValue={c.retirada_endereco} className={css.input} /></Ajuste>
          </Bloco>
        </>
      ),
    },
    {
      id: "loja", titulo: "Loja", icone: "loja",
      desc: "Contato, aviso de pedidos, prazo do Pix e o que aparece na vitrine.",
      resumo: !c.whatsapp ? "Falta o WhatsApp" : !emailOk ? "E-mail desligado" : `WhatsApp ${zap}`, alerta: !c.whatsapp || !emailOk,
      conteudo: (
        <Bloco titulo="Atendimento e pedidos">
          <Ajuste rotulo="WhatsApp da loja" dica="Com DDD. Usado nos botões “falar no WhatsApp”."><input name="whatsapp" defaultValue={c.whatsapp} inputMode="numeric" className={css.input} /></Ajuste>
          <Ajuste rotulo="E-mail que recebe os pedidos"><input name="email_pedidos" type="email" defaultValue={c.email_pedidos} className={css.input} /></Ajuste>
          {nota(!emailOk, emailOk ? "Envio de e-mail configurado. Cada pedido mostra se os avisos saíram." : "O envio de e-mail ainda não está configurado: nenhum e-mail chega à loja nem ao cliente. A Otimiza Aí precisa cadastrar a chave do provedor.")}
          {emailOk && <TesteEmail />}
          <Ajuste rotulo="Prazo para pagar o Pix (horas)" dica="Depois disso o pedido expira e as peças voltam ao estoque."><input name="prazo_pedido_horas" type="number" min={1} max={168} defaultValue={c.prazo_pedido_horas} className={css.input} /></Ajuste>
          <Ajuste rotulo="Seção de oferta" dica="Corrente + Pingente = Pulseira com 20% OFF."><span className={css.check}><input type="checkbox" name="oferta_ativa" defaultChecked={c.oferta_ativa} /> Mostrar na vitrine</span></Ajuste>
        </Bloco>
      ),
    },
    {
      id: "vendedor", titulo: "Vendedor", icone: "pessoas",
      desc: "Quem vende. Aparece no rodapé da loja.",
      resumo: c.vendedor_nome || "Não preenchido", alerta: !c.vendedor_nome,
      conteudo: (
        <Bloco titulo="Identificação do vendedor">
          <Ajuste rotulo="Nome do vendedor"><input name="vendedor_nome" defaultValue={c.vendedor_nome} className={css.input} /></Ajuste>
          <Ajuste rotulo="CPF ou CNPJ"><input name="vendedor_documento" defaultValue={c.vendedor_documento} className={css.input} /></Ajuste>
          <Ajuste rotulo="Endereço"><input name="vendedor_endereco" defaultValue={c.vendedor_endereco} className={css.input} /></Ajuste>
          {nota(false, "A lei do comércio eletrônico (Decreto 7.962/2013) exige mostrar nome, CPF/CNPJ e endereço de quem vende.")}
        </Bloco>
      ),
    },
  ];

  return (
    <Pagina titulo="Configurações" sub="Pagamentos, envio e dados da loja." ok={ok} erro={erro}>
      <form action={salvarConfigAction}>
        <ConfigPainel abas={abas} inicial={aba ?? "pagamentos"} />
      </form>
    </Pagina>
  );
}
