// =========================================================================
// SisDoc - PCPD (Proposta de Concessão de Passagens e Diárias)
// =========================================================================
import { baixarArquivo, dataAtualMilitar, enviarAoDrive, formatarDataMilitar, gerarAvisoPdf, nomeArquivoDoc, nomeSeguro, renderizarDocx } from './utils.js';
import { calcularDiarias, calcularValorDiarias, lerValor, localidadeSugerida, mascaraValor, marcar, valorPorExtenso } from './pcpd-util.js';

const $ = id => document.getElementById(id);
const radio = nome => document.querySelector(`input[name="${nome}"]:checked`)?.value || '';
const dataHora = (data, hora) => [formatarDataMilitar(data), hora && hora.replace(':', 'h')].filter(Boolean).join(' ');

function validarPeriodo() {
  const { dias } = calcularDiarias($('dataIda').value, $('dataVolta').value);
  const incompleto = !$('dataIda').value || !$('dataVolta').value;
  $('dataVolta').setCustomValidity(incompleto || dias ? '' : 'A data de retorno não pode ser anterior à de ida.');
}

const reais = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2 });

const opcoes = () => ({ alojado: radio('alojado'), veiculo: radio('veiculo') });
const centavos = n => mascaraValor(String(Math.round(n * 100)));

/** Calcula o valor pela tabela (só para militar). Nos demais casos o campo fica livre para digitação. */
function atualizarValor() {
  const campo = $('valor'), dica = $('dica-valor');
  const { dias } = calcularDiarias($('dataIda').value, $('dataVolta').value);
  const militar = radio('beneficiario') === 'MILITAR';
  const calc = militar ? calcularValorDiarias($('posto').value, radio('localidade'), dias, opcoes()) : null;
  if (calc && !calc.parcial) {
    campo.value = centavos(calc.total);
    campo.readOnly = true;
    const partes = calc.alojado
      ? 'Alojado sem ônus: diárias R$ 0,00'
      : `${String(calc.diarias).replace('.', ',')} diária(s) × R$ ${reais(calc.diaria)} = R$ ${reais(calc.diariasTotal)}`;
    dica.textContent = partes + (calc.adicional ? ` + veículo próprio R$ ${reais(calc.adicional)}` : '') + ` → total R$ ${reais(calc.total)}`;
    return;
  }
  if (campo.readOnly) campo.value = '';
  campo.readOnly = false;
  dica.textContent = calc?.parcial
    ? `Alojado em parte da viagem: informe o valor proporcional (valor integral seria R$ ${reais(calc.integral + calc.adicional)}).`
    : militar ? 'Informe posto, período e localidade para calcular o valor automaticamente.'
      : 'Sem tabela para este beneficiário: informe o valor manualmente (ou deixe em branco para preencher à mão).';
}

function sugerirLocalidade() {
  const sugestao = localidadeSugerida($('cidadeDestino').value.trim(), $('uf').value);
  const alvo = document.querySelector(`input[name="localidade"][value="${sugestao}"]`);
  if (alvo) { alvo.checked = true; atualizarValor(); }
}

document.addEventListener('DOMContentLoaded', () => {
  $('valor')?.addEventListener('input', e => { e.target.value = mascaraValor(e.target.value); });
  ['dataIda', 'dataVolta'].forEach(id => $(id)?.addEventListener('change', () => { validarPeriodo(); atualizarValor(); }));
  ['cidadeDestino', 'uf'].forEach(id => $(id)?.addEventListener('input', sugerirLocalidade));
  $('posto')?.addEventListener('change', atualizarValor);
  document.querySelectorAll('input[name="localidade"], input[name="beneficiario"], input[name="alojado"], input[name="veiculo"]').forEach(r => r.addEventListener('change', atualizarValor));
  atualizarValor();
  $('form-pcpd')?.addEventListener('submit', processarEnvioPcpd);
});

async function processarEnvioPcpd(e) {
  e.preventDefault();
  const btn = $('btn-submit');
  const textoOriginal = btn.innerHTML;
  try {
    btn.disabled = true;
    btn.innerHTML = '<span class="animate-pulse">Gerando documento...</span>';

    const benef = radio('beneficiario');
    const loc = radio('localidade'), alo = radio('alojado'), vei = radio('veiculo');
    const { dias, diarias } = calcularDiarias($('dataIda').value, $('dataVolta').value);
    const valorNum = lerValor($('valor').value);
    const calc = benef === 'MILITAR' ? calcularValorDiarias($('posto').value, loc, dias, opcoes()) : null;
    const posto = $('posto').value || (benef === 'MILITAR' ? '' : benef);

    const payload = {
      DATA_ATUAL: dataAtualMilitar(),
      NUMERO_PCPD: $('numPcpd').value.trim() || '________',
      COTISTA: $('cotista').value.trim().toUpperCase(),
      NOME_COMPLETO: $('nome').value.trim().toUpperCase(),
      POSTO_GRAD: posto,
      IDENTIDADE: $('idt').value.trim(),
      CPF: $('cpf').value.trim(),
      BANCO: $('banco').value.trim(),
      AGENCIA: $('agenciaPcpd').value.trim(),
      CONTA_CORRENTE: $('conta').value.trim(),
      EMAIL: $('email').value.trim(),
      TELEFONE: $('telefone').value.trim(),
      NOME_MAE: $('nomeMae').value.trim().toUpperCase(),
      DATA_IDA: dataHora($('dataIda').value, $('horaIda').value),
      DATA_VOLTA: dataHora($('dataVolta').value, $('horaVolta').value),
      CIDADE_DESTINO: `${$('cidadeDestino').value.trim().toUpperCase()}-${$('uf').value}`,
      BI_PUBLICACAO: $('biPublicacao').value.trim() || '________________',
      EVENTO: $('evento').value.trim().toUpperCase(),
      OBJETIVO: $('objetivo').value.trim(),
      QUANTIDADE: $('qtdCidades').value,
      DIAS: dias,
      DIAS_MEIO: diarias,
      VALOR_DIARIAS: calc && !calc.parcial ? centavos(calc.diariasTotal) : (Number.isNaN(valorNum) ? '________' : centavos(valorNum)),
      TXT_ADICIONAL: calc && calc.adicional ? ` + R$ ${reais(calc.adicional)} (veículo próprio)` : '',
      VALOR: Number.isNaN(valorNum) ? '________' : centavos(valorNum),
      VALOR_EXTENSO: Number.isNaN(valorNum) ? '________________' : valorPorExtenso(valorNum),
      M_MILITAR: marcar(benef, 'MILITAR'), M_CIVIL: marcar(benef, 'SERVIDOR CIVIL'), M_COLAB: marcar(benef, 'COLABORADOR EVENTUAL'),
      L_MANAUS: marcar(loc, 'MANAUS_RJ_SP'), L_CAPITAIS: marcar(loc, 'CAPITAIS'), L_DEMAIS: marcar(loc, 'DEMAIS'),
      A_SIM: marcar(alo, 'SIM'), A_NAO: marcar(alo, 'NAO'), A_PARTE: marcar(alo, 'PARTE'),
      CX_SIM: marcar(radio('conexoes'), 'SIM'), CX_NAO: marcar(radio('conexoes'), 'NAO'), CX_OFICIAL: marcar(radio('conexoes'), 'OFICIAL'),
      CT_ROD: marcar(radio('categoria'), 'ROD'), CT_AER: marcar(radio('categoria'), 'AER'), CT_FER: marcar(radio('categoria'), 'FER'), CT_AQU: marcar(radio('categoria'), 'AQU'),
      BP_SIM: marcar(radio('bilhete'), 'SIM'), BP_NAO: marcar(radio('bilhete'), 'NAO'),
      V_SIM: marcar(vei, 'SIM'), V_NAO: marcar(vei, 'NAO'), V_PARTE: marcar(vei, 'PARTE'), V_PROPRIO: marcar(vei, 'PROPRIO')
    };

    const nomeDoc = tipo => nomeArquivoDoc(tipo, '', payload.POSTO_GRAD, payload.NOME_COMPLETO);
    const hora = h => (h ? h.replace(':', 'h') : '__h__');
    // A Nota BAR traz data e hora em campos separados
    const payloadNota = {
      ...payload,
      DATA_IDA: formatarDataMilitar($('dataIda').value), HORA_IDA: hora($('horaIda').value),
      DATA_VOLTA: formatarDataMilitar($('dataVolta').value), HORA_VOLTA: hora($('horaVolta').value),
      EMBARQUE: 'não há',
      BILHETE: radio('bilhete') === 'SIM' ? 'Sim' : 'Não'
    };
    const documentos = [
      { nome: nomeDoc('PCPD'), blob: await renderizarDocx('/templates/pcpd.docx', payload) },
      { nome: nomeDoc('NOTA_BAR'), blob: await renderizarDocx('/templates/nota_bar_pcpd.docx', payloadNota) },
      gerarAvisoPdf({ titulo: 'PCPD', posto: payload.POSTO_GRAD, nomeCompleto: payload.NOME_COMPLETO,
        nome: nomeDoc('AVISO_CONCLUSAO').replace(/\.docx$/, '.pdf') })
    ];

    btn.innerHTML = '<span class="animate-pulse">Enviando para o Drive...</span>';
    await enviarAoDrive(documentos, `PCPD_${nomeSeguro(payload.NOME_COMPLETO)}`);
    baixarArquivo(documentos[0]);

    $('modal-sucesso').classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    alert(`Erro: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.innerHTML = textoOriginal;
  }
}
