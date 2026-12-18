// public/js/utils.js

/**
 * Aplica máscara de CPF: 000.000.000-00
 */
export function mascaraCPF(v) {
  return v.replace(/\D/g, '')
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
          .slice(0, 14);
}

/**
 * Aplica máscara de Identidade Militar: 000000000-0
 */
export function mascaraIdt(v) {
  return v.replace(/\D/g, '')
          .replace(/(\d+)(\d)$/, '$1-$2');
}

/**
 * Aplica máscara de Prec CP: 000.000.000
 */
export function mascaraPrecCP(v) {
  return v.replace(/\D/g, '')
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d{1,3})$/, '$1.$2')
          .slice(0, 11);
}

/**
 * Aplica máscara de Telefone: (00) 00000-0000 ou (00) 0000-0000
 */
export function mascaraTelefone(v) {
  let r = v.replace(/\D/g, '');
  if (r.length > 10) {
    r = r.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
  } else if (r.length > 6) {
    r = r.replace(/^(\d{2})(\d{4})(\d{0,4})$/, '($1) $2-$3');
  } else if (r.length > 2) {
    r = r.replace(/^(\d{2})(\d{0,5})$/, '($1) $2');
  }
  return r.slice(0, 15);
}

/**
 * Aplica máscara de Data: DD/MM/AAAA
 */
export function mascaraData(v) {
  return v.replace(/\D/g, '')
          .replace(/(\d{2})(\d)/, '$1/$2')
          .replace(/(\d{2})(\d)/, '$1/$2')
          .slice(0, 10);
}

/**
 * Retorna a data atual no formato militar extenso
 * Ex: 11 de agosto de 2025
 */
export function obterDataExtenso() {
  const meses = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
  ];
  const d = new Date();
  return `${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
}


/**
 * Remove acentos e caracteres inválidos para nome de arquivo.
 * Ex: "1º Sgt" -> "1o_Sgt"; "JOÃO DA SILVA" -> "JOAO_DA_SILVA"
 */
export function nomeSeguro(texto) {
  return String(texto || '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Padrão único de nome dos documentos gerados:
 *   TIPO_FLUXO[_COMPLEMENTO]_POSTO_NOME.docx
 * tipo: DIEX | DIEX_SPED | NOTA_BAR | ORD_PAGTO
 * fluxo: CURSO | MOVIMENTACAO | BAGAGEM
 */
export function nomeArquivoDoc(tipo, fluxo, posto, nome, complemento = false) {
  return [tipo, fluxo, complemento ? 'COMPLEMENTO' : '', nomeSeguro(posto), nomeSeguro(nome)]
    .filter(Boolean).join('_') + '.docx';
}

const MESES_ABREV = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

/**
 * Formato militar de data: DD MÊS AA  (ex.: 07 OUT 26).
 * Aceita Date, "dd/mm/aaaa", "dd/mm/aa" ou "aaaa-mm-dd". Valor vazio/inválido volta como veio.
 */
export function formatarDataMilitar(valor) {
  if (!valor) return '';
  let d, m, a;
  if (valor instanceof Date) {
    d = valor.getDate(); m = valor.getMonth() + 1; a = valor.getFullYear();
  } else {
    const br = String(valor).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    const iso = String(valor).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (br) { d = +br[1]; m = +br[2]; a = +br[3]; }
    else if (iso) { a = +iso[1]; m = +iso[2]; d = +iso[3]; }
    else return String(valor);
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return String(valor);
  return `${String(d).padStart(2, '0')} ${MESES_ABREV[m - 1]} ${String(a % 100).padStart(2, '0')}`;
}

/** Data de hoje no formato militar. Ex: 07 OUT 26 */
/** Data do cabeçalho dos documentos: dd MÊS aaaa (ex.: 16 DEZ 2026) */
export function dataCabecalho(data = new Date()) {
  return `${String(data.getDate()).padStart(2, '0')} ${MESES_ABREV[data.getMonth()]} ${data.getFullYear()}`;
}
/** Data de hoje nos documentos gerados: dd MÊS aaaa (ex.: 16 DEZ 2026) */
export function dataAtualMilitar() {
  return dataCabecalho();
}

/** Mês/ano de hoje no formato militar. Ex: OUT 26 */
export function mesAnoAtualMilitar() {
  const h = new Date();
  return `${MESES_ABREV[h.getMonth()]} ${String(h.getFullYear() % 100).padStart(2, '0')}`;
}

/**
 * Gera um .docx a partir de um template usando Docxtemplater (PizZip e docxtemplater
 * precisam estar carregados na página). Campos sem valor saem vazios, nunca "undefined".
 */
export async function renderizarDocx(caminhoTemplate, dadosPayload) {
  const res = await fetch(caminhoTemplate);
  if (!res.ok) throw new Error(`Template não encontrado: ${caminhoTemplate}`);
  const buffer = await res.arrayBuffer();
  let doc;
  try {
    const zip = new window.PizZip(buffer);
    doc = new window.docxtemplater(zip, { paragraphLoop: true, linebreaks: true, nullGetter: () => '' });
    doc.render(dadosPayload);
  } catch (erro) {
    const detalhes = erro.properties?.errors?.map(e => e.properties?.explanation).filter(Boolean).join(' | ');
    throw new Error(`Falha ao gerar ${caminhoTemplate}: ${detalhes || erro.message}`);
  }
  return doc.getZip().generate({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

const paraBase64 = blob => new Promise((ok, erro) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1]);
  r.onerror = () => erro(new Error('Falha ao ler o arquivo.'));
  r.readAsDataURL(blob);
});

/**
 * Envia todos os documentos ao Drive. Só retorna se TODOS forem confirmados.
 * Arquivo com o mesmo nome na pasta é atualizado, não duplicado.
 */
export async function enviarAoDrive(documentos, pasta) {
  for (const { nome, blob } of documentos) {
    let res;
    try {
      res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: nome, folder: pasta, data: await paraBase64(blob) })
      });
    } catch (e) {
      throw new Error(`Sem conexão com o servidor ao enviar ${nome} (${e.message}).`);
    }
    if (!res.ok) {
      const motivo = (await res.json().catch(() => ({}))).error || `HTTP ${res.status}`;
      throw new Error(`O Google Drive não confirmou o arquivo ${nome}: ${motivo}`);
    }
  }
}

/** Baixa o documento no computador do usuário. */
export function baixarArquivo({ nome, blob }) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/**
 * Gera o PDF do aviso de conclusão (o mesmo conteúdo do modal) para ser salvo no Drive.
 * Lê a lista de anexos diretamente do #modal-sucesso da página.
 */
export function gerarAvisoPdf({ titulo, posto, nomeCompleto, nome }) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
  doc.text('SOLICITAÇÃO GERADA', 105, 22, { align: 'center' });
  doc.setFontSize(11);
  doc.text(titulo.toUpperCase(), 105, 30, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.text(`Militar: ${posto} ${nomeCompleto}`, 20, 44);
  doc.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, 20, 51);
  doc.text('Os documentos foram gerados e enviados para o servidor.', 20, 62);

  doc.setFont('helvetica', 'bold'); doc.setTextColor(185, 28, 28);
  doc.text('O MILITAR DEVERÁ COMPARECER À DIVISÃO ADMINISTRATIVA', 105, 76, { align: 'center' });
  doc.text('PARA ASSINATURA E ENTREGA DE DOCUMENTOS', 105, 82, { align: 'center' });
  doc.setTextColor(0, 0, 0);
  doc.text('DOCUMENTOS NECESSÁRIOS:', 20, 96);
  doc.setFont('helvetica', 'normal');
  let y = 104;
  document.querySelectorAll('#modal-sucesso li').forEach(li => {
    const linhas = doc.splitTextToSize(`[   ] ${li.textContent.trim()}`, 165);
    doc.text(linhas, 20, y);
    y += linhas.length * 6;
  });
  return { nome, blob: doc.output('blob') };
}

// ---------- Dependentes (usado por Cursos, Movimentação e Bagagem) ----------
/** Acrescenta uma linha de dependente em #lista-dependentes. */
export function adicionarLinhaDependente() {
  const listaDep = document.getElementById('lista-dependentes');
  if (!listaDep) return;
  const divLinha = document.createElement('div');
  divLinha.className = 'grid grid-cols-1 sm:grid-cols-5 gap-3 p-3 bg-stone-50 rounded-lg border border-stone-200 relative item-dependente items-end';
  divLinha.innerHTML = `
    <div class="sm:col-span-3">
      <label class="block text-[11px] font-semibold text-stone-600 mb-1">Nome Completo *</label>
      <input type="text" class="dep-nome w-full border border-stone-300 rounded px-2 py-1.5 text-xs uppercase" required>
    </div>
    <div class="sm:col-span-2 flex items-end gap-2">
      <div class="flex-grow">
        <label class="block text-[11px] font-semibold text-stone-600 mb-1">Grau de Parentesco *</label>
        <select class="dep-parentesco w-full border border-stone-300 rounded px-2 py-1.5 text-xs bg-white" required>
          <option value="">Selecione...</option>
          <option value="Esposa / Cônjuge">Esposa / Cônjuge</option>
          <option value="Companheira(o)">Companheira(o)</option>
          <option value="Filho(a)">Filho(a)</option>
          <option value="Enteado(a)">Enteado(a)</option>
          <option value="Pai / Mãe">Pai / Mãe</option>
          <option value="Menor sob Guarda">Menor sob Guarda</option>
          <option value="Outro">Outro</option>
        </select>
      </div>
      <button type="button" class="btn-remover-dep px-3 py-1.5 bg-red-100 text-red-700 font-bold rounded border text-xs">✕</button>
    </div>
  `;
  divLinha.querySelector('.btn-remover-dep').addEventListener('click', () => divLinha.remove());
  listaDep.appendChild(divLinha);
}

/** Lê os dependentes preenchidos (vazio se "Possui dependentes" não estiver em SIM). */
export function coletarDependentes() {
  const radioSim = document.getElementById('opt_dep_sim');
  if (!radioSim || !radioSim.checked) return [];
  const dependentes = [];
  document.querySelectorAll('.item-dependente').forEach((el) => {
    const nome = el.querySelector('.dep-nome')?.value.trim().toUpperCase() || '';
    const parentesco = el.querySelector('.dep-parentesco')?.value.trim() || '';
    if (nome && parentesco) dependentes.push({ NOME: nome, PARENTESCO: parentesco });
  });
  return dependentes;
}
