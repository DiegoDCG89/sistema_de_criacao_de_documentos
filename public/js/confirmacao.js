// Tela de conferência: resume os dados digitados e pede confirmação antes de gerar os documentos.
const limpa = t => (t || '').replace(/\s+/g, ' ').replace(/\*/g, '').trim();

function coletarLinhas(form) {
  const linhas = [];
  form.querySelectorAll('input, select, textarea').forEach(el => {
    if (['button', 'submit', 'hidden', 'file'].includes(el.type) || el.offsetParent === null) return;
    if ((el.type === 'radio' || el.type === 'checkbox') && !el.checked) return;
    let rotulo, valor;
    if (el.type === 'radio') {
      rotulo = limpa(el.closest('div')?.previousElementSibling?.textContent) || 'Opção';
      valor = limpa(el.labels?.[0]?.textContent);
    } else if (el.type === 'checkbox') {
      rotulo = limpa(el.labels?.[0]?.textContent); valor = 'Sim';
    } else {
      rotulo = limpa(el.labels?.[0]?.textContent || el.parentElement?.querySelector('label')?.textContent || el.placeholder);
      valor = el.tagName === 'SELECT' ? limpa(el.selectedOptions[0]?.textContent) : el.value.trim();
      if (el.type === 'date') valor = valor.split('-').reverse().join('/');
    }
    if (rotulo && valor) linhas.push([rotulo, valor]);
  });
  return linhas;
}

function abrirConferencia(form, aoConfirmar) {
  const fundo = document.createElement('div');
  fundo.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
  const cartao = document.createElement('div');
  cartao.style.cssText = 'background:#fff;border-radius:16px;max-width:560px;width:100%;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 20px 50px rgba(0,0,0,.35)';
  cartao.setAttribute('role', 'dialog');

  const titulo = document.createElement('div');
  titulo.style.cssText = 'padding:20px 24px 8px';
  titulo.innerHTML = '<h3 style="font-size:18px;font-weight:700;margin:0">Confira seus dados</h3><p style="font-size:13px;color:#57534e;margin:6px 0 0">Depois de confirmar, os documentos serão gerados e enviados. Verifique com atenção.</p>';

  const lista = document.createElement('dl');
  lista.style.cssText = 'padding:8px 24px;overflow:auto;margin:0;font-size:13px';
  coletarLinhas(form).forEach(([r, v]) => {
    const linha = document.createElement('div');
    linha.style.cssText = 'display:flex;gap:12px;padding:6px 0;border-bottom:1px solid #e7e5e4';
    const dt = document.createElement('dt'); dt.style.cssText = 'flex:0 0 40%;color:#57534e'; dt.textContent = r;
    const dd = document.createElement('dd'); dd.style.cssText = 'margin:0;font-weight:600;word-break:break-word'; dd.textContent = v;
    linha.append(dt, dd); lista.append(linha);
  });

  const botoes = document.createElement('div');
  botoes.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;padding:16px 24px;border-top:1px solid #e7e5e4';
  const voltar = document.createElement('button');
  voltar.type = 'button'; voltar.textContent = 'Voltar e corrigir';
  voltar.style.cssText = 'padding:10px 16px;border:1px solid #a8a29e;border-radius:8px;background:#fff;font-weight:600;cursor:pointer';
  const ok = document.createElement('button');
  ok.type = 'button'; ok.textContent = 'Confirmar e gerar';
  ok.style.cssText = 'padding:10px 16px;border:0;border-radius:8px;background:#3f4d2a;color:#fff;font-weight:700;cursor:pointer';
  botoes.append(voltar, ok);

  const fechar = () => { document.removeEventListener('keydown', tecla); fundo.remove(); };
  const tecla = e => { if (e.key === 'Escape') fechar(); };
  voltar.onclick = fechar;
  ok.onclick = () => { fechar(); aoConfirmar(); };
  document.addEventListener('keydown', tecla);
  cartao.append(titulo, lista, botoes); fundo.append(cartao); document.body.append(fundo);
  ok.focus();
}

['form-movimentacao', 'form-cursos', 'form-bagagem', 'form-pcpd', 'form-relatorio'].forEach(id => {
  const form = document.getElementById(id);
  if (!form) return;
  // Captura: roda antes do gerador; só deixa passar quando o usuário confirma.
  form.addEventListener('submit', e => {
    if (form.dataset.confirmado === '1') { form.dataset.confirmado = '0'; return; }
    e.preventDefault(); e.stopImmediatePropagation();
    abrirConferencia(form, () => { form.dataset.confirmado = '1'; form.requestSubmit(); });
  }, true);
});
