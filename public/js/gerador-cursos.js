import { adicionarLinhaDependente, baixarArquivo, coletarDependentes, dataAtualMilitar, enviarAoDrive, formatarDataMilitar, gerarAvisoPdf, mascaraCPF, mascaraIdt, mascaraPrecCP, mascaraTelefone, mesAnoAtualMilitar, nomeArquivoDoc, renderizarDocx } from './utils.js';
// =========================================================================
// SisDoc - Gerador de Cursos e Estágios (Normal e Complemento)
// =========================================================================

document.addEventListener('DOMContentLoaded', () => {
  const btnAddDep = document.getElementById('btn-add-dep');
  if (btnAddDep) btnAddDep.addEventListener('click', adicionarLinhaDependente);
  const form = document.getElementById('form-cursos');
  if (form) form.addEventListener('submit', processarEnvioCursos);

  const campoCpf = document.getElementById('cpf');
  if (campoCpf) campoCpf.addEventListener('input', e => e.target.value = mascaraCPF(e.target.value));
  const campoIdt = document.getElementById('idt');
  if (campoIdt) campoIdt.addEventListener('input', e => e.target.value = mascaraIdt(e.target.value));
  const campoPreccp = document.getElementById('preccp');
  if (campoPreccp) campoPreccp.addEventListener('input', e => e.target.value = mascaraPrecCP(e.target.value));
  const campoTelefone = document.getElementById('telefone');
  if (campoTelefone) campoTelefone.addEventListener('input', e => e.target.value = mascaraTelefone(e.target.value));
});

async function processarEnvioCursos(e) {
  e.preventDefault();
  const btnSubmit = document.getElementById('btn-submit');
  const textoOriginal = btnSubmit.innerHTML;

  try {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<span class="animate-pulse">Gerando documentos...</span>`;

    const getVal = (id) => document.getElementById(id)?.value.trim() || '';
    const isComplemento = document.getElementById('chk_is_complemento')?.checked;

    const dependentes = coletarDependentes();
    const payload = {
      DATA_ATUAL: dataAtualMilitar(),
      MES_ANO: mesAnoAtualMilitar(),
      POSTO_GRAD: getVal('posto'),
      NOME_COMPLETO: getVal('nome').toUpperCase(),
      CPF: getVal('cpf'),
      IDENTIDADE: getVal('idt'),
      PREC_CP: getVal('preccp'),
      TELEFONE: getVal('telefone'),
      NOME_CURSO: getVal('curso').toUpperCase(),
      OM_REALIZACAO: getVal('omCurso').toUpperCase(),
      GUARNICAO: getVal('guarnicaoCurso').toUpperCase(),
      ADT_DCEM: getVal('adtDcem'),
      DATA_DESLIGAMENTO: formatarDataMilitar(getVal('dataDesligamento')),
      BANCO: getVal('banco'),
      AGENCIA: getVal('agencia'),
      CONTA_CORRENTE: getVal('conta'),
      MOTIVO: getVal('motivo_complemento').toUpperCase(),
      TEM_DEPENDENTES: dependentes.length > 0,
      DEPENDENTES: dependentes
    };

    const pastaDestinoDrive = `Curso_${payload.NOME_COMPLETO.replace(/\s+/g, '_')}`;

    // Definição dos templates de acordo com a opção Complemento
    const tplDiex = isComplemento ? '/templates/diex_curso_complemento.docx' : '/templates/diex_curso.docx';
    const tplBar = isComplemento ? '/templates/nota_bar_curso_complemento.docx' : '/templates/nota_bar_curso.docx';
    const tplOrd = isComplemento ? '/templates/ord_pagto_curso_complemento.docx' : '/templates/ord_pagto_curso.docx';
    const nomeDoc = (tipo) => nomeArquivoDoc(tipo, 'CURSO', payload.POSTO_GRAD, payload.NOME_COMPLETO, isComplemento);

    const blobDiex = await renderizarDocx(tplDiex, payload);
    const nomeArquivoDiex = nomeDoc('DIEX');
    
    btnSubmit.innerHTML = `<span class="animate-pulse">Enviando para o Drive...</span>`;
    const documentos = [
      { nome: nomeArquivoDiex, blob: blobDiex },
      { nome: nomeDoc('NOTA_BAR'), blob: await renderizarDocx(tplBar, payload) },
      { nome: nomeDoc('ORD_PAGTO'), blob: await renderizarDocx(tplOrd, payload) },
      gerarAvisoPdf({ titulo: 'Opção de Curso/Estágio', posto: payload.POSTO_GRAD, nomeCompleto: payload.NOME_COMPLETO,
        nome: nomeDoc('AVISO_CONCLUSAO').replace(/\.docx$/, '.pdf') })
    ];
    await enviarAoDrive(documentos, pastaDestinoDrive, payload.CPF);
    baixarArquivo(documentos[0]);

    const modalSucesso = document.getElementById('modal-sucesso');
    if (modalSucesso) {
      modalSucesso.classList.remove('hidden');
      if (window.lucide) lucide.createIcons();
    } else {
      alert("Documentos de Curso gerados e enviados para o Google Drive com sucesso!");
    }
  } catch (err) {
    alert(`Erro: ${err.message}`);
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = textoOriginal;
  }
}
