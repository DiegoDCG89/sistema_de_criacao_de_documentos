// =========================================================================
// SisDoc - Relatório de Viagem Nacional
// =========================================================================
import { baixarArquivo, dataAtualMilitar, enviarAoDrive, formatarDataMilitar, gerarAvisoPdf, nomeArquivoDoc, nomeSeguro, renderizarDocx } from './utils.js';
import { calcularDiarias, lerValor, marcar, mascaraValor } from './pcpd-util.js';

const $ = id => document.getElementById(id);
const radio = nome => document.querySelector(`input[name="${nome}"]:checked`)?.value || '';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const dataBR = iso => (iso ? iso.split('-').reverse().join('/') : '');
const dataExtenso = (iso) => { const [a, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };
/** Grupo data-hora militar: 08 + 0800 + OUT + 26 -> 080800OUT26 */
function dtg(iso, hora) {
  const [dd, mes, aa] = formatarDataMilitar(iso).split(' ');
  return `${dd}${hora.replace(':', '')}${mes}${aa}`;
}
const centavos = n => mascaraValor(String(Math.round(n * 100)));

// ---------- tabelas dinâmicas (bilhetes) ----------
function adicionarLinha(listaId, rotuloExtra) {
  const campo = (cls, rot, tipo = 'text') => `<div><label class="block text-[11px] font-semibold text-stone-600 mb-1">${rot}</label><input type="${tipo}" class="${cls} w-full border border-stone-300 rounded px-2 py-1.5 text-xs"></div>`;
  const linha = document.createElement('div');
  linha.className = 'grid grid-cols-2 sm:grid-cols-6 gap-3 p-3 bg-stone-50 rounded-lg border border-stone-200 item-bilhete items-end';
  linha.innerHTML = campo('b-data', 'Data', 'date') + campo('b-trecho', 'Trecho') + campo('b-cia', 'Cia') + campo('b-voo', 'Nº voo') + campo('b-hora', 'Horário', 'time')
    + `<div class="flex items-end gap-2">${campo('b-extra', rotuloExtra)}<button type="button" class="btn-remover px-3 py-1.5 bg-red-100 text-red-700 font-bold rounded border text-xs">✕</button></div>`;
  linha.querySelector('.btn-remover').addEventListener('click', () => linha.remove());
  $(listaId).appendChild(linha);
}

function coletar(listaId) {
  return [...$(listaId).querySelectorAll('.item-bilhete')].map(l => {
    const v = c => l.querySelector(c).value.trim();
    const extra = v('.b-extra') || '-';
    return { DATA: dataBR(v('.b-data')) || '-', TRECHO: v('.b-trecho').toUpperCase() || '-', CIA: v('.b-cia').toUpperCase() || '-', VOO: v('.b-voo') || '-', HORARIO: v('.b-hora') || '-', JUSTIFICATIVA: extra, OBSERVACAO: extra, _preenchida: Boolean(v('.b-trecho') || v('.b-data') || v('.b-voo')) };
  }).filter(l => l._preenchida).map(({ _preenchida, ...resto }) => resto);
}

// ---------- tela ----------
function validarPeriodo() {
  const { dias } = calcularDiarias($('dataIda').value, $('dataVolta').value);
  $('dias').value = dias;
  const completo = $('dataIda').value && $('dataVolta').value;
  $('dataVolta').setCustomValidity(!completo || dias ? '' : 'A data de volta não pode ser anterior à de ida.');
}

function alternarRetorno() {
  const r = radio('retorno');
  [['box_restituicao', 'dataRestituicao', 'RESTITUICAO'], ['box_complementacao', 'dataComplementacao', 'COMPLEMENTACAO']].forEach(([box, campo, valor]) => {
    $(box).style.display = r === valor ? 'block' : 'none';
    $(campo).required = r === valor;
  });
}

document.addEventListener('DOMContentLoaded', () => {
  $('btn-add-devolvido').addEventListener('click', () => adicionarLinha('lista-devolvidos', 'Justificativa'));
  $('btn-add-utilizado').addEventListener('click', () => adicionarLinha('lista-utilizados', 'Observação'));
  ['valorDiarias', 'acrescimo'].forEach(id => $(id).addEventListener('input', e => { e.target.value = mascaraValor(e.target.value); }));
  ['dataIda', 'dataVolta'].forEach(id => $(id).addEventListener('change', validarPeriodo));
  document.querySelectorAll('input[name="retorno"]').forEach(r => r.addEventListener('change', alternarRetorno));
  alternarRetorno();
  $('form-relatorio').addEventListener('submit', processarEnvio);
});

async function processarEnvio(e) {
  e.preventDefault();
  const btn = $('btn-submit');
  const textoOriginal = btn.innerHTML;
  try {
    btn.disabled = true;
    btn.innerHTML = '<span class="animate-pulse">Gerando documento...</span>';

    const benef = radio('beneficiario'), ret = radio('retorno'), vei = radio('veiculo');
    const devolvidos = coletar('lista-devolvidos'), utilizados = coletar('lista-utilizados');
    const valor = lerValor($('valorDiarias').value), acresc = lerValor($('acrescimo').value);
    const posto = $('posto').value || (benef === 'MILITAR' ? '' : benef);
    const hoje = new Date().toISOString().slice(0, 10);

    const payload = {
      NUMERO_PCPD: $('numeroPcpd').value.trim(),
      DATA_PCPD_EXT: dataExtenso($('dataPcpd').value),
      NOME_COMPLETO: $('nome').value.trim().toUpperCase(),
      CPF: $('cpf').value.trim(),
      POSTO_GRAD: posto,
      OM: $('om').value.trim(),
      DATA_IDA: dtg($('dataIda').value, $('horaIda').value),
      DATA_VOLTA: dtg($('dataVolta').value, $('horaVolta').value),
      BI_PUBLICACAO: $('biPublicacao').value.trim(),
      PERNOITE: $('pernoite').value.trim(),
      PERCURSO_MISSAO: $('percursoMissao').value.trim(),
      DESCRICAO: $('descricao').value.trim(),
      DATA_RESTITUICAO: ret === 'RESTITUICAO' ? dataBR($('dataRestituicao').value) : '__/__/__',
      DATA_COMPLEMENTACAO: ret === 'COMPLEMENTACAO' ? dataBR($('dataComplementacao').value) : '__/__/__',
      BAR_DIARIAS: $('barDiarias').value.trim(),
      DIAS: $('dias').value,
      VALOR_DIARIAS: Number.isNaN(valor) ? '________' : centavos(valor),
      ACRESCIMO: Number.isNaN(acresc) ? '0,00' : centavos(acresc),
      DATA_EXTENSO: dataExtenso(hoje),
      M_MILITAR: marcar(benef, 'MILITAR'), M_CIVIL: marcar(benef, 'SERVIDOR CIVIL'), M_COLAB: marcar(benef, 'COLABORADOR EVENTUAL'),
      R_PREVISTA: marcar(ret, 'PREVISTA'), R_RESTITUICAO: marcar(ret, 'RESTITUICAO'), R_COMPLEMENTACAO: marcar(ret, 'COMPLEMENTACAO'), R_NAO: marcar(ret, 'NAO'),
      VE_NAO: marcar(vei, 'NAO'), VE_SIM: marcar(vei, 'SIM'), VE_PARTE: marcar(vei, 'PARTE'), VE_AFASTAR: marcar(vei, 'AFASTAR'),
      CONEXAO: $('conexao').checked ? 'X' : ' ',
      TEM_DEV: devolvidos.length > 0, DEVOLVIDOS: devolvidos,
      TEM_UTIL: utilizados.length > 0, UTILIZADOS: utilizados
    };

    const nomeDoc = tipo => nomeArquivoDoc(tipo, '', payload.POSTO_GRAD, payload.NOME_COMPLETO);
    const documentos = [
      { nome: nomeDoc('RELATORIO_VIAGEM'), blob: await renderizarDocx('/templates/relatorio_viagem.docx', payload) },
      gerarAvisoPdf({ titulo: 'Relatório de Viagem Nacional', posto: payload.POSTO_GRAD, nomeCompleto: payload.NOME_COMPLETO,
        nome: nomeDoc('AVISO_CONCLUSAO').replace(/\.docx$/, '.pdf') })
    ];

    btn.innerHTML = '<span class="animate-pulse">Enviando para o Drive...</span>';
    await enviarAoDrive(documentos, `RelatorioViagem_${nomeSeguro(payload.NOME_COMPLETO)}`);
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
