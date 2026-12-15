import { salvarConfigAction } from "@/app/admin/acoes";
import { Campo, Pagina, Secao, css } from "@/components/AdminUI/AdminUI";
import { getConfig } from "@/lib/config";
import { modoCartao } from "@/lib/mp";

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const c = await getConfig();
  const modo = modoCartao();
  const freteOk = !!process.env.SUPERFRETE_TOKEN || process.env.FRETE_FAKE === "1";
  return (
    <Pagina titulo="Configurações" sub="Pix, frete, entrega e dados da loja." ok={ok} erro={erro}>
      <form action={salvarConfigAction}>
        <Secao titulo="Pix (Banco Inter)" desc="A chave que recebe o dinheiro e o nome que o cliente vê ao pagar.">
          <div className={css.grade2}>
            <Campo rotulo="Tipo da chave">
              <select name="pix_tipo" defaultValue={c.pix_tipo} className={css.input}>
                <option value="telefone">Telefone</option><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="email">E-mail</option><option value="aleatoria">Aleatória</option>
              </select>
            </Campo>
            <Campo rotulo="Chave Pix" dica="A chave cadastrada no Inter, igual ao app."><input name="pix_chave" defaultValue={c.pix_chave} className={css.input} autoComplete="off" /></Campo>
            <Campo rotulo="Nome no QR Code" dica="Até 25 letras. Aparece para o cliente ao pagar."><input name="pix_nome" defaultValue={c.pix_nome} maxLength={25} className={css.input} /></Campo>
            <Campo rotulo="Cidade no QR Code" dica="Até 15 letras."><input name="pix_cidade" defaultValue={c.pix_cidade} maxLength={15} className={css.input} /></Campo>
          </div>
          <Campo rotulo="Sua senha" dica="Só preencha se for trocar a chave Pix: é uma proteção para o dinheiro cair sempre na sua conta."><input name="senha_confirma" type="password" autoComplete="current-password" className={css.input} /></Campo>
          <p className={css.nota}>Na conta pessoal do Inter, o site não é avisado quando o Pix cai. Você confere no app e toca em “Confirmar que o Pix caiu” no pedido.</p>
        </Secao>

        <Secao titulo="Cartão (Mercado Pago)" desc="Venda no cartão de crédito direto no site. O número do cartão nunca passa pelo nosso servidor.">
          <label className={css.check}><input type="checkbox" name="cartao_ativo" defaultChecked={c.cartao_ativo} /> Aceitar cartão de crédito no site</label>
          <div className={css.grade2}>
            <Campo rotulo="Parcelas, no máximo"><input name="parcelas_max" type="number" min={1} max={12} defaultValue={c.parcelas_max} className={css.input} /></Campo>
            <Campo rotulo="Parcelas sem juros" dica="A loja anuncia “6x sem juros”, por exemplo. Use o mesmo número configurado no Mercado Pago; 1 não anuncia nada."><input name="parcelas_sem_juros" type="number" min={1} max={12} defaultValue={c.parcelas_sem_juros} className={css.input} /></Campo>
          </div>
          <p className={`${css.nota} ${modo === "off" ? css.notaAlerta : ""}`}>
            {modo === "mp" ? "Mercado Pago conectado." : modo === "sandbox" ? "Modo de teste (sem cobrança real)." : "O Mercado Pago ainda não foi conectado: o cartão fica indisponível na loja até a Otimiza Aí cadastrar as chaves."}
          </p>
        </Secao>

        <Secao titulo="Envio e frete (SuperFrete)" desc="De onde a peça sai e o tamanho da caixa, para calcular o frete dos Correios em tempo real.">
          <div className={css.grade2}>
            <Campo rotulo="CEP de onde você envia"><input name="cep_origem" defaultValue={c.cep_origem} inputMode="numeric" maxLength={9} className={css.input} placeholder="00000-000" /></Campo>
            <Campo rotulo="Frete grátis acima de (R$)" dica="Deixe vazio para não oferecer."><input name="frete_gratis_acima" defaultValue={c.frete_gratis_acima_centavos == null ? "" : (c.frete_gratis_acima_centavos / 100).toFixed(2).replace(".", ",")} inputMode="decimal" className={css.input} /></Campo>
          </div>
          <div className={css.grade4}>
            <Campo rotulo="Caixa · altura (cm)"><input name="caixa_altura_cm" type="number" min={1} defaultValue={c.caixa_altura_cm} className={css.input} /></Campo>
            <Campo rotulo="Caixa · largura (cm)"><input name="caixa_largura_cm" type="number" min={1} defaultValue={c.caixa_largura_cm} className={css.input} /></Campo>
            <Campo rotulo="Caixa · comprimento (cm)"><input name="caixa_comprimento_cm" type="number" min={1} defaultValue={c.caixa_comprimento_cm} className={css.input} /></Campo>
            <Campo rotulo="Peso da caixa vazia (g)"><input name="peso_embalagem_g" type="number" min={0} defaultValue={c.peso_embalagem_g} className={css.input} /></Campo>
          </div>
          <p className={`${css.nota} ${freteOk ? "" : css.notaAlerta}`}>
            {freteOk ? "SuperFrete conectado: o frete é calculado em tempo real." : "O SuperFrete ainda não foi conectado: o frete dos Correios fica indisponível até a Otimiza Aí cadastrar o token."}
          </p>
        </Secao>

        <Secao titulo="Entrega na sua cidade e retirada" desc="Opções sem frete para quem mora perto ou prefere buscar a peça.">
          <div className={css.grade2}>
            <div className={css.grupoCampos}>
              <label className={css.check}><input type="checkbox" name="entrega_local_ativa" defaultChecked={c.entrega_local_ativa} /> Entrega grátis na minha cidade</label>
              <Campo rotulo="Nome da cidade" dica="Quem informar um CEP dessa cidade vê a entrega grátis."><input name="cidade_local" defaultValue={c.cidade_local} className={css.input} placeholder="Ex.: Sobral" /></Campo>
            </div>
            <div className={css.grupoCampos}>
              <label className={css.check}><input type="checkbox" name="retirada_ativa" defaultChecked={c.retirada_ativa} /> Oferecer retirada na loja</label>
              <Campo rotulo="Endereço ou instrução de retirada"><input name="retirada_endereco" defaultValue={c.retirada_endereco} className={css.input} /></Campo>
            </div>
          </div>
        </Secao>

        <Secao titulo="Loja" desc="Contato, aviso de pedidos e prazo do Pix.">
          <div className={css.grade2}>
            <Campo rotulo="WhatsApp da loja" dica="Com DDD. Usado nos botões “falar no WhatsApp”."><input name="whatsapp" defaultValue={c.whatsapp} inputMode="numeric" className={css.input} /></Campo>
            <Campo rotulo="E-mail que recebe os pedidos"><input name="email_pedidos" type="email" defaultValue={c.email_pedidos} className={css.input} /></Campo>
            <Campo rotulo="Prazo para pagar o Pix (horas)" dica="Depois disso o pedido expira e as peças voltam ao estoque."><input name="prazo_pedido_horas" type="number" min={1} max={168} defaultValue={c.prazo_pedido_horas} className={css.input} /></Campo>
          </div>
          <label className={css.check}><input type="checkbox" name="oferta_ativa" defaultChecked={c.oferta_ativa} /> Mostrar a seção “Corrente + Pingente = Pulseira com 20% OFF”</label>
        </Secao>

        <Secao titulo="Identificação do vendedor" desc="Aparece no rodapé da loja.">
          <div className={css.grade2}>
            <Campo rotulo="Nome do vendedor"><input name="vendedor_nome" defaultValue={c.vendedor_nome} className={css.input} /></Campo>
            <Campo rotulo="CPF ou CNPJ"><input name="vendedor_documento" defaultValue={c.vendedor_documento} className={css.input} /></Campo>
          </div>
          <Campo rotulo="Endereço"><input name="vendedor_endereco" defaultValue={c.vendedor_endereco} className={css.input} /></Campo>
          <p className={css.nota}>A lei do comércio eletrônico (Decreto 7.962/2013) exige mostrar nome, CPF/CNPJ e endereço de quem vende.</p>
        </Secao>

        <div className={css.linha}><button type="submit" className={css.botao}>Salvar configurações</button></div>
      </form>
    </Pagina>
  );
}
