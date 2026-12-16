// SisDoc — API (Express). Roda localmente (npm start) e como função serverless na Vercel.
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
const { auth, drive: criarDrive } = require('@googleapis/drive');

const app = express();
const PORT = process.env.PORT || 3000;
const TAMANHO_MAX_ARQUIVO = 4 * 1024 * 1024; // a Vercel limita o corpo da requisição a ~4,5 MB

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' });
  next();
});
app.use(express.json({ limit: '6mb' })); // arquivo em base64 ocupa ~33% a mais

// Limite de requisições por IP (em memória; na Vercel vale por instância)
function limitar(max, janelaMs) {
  const hits = new Map();
  return (req, res, next) => {
    const agora = Date.now();
    const lista = (hits.get(req.ip) || []).filter(t => agora - t < janelaMs);
    if (lista.length >= max) return res.status(429).json({ error: 'Muitas requisições. Aguarde alguns minutos.' });
    lista.push(agora); hits.set(req.ip, lista);
    if (hits.size > 5000) hits.clear();
    next();
  };
}

// Localmente o Express serve a pasta public; na Vercel ela é servida pela plataforma.
app.use(express.static(path.join(__dirname, '..', 'public')));

// ---------- Google Drive (OAuth 2.0) ----------
const PARENT_FOLDER_ID = process.env.PARENT_FOLDER_ID || '1aRQ3voavqDnmvY3TVeTF81X3QwxAByB7';
if (!process.env.PARENT_FOLDER_ID) console.warn('Aviso: PARENT_FOLDER_ID não definido; usando a pasta padrão do código.');

let drive;
try {
  const oauth2 = new auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, 'https://developers.google.com/oauthplayground');
  oauth2.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  drive = criarDrive({ version: 'v3', auth: oauth2 });
} catch (error) {
  console.error('Erro ao inicializar Google Drive OAuth:', error.message);
}

const TIPOS = {
  '.docx': { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', magic: 'PK' },
  '.pdf': { mime: 'application/pdf', magic: '%PDF' }
};
const aspas = s => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

// Pasta única por militar: o nome recebe 4 caracteres derivados da chave (CPF),
// então homônimos não compartilham a mesma pasta e o mesmo militar sempre volta à sua.
function nomeDaPasta(pasta, chave) {
  const base = String(pasta || 'Sem Classificacao').replace(/[^\w.\- À-ÿ]/g, '_').slice(0, 110);
  const norm = String(chave || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return norm ? `${base} [${crypto.createHash('sha256').update(norm).digest('hex').slice(0, 4)}]` : base;
}

app.post('/api/upload', limitar(120, 10 * 60 * 1000), async (req, res) => {
  const { filename: bruto, folder, chave, data } = req.body || {};
  const filename = path.basename(String(bruto || '')).replace(/[^\w.\- ()À-ÿ]/g, '_').slice(0, 150);
  const tipo = TIPOS[path.extname(filename).toLowerCase()];
  if (!tipo) return res.status(400).json({ error: 'Tipo de arquivo não permitido.' });
  if (typeof data !== 'string' || !data) return res.status(400).json({ error: 'Arquivo ausente.' });

  const corpo = Buffer.from(data, 'base64');
  if (corpo.length > TAMANHO_MAX_ARQUIVO) return res.status(413).json({ error: 'Arquivo maior que 4 MB.' });
  if (corpo.length < 4 || corpo.subarray(0, tipo.magic.length).toString('latin1') !== tipo.magic) {
    return res.status(400).json({ error: 'Conteúdo do arquivo inválido.' });
  }

  try {
    if (!drive) throw new Error('Cliente Google Drive não autenticado.');
    const nomePasta = nomeDaPasta(folder, chave);

    // 1) acha a pasta do militar (ou cria)
    const achadas = await drive.files.list({
      q: `mimeType='application/vnd.google-apps.folder' and name='${aspas(nomePasta)}' and '${PARENT_FOLDER_ID}' in parents and trashed=false`,
      fields: 'files(id)', orderBy: 'createdTime', pageSize: 1
    });
    let pastaId = achadas.data.files?.[0]?.id;
    if (!pastaId) {
      const nova = await drive.files.create({
        requestBody: { name: nomePasta, mimeType: 'application/vnd.google-apps.folder', parents: [PARENT_FOLDER_ID] }, fields: 'id'
      });
      pastaId = nova.data.id;
    }

    // 2) se o arquivo já existe, atualiza (o Drive mantém o histórico de versões); senão cria
    const existentes = await drive.files.list({
      q: `name='${aspas(filename)}' and '${pastaId}' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false`,
      fields: 'files(id)', orderBy: 'createdTime', pageSize: 1
    });
    const idExistente = existentes.data.files?.[0]?.id;
    const media = { mimeType: tipo.mime, body: Readable.from(corpo) };
    const salvo = idExistente
      ? await drive.files.update({ fileId: idExistente, media, fields: 'id' })
      : await drive.files.create({ requestBody: { name: filename, parents: [pastaId] }, media, fields: 'id' });

    console.log(`${idExistente ? 'Atualizado' : 'Criado'} no Drive: [${nomePasta}] ${filename}`);
    return res.json({ success: true, fileId: salvo.data.id, substituido: Boolean(idExistente) });
  } catch (error) {
    console.error('Erro no upload para o Drive:', error.response?.data || error.message);
    return res.status(500).json({ error: 'Erro ao enviar para o Google Drive' });
  }
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Arquivo maior que 4 MB.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Requisição inválida.' });
  console.error(err);
  res.status(500).json({ error: 'Erro interno.' });
});

if (require.main === module) app.listen(PORT, () => console.log(`SisDoc rodando em http://localhost:${PORT}`));
module.exports = app;
