import { adicionarLinhaDependente, baixarArquivo, coletarDependentes, dataAtualMilitar, dataCabecalho, enviarAoDrive, formatarDataMilitar, gerarAvisoPdf, nomeArquivoDoc, renderizarDocx } from './utils.js';
// =========================================================================
// SisDoc - Gerador de Movimentação (Normal e Complemento)
// =========================================================================

document.addEventListener('DOMContentLoaded', () => {
  const btnAddDep = document.getElementById('btn-add-dep');
  if (btnAddDep) btnAddDep.addEventListener('click', adicionarLinhaDependente);
  const form = document.getElementById('form-movimentacao');
  if (form) form.addEventListener('submit', processarEnvioMovimentacao);
});

// Renderizador com tratamento de erro nativo do Docxtemplater
async function processarEnvioMovimentacao(e) {
  e.preventDefault();
  const btnSubmit = document.getElementById('btn-submit');
  const textoOriginal = btnSubmit.innerHTML;

  try {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<span class="animate-pulse">Gerando documentos...</span>`;

    const getVal = (id) => document.getElementById(id)?.value.trim() || '';
    const isChecked = (id) => document.getElementById(id)?.checked;
    const marcar = (cond) => ({ SIM: cond ? 'X' : ' ', NAO: !cond ? 'X' : ' ' });

    const isComplemento = isChecked('chk_is_complemento');
    const possuiDep = isChecked('opt_dep_sim');
    const dependentesAcompanham = isChecked('opt_acomp_sim');
    const dependentes = possuiDep ? coletarDependentes() : [];

    const optAuto = isChecked('chk_auto');
    const optMoto = isChecked('chk_moto');

    const payload = {
      DATA_ATUAL: dataCabecalho(),
      POSTO_GRAD: getVal('posto'),
      NOME_COMPLETO: getVal('nome').toUpperCase(),
      CPF: getVal('cpf'),
      IDENTIDADE: getVal('idt'),
      PREC_CP: getVal('preccp'),
      TELEFONE: getVal('telefone'),
      
      OM_DESTINO: getVal('omDestino').toUpperCase(),
      OM_ORIGEM: '5º BIAmv',
      GUARNICAO: getVal('guarnicao').toUpperCase(),
      ADT_DCEM: getVal('adtDcem'),
      CIDADE_RESIDE: getVal('cidadeReside').toUpperCase(),
      CIDADE_DESTINO: getVal('cidadeDestino').toUpperCase(),
      DATA_DESLIGAMENTO: formatarDataMilitar(getVal('dataDesligamento')),
      MOTIVO: getVal('motivo_complemento').toUpperCase(),

      BANCO: getVal('banco'),
      AGENCIA: getVal('agencia'),
      CONTA_CORRENTE: getVal('conta'),

      ...marcar(optAuto), ...{AUTO_SIM: marcar(optAuto).SIM, AUTO_NAO: marcar(optAuto).NAO},
      ...marcar(optMoto), ...{MOTO_SIM: marcar(optMoto).SIM, MOTO_NAO: marcar(optMoto).NAO},
      ...marcar(isChecked('chk_bagagem')), ...{BAG_SIM: marcar(isChecked('chk_bagagem')).SIM, BAG_NAO: marcar(isChecked('chk_bagagem')).NAO},
      ...marcar(isChecked('chk_passagens')), ...{PASS_SIM: marcar(isChecked('chk_passagens')).SIM, PASS_NAO: marcar(isChecked('chk_passagens')).NAO},
      ...marcar(isChecked('chk_ajuda')), ...{AJUDA_SIM: marcar(isChecked('chk_ajuda')).SIM, AJUDA_NAO: marcar(isChecked('chk_ajuda')).NAO},

      MARC_DEP_SIM: possuiDep ? 'X' : ' ',
      MARC_DEP_NAO: !possuiDep ? 'X' : ' ',
      POSSUI_DEP: possuiDep,
      NAO_HA_ACOMP: possuiDep && !(dependentesAcompanham && dependentes.length > 0),
      MARC_ACOMP_SIM: (possuiDep && dependentesAcompanham) ? 'X' : ' ',
      MARC_ACOMP_NAO: (possuiDep && !dependentesAcompanham) ? 'X' : ' ',
      TEM_DEPENDENTES: possuiDep && dependentesAcompanham && dependentes.length > 0,
      DEPENDENTES: dependentes,

      TEM_VEICULO: Boolean(optAuto || optMoto),
      TEM_AUTO: Boolean(optAuto),
      TEM_MOTO: Boolean(optMoto),
      AUTO_MODELO: optAuto ? getVal('auto_modelo') : '-', AUTO_COR: optAuto ? getVal('auto_cor') : '-',
      AUTO_PLACA: optAuto ? getVal('auto_placa') : '-', AUTO_ANO: optAuto ? getVal('auto_ano') : '-',
      MOTO_MODELO: optMoto ? getVal('moto_modelo') : '-', MOTO_COR: optMoto ? getVal('moto_cor') : '-',
      MOTO_PLACA: optMoto ? getVal('moto_placa') : '-', MOTO_ANO: optMoto ? getVal('moto_ano') : '-'
    };

    if (!payload.POSTO_GRAD || !payload.NOME_COMPLETO) {
      throw new Error("Por favor, preencha pelo menos o Posto/Graduação e o Nome Completo.");
    }

    const pastaDestinoDrive = `Movimentacao_${payload.NOME_COMPLETO.replace(/\s+/g, '_')}`;

    // Nomes Exatos conforme a Imagem
    const tplDiex = isComplemento ? '/templates/diex_movimentacao_complemento.docx' : '/templates/diex_movimentacao.docx';
    const tplBar = isComplemento ? '/templates/nota_bar_movimentacao_complemento.docx' : '/templates/nota_bar_movimentacao.docx';
    const tplOrd = isComplemento ? '/templates/ord_pagto_movimentacao_complemento.docx' : '/templates/ord_pagto_movimentacao.docx';
    const nomeDoc = (tipo) => nomeArquivoDoc(tipo, 'MOVIMENTACAO', payload.POSTO_GRAD, payload.NOME_COMPLETO, isComplemento);

    const blobDiex = await renderizarDocx(tplDiex, payload);
    const nomeArquivoDiex = nomeDoc('DIEX');
    
    btnSubmit.innerHTML = `<span class="animate-pulse">Enviando para o Drive...</span>`;
    const documentos = [
      { nome: nomeArquivoDiex, blob: blobDiex },
      { nome: nomeDoc('NOTA_BAR'), blob: await renderizarDocx(tplBar, payload) },
      { nome: nomeDoc('ORD_PAGTO'), blob: await renderizarDocx(tplOrd, payload) },
      gerarAvisoPdf({ titulo: 'Movimentação', posto: payload.POSTO_GRAD, nomeCompleto: payload.NOME_COMPLETO,
        nome: nomeDoc('AVISO_CONCLUSAO').replace(/\.docx$/, '.pdf') })
    ];
    await enviarAoDrive(documentos, pastaDestinoDrive);
    baixarArquivo(documentos[0]);

    // Modal de confirmação
    const modalSucesso = document.getElementById('modal-sucesso');
    if (modalSucesso) {
      modalSucesso.classList.remove('hidden');
    } else {
      alert("Documentos de Movimentação gerados e enviados para o Google Drive!");
    }

  } catch (err) {
    alert(`Erro na geração: ${err.message}`);
    console.error(err);
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = textoOriginal;
    }
  }
}
