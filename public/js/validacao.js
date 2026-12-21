// Máscaras e validação (regex) de todos os formulários
import { mascaraCPF, mascaraIdt, mascaraPrecCP, mascaraTelefone, mascaraData } from './utils.js';

const dv = (c, n) => { let s = 0; for (let i = 0; i < n; i++) s += c[i] * (n + 1 - i); return (s * 10) % 11 % 10; };
const cpfOk = v => { const c = v.replace(/\D/g, ''); return !/^(\d)\1+$/.test(c) && dv(c, 9) == c[9] && dv(c, 10) == c[10]; };
const dataOk = v => { const [d, m, a] = v.split('/').map(Number); const x = new Date(a, m - 1, d); return x.getDate() === d && x.getMonth() === m - 1; };
const traco = max => v => { const c = v.toUpperCase().replace(/[^0-9X]/g, '').slice(0, max); return c.length > 4 ? `${c.slice(0, -1)}-${c.slice(-1)}` : c; };
const placa = v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7).replace(/^([A-Z]{3})(\d)/, '$1-$2');
const anos = v => v.replace(/\D/g, '').slice(0, 8).replace(/^(\d{4})(\d)/, '$1/$2');

// id: [máscara, regex, mensagem, verificação extra]
const regras = {
  nome: [null, /^[A-Za-zÀ-ÿ'’.-]+( +[A-Za-zÀ-ÿ'’.-]+)+$/, 'Informe o nome completo, só com letras.'],
  cpf: [mascaraCPF, /^\d{3}\.\d{3}\.\d{3}-\d{2}$/, 'CPF inválido.', cpfOk],
  idt: [v => mascaraIdt(v.replace(/\D/g, '').slice(0, 10)), /^\d{9}-\d$/, 'Identidade: 000000000-0'],
  preccp: [mascaraPrecCP, /^\d{3}\.\d{3}\.\d{3}$/, 'Prec CP: 000.000.000'],
  telefone: [mascaraTelefone, /^\(\d{2}\) \d{4,5}-\d{4}$/, 'Telefone: (00) 00000-0000'],
  banco: [null, /^[A-Za-zÀ-ÿ0-9 .-]{2,40}$/, 'Informe o nome ou código do banco.'],
  agencia: [v => { const c = v.toUpperCase().replace(/[^0-9X]/g, '').slice(0, 5); return c.length === 5 ? `${c.slice(0, 4)}-${c[4]}` : c; }, /^\d{3,4}(-[\dX])?$/, 'Agência: 0000 ou 0000-0'],
  conta: [traco(14), /^\d{4,13}-[\dX]$/, 'Conta com dígito: 00000-0'],
  auto_placa: [placa, /^[A-Z]{3}-?\d[A-Z0-9]\d{2}$/, 'Placa: ABC-1234 ou ABC-1D23'],
  auto_ano: [anos, /^(19|20)\d{2}\/(19|20)\d{2}$/, 'Ano: 2020/2021'],
  dataOcupacao: [mascaraData, /^\d{2}\/\d{2}\/\d{4}$/, 'Data inválida (dd/mm/aaaa).', dataOk]
};
regras.nomeMilitar = regras.nome;
regras.nomeMae = regras.nome;
regras.numPcpd = [v => v.replace(/[^\d/]/g, '').slice(0, 9), /^\d{1,4}\/\d{4}$/, 'Número da PCPD: 57/2026'];
regras.agenciaPcpd = [v => v.replace(/\D/g, '').slice(0, 5), /^\d{5}$/, 'Agência com 5 dígitos, sem o dígito verificador.'];
regras.numeroPcpd = [v => v.replace(/[^\d/]/g, '').slice(0, 7), /^\d{1,4}\/\d{2}$/, 'Número do PCPD: 012/26'];
regras.email = [v => v.replace(/\s/g, ''), /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i, 'E-mail inválido.'];
regras.moto_placa = regras.auto_placa;
regras.moto_ano = regras.auto_ano;

function validar(el) {
  const [, re, msg, extra] = regras[el.id];
  const v = el.value.trim();
  const visivel = el.offsetParent !== null;
  el.setCustomValidity(!visivel || !v || (re.test(v.toUpperCase()) && (!extra || extra(v))) ? '' : msg);
}

for (const [id, [mascara]] of Object.entries(regras)) {
  const el = document.getElementById(id);
  if (!el) continue;
  el.addEventListener('input', () => { if (mascara) el.value = mascara(el.value); validar(el); });
}

// Revalida antes do envio; dados de veículo são obrigatórios só quando o veículo está marcado
document.querySelector('[type="submit"]')?.addEventListener('click', () => {
  document.querySelectorAll('[id^="auto_"], [id^="moto_"]').forEach(el => { el.required = el.offsetParent !== null; });
  Object.keys(regras).forEach(id => { const el = document.getElementById(id); if (el) validar(el); });
});
