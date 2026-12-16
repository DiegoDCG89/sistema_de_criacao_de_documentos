// Funções puras do PCPD (datas, diárias, valores)
const U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

function ate999(n) {
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100), r = n % 100, p = [];
  if (c) p.push(C[c]);
  if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : ''));
  return p.join(' e ');
}

function inteiroExtenso(n) {
  if (n === 0) return 'zero';
  const partes = [];
  const mi = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), resto = n % 1000;
  if (mi) partes.push(mi === 1 ? 'um milhão' : `${ate999(mi)} milhões`);
  if (mil) partes.push(mil === 1 ? 'mil' : `${ate999(mil)} mil`);
  if (resto) partes.push(ate999(resto));
  return partes.reduce((txt, parte, i) => {
    if (i === 0) return parte;
    const ultimo = i === partes.length - 1;
    const liga = ultimo && (resto < 100 || resto % 100 === 0 || (!resto && true)) ? ' e ' : ' ';
    return txt + liga + parte;
  }, '');
}

/** "1.234,56" -> 1234.56 (NaN se vazio/inválido) */
export function lerValor(texto) {
  const t = String(texto || '').replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

/** 1234.5 -> "mil duzentos e trinta e quatro reais e cinquenta centavos" */
export function valorPorExtenso(valor) {
  if (!(valor >= 0)) return '';
  const total = Math.round(valor * 100), reais = Math.floor(total / 100), cent = total % 100;
  const partes = [];
  if (reais) partes.push(`${inteiroExtenso(reais)} ${reais === 1 ? 'real' : (reais % 1e6 === 0 ? 'de reais' : 'reais')}`);
  if (cent) partes.push(`${inteiroExtenso(cent)} ${cent === 1 ? 'centavo' : 'centavos'}`);
  return partes.join(' e ') || 'zero real';
}

/** Máscara de moeda: "123456" -> "1.234,56" */
export function mascaraValor(v) {
  const d = String(v).replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 11);
  if (!d) return '';
  const c = d.padStart(3, '0');
  return `${c.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${c.slice(-2)}`;
}

/** Dias de afastamento (inclusive) e diárias (o dia do retorno vale meia diária). */
export function calcularDiarias(idaISO, voltaISO) {
  const ms = Date.parse(voltaISO + 'T00:00:00Z') - Date.parse(idaISO + 'T00:00:00Z');
  const dias = Math.round(ms / 86400000) + 1;
  if (!(dias >= 1)) return { dias: '', diarias: '' };
  return { dias: String(dias), diarias: String(dias - 0.5).replace('.', ',') };
}

/** Marca "X" na opção escolhida e deixa as demais em branco */
export const marcar = (escolhido, opcao) => (escolhido === opcao ? 'X' : ' ');

// ---------- Valor das diárias ----------
// Colunas: Brasília/Manaus/Rio de Janeiro/São Paulo | demais capitais | demais deslocamentos
export const TABELA_DIARIAS = {
  OFICIAL_SUPERIOR: { MANAUS_RJ_SP: 510, CAPITAIS: 450, DEMAIS: 395 }, // Ten Cel, Maj, Cel
  OFICIAL_SUBALTERNO: { MANAUS_RJ_SP: 425, CAPITAIS: 380, DEMAIS: 335 }, // Cap, Ten
  PRACA_ESPECIAL_SGT: { MANAUS_RJ_SP: 425, CAPITAIS: 380, DEMAIS: 335 }, // Asp, S Ten, Sgt
  CABO_SOLDADO: { MANAUS_RJ_SP: 355, CAPITAIS: 315, DEMAIS: 280 } // Cb, Sd
};

export function grupoPosto(posto) {
  const p = String(posto || '').trim();
  if (/^(Cel|Ten Cel|Maj)$/i.test(p)) return 'OFICIAL_SUPERIOR';
  if (/^(Cap|1º Ten|2º Ten)$/i.test(p)) return 'OFICIAL_SUBALTERNO';
  if (/^(Asp|S Ten|[123]º Sgt)$/i.test(p)) return 'PRACA_ESPECIAL_SGT';
  if (/^(Cb|Sd)/i.test(p)) return 'CABO_SOLDADO';
  return '';
}

export const AUXILIO_VEICULO_PROPRIO = 95;

/**
 * Valor das diárias: (dias - 0,5) × valor da diária da tabela.
 * - Alojado sem ônus (SIM): perde o valor das diárias (R$ 0,00).
 * - Alojado em parte da viagem: não há como calcular; devolve { parcial: true } com o valor integral como referência.
 * - Veículo próprio: soma R$ 95,00 ao total a receber.
 * Retorna null se faltar dado ou se o posto não tiver tabela.
 */
export function calcularValorDiarias(posto, localidade, dias, { alojado = '', veiculo = '' } = {}) {
  const diaria = TABELA_DIARIAS[grupoPosto(posto)]?.[localidade], n = Number(dias);
  if (!diaria || !(n >= 1)) return null;
  const integral = Math.round(((n * 2 - 1) * diaria * 100) / 2) / 100;
  const adicional = veiculo === 'PROPRIO' ? AUXILIO_VEICULO_PROPRIO : 0;
  const diariasTotal = alojado === 'SIM' ? 0 : integral;
  return { diaria, diarias: n - 0.5, integral, diariasTotal, adicional, total: diariasTotal + adicional, parcial: alojado === 'PARTE', alojado: alojado === 'SIM' };
}

// ---------- Localidade sugerida a partir do destino ----------
const CAPITAIS = { AC: 'rio branco', AL: 'maceio', AP: 'macapa', AM: 'manaus', BA: 'salvador', CE: 'fortaleza', DF: 'brasilia', ES: 'vitoria', GO: 'goiania', MA: 'sao luis', MT: 'cuiaba', MS: 'campo grande', MG: 'belo horizonte', PA: 'belem', PB: 'joao pessoa', PR: 'curitiba', PE: 'recife', PI: 'teresina', RJ: 'rio de janeiro', RN: 'natal', RS: 'porto alegre', RO: 'porto velho', RR: 'boa vista', SC: 'florianopolis', SP: 'sao paulo', SE: 'aracaju', TO: 'palmas' };
const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function localidadeSugerida(cidade, uf) {
  if (!cidade || !uf) return '';
  if (norm(cidade) !== CAPITAIS[uf]) return 'DEMAIS';
  return ['DF', 'AM', 'RJ', 'SP'].includes(uf) ? 'MANAUS_RJ_SP' : 'CAPITAIS';
}
