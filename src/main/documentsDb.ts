import fs from 'fs';
import path from 'path';
import { getDb, getDatabasePath } from './database';

const DEFAULT_DOC_STATUS_LABELS = { draft: 'Черновик', posted: 'Проведён', cancelled: 'Отменён' } as const;

export type DocumentStatus = 'draft' | 'posted' | 'cancelled';

const DEFAULT_SERIES: Record<string, { label: string; prefix: string }> = {
  writeoff: { label: 'Списание', prefix: 'WOFF' },
  surplus: { label: 'Оприходование излишков', prefix: 'SURP' },
  regrade: { label: 'Пересортица', prefix: 'RGRD' },
  disassemble: { label: 'Разукомплектация', prefix: 'DISA' },
  assemble: { label: 'Комплектация', prefix: 'ASMB' },
  po: { label: 'Заказ поставщику', prefix: 'PO' },
  revision: { label: 'Ревизия', prefix: 'REV' },
  project: { label: 'Заказ-наряд', prefix: 'WO' },
};

function periodKeyNow(period: string) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  if (period === 'year') return String(y);
  if (period === 'month') return `${y}${m}`;
  return '';
}

function ensureSeriesRow(docType: string, fallbackPrefix?: string) {
  const existing = getDb().prepare('SELECT * FROM document_series WHERE doc_type = ?').get(docType) as any;
  if (existing) return syncSeqFromDocuments(docType, existing);
  const meta = DEFAULT_SERIES[docType] || {
    label: docType,
    prefix: (fallbackPrefix || docType || 'DOC').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'DOC',
  };
  getDb().prepare(`INSERT INTO document_series
    (doc_type, label, prefix, pad, period, include_period, last_period_key, last_seq)
    VALUES (?, ?, ?, 4, 'none', 0, NULL, 0)`).run(docType, meta.label, meta.prefix);
  const created = getDb().prepare('SELECT * FROM document_series WHERE doc_type = ?').get(docType) as any;
  return syncSeqFromDocuments(docType, created);
}

function syncSeqFromDocuments(docType: string, series: any) {
  const last = getDb().prepare(`SELECT doc_no FROM documents WHERE doc_type = ? ORDER BY id DESC LIMIT 1`).get(docType) as any;
  if (!last?.doc_no) return series;
  const match = String(last.doc_no).match(/(\d+)\s*$/);
  if (!match) return series;
  const fromDocs = Number(match[1]);
  if (fromDocs > (Number(series.last_seq) || 0)) {
    getDb().prepare('UPDATE document_series SET last_seq = ? WHERE doc_type = ?').run(fromDocs, docType);
    return { ...series, last_seq: fromDocs };
  }
  return series;
}

export type DocWorkflowExtra = {
  code: string;
  label: string;
  maps_to: 'draft' | 'posted' | 'cancelled';
};

export function getDocStatusLabels(): { draft: string; posted: string; cancelled: string } {
  try {
    const raw = (getDb().prepare("SELECT value FROM schema_meta WHERE key = 'setting:docs.status_labels'").get() as any)?.value;
    if (raw) {
      const parsed = JSON.parse(String(raw));
      return {
        draft: String(parsed.draft || '').trim() || DEFAULT_DOC_STATUS_LABELS.draft,
        posted: String(parsed.posted || '').trim() || DEFAULT_DOC_STATUS_LABELS.posted,
        cancelled: String(parsed.cancelled || '').trim() || DEFAULT_DOC_STATUS_LABELS.cancelled,
      };
    }
  } catch {  }
  return { ...DEFAULT_DOC_STATUS_LABELS };
}

export function getDocWorkflowExtras(): DocWorkflowExtra[] {
  try {
    const raw = (getDb().prepare("SELECT value FROM schema_meta WHERE key = 'setting:docs.workflow_extras'").get() as any)?.value;
    if (!raw) return [];
    const parsed = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((row: any) => {
        const code = String(row?.code || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_а-яё]+/gi, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 32);
        const label = String(row?.label || '').trim().slice(0, 48);
        const maps = String(row?.maps_to || 'draft');
        const maps_to = (maps === 'posted' || maps === 'cancelled' ? maps : 'draft') as DocWorkflowExtra['maps_to'];
        if (!code || !label || code === 'draft' || code === 'posted' || code === 'cancelled') return null;
        return { code, label, maps_to };
      })
      .filter(Boolean) as DocWorkflowExtra[];
  } catch {
    return [];
  }
}

export function displayDocumentStatus(doc: { status?: string; workflow_status?: string | null }) {
  const system = String(doc?.status || 'draft') as keyof typeof DEFAULT_DOC_STATUS_LABELS;
  const labels = getDocStatusLabels();
  const wf = String(doc?.workflow_status || '').trim();
  if (wf) {
    const extra = getDocWorkflowExtras().find((e) => e.code === wf);
    if (extra) return { code: wf, label: extra.label, system: extra.maps_to, is_workflow: true };
  }
  return {
    code: system,
    label: labels[system] || labels.draft,
    system: (system === 'posted' || system === 'cancelled' ? system : 'draft') as DocWorkflowExtra['maps_to'],
    is_workflow: false,
  };
}

export function setDocumentWorkflowStatus(docId: number, workflowCode: string | null) {
  const doc = getDb().prepare('SELECT id, status FROM documents WHERE id = ?').get(Number(docId)) as any;
  if (!doc) throw new Error('Документ не найден');
  const code = workflowCode == null || String(workflowCode).trim() === ''
    ? null
    : String(workflowCode).trim().toLowerCase();
  if (code) {
    const extra = getDocWorkflowExtras().find((e) => e.code === code);
    if (!extra) throw new Error('Неизвестный workflow-статус');
    if (String(doc.status) !== extra.maps_to && String(doc.status) === 'posted' && extra.maps_to !== 'posted') {
      throw new Error('Сначала отмените проведение, чтобы сменить workflow с проведённого документа');
    }

    if (String(doc.status) !== extra.maps_to) {
      throw new Error(`Статус «${extra.label}» применим только к документам в состоянии «${extra.maps_to}»`);
    }
  }
  getDb().prepare('UPDATE documents SET workflow_status = ? WHERE id = ?').run(code, Number(docId));
  return getDocumentById(Number(docId));
}

export function getAttachmentsRoot() {
  const root = path.join(path.dirname(getDatabasePath()), 'attachments');
  fs.mkdirSync(root, { recursive: true });
  return root;
}

export function attachmentAbsPath(storedName: string) {
  const root = path.resolve(getAttachmentsRoot());
  const full = path.resolve(root, storedName);
  const rel = path.relative(root, full);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('Некорректный путь вложения');
  return full;
}

export function listDocumentAttachments(documentId: number) {
  return getDb().prepare(`SELECT * FROM document_attachments WHERE document_id = ? ORDER BY file_name, version DESC, id DESC`)
    .all(Number(documentId)) as any[];
}

export function getDocumentAttachment(id: number) {
  return getDb().prepare('SELECT * FROM document_attachments WHERE id = ?').get(Number(id)) as any;
}

export function nextAttachmentVersion(documentId: number, fileName: string) {
  const row = getDb().prepare(`SELECT COALESCE(MAX(version), 0) AS v FROM document_attachments
    WHERE document_id = ? AND lower(file_name) = lower(?)`).get(Number(documentId), fileName) as any;
  return Number(row?.v || 0) + 1;
}

export function insertDocumentAttachment(entry: {
  document_id: number;
  file_name: string;
  stored_name: string;
  mime_type?: string | null;
  size_bytes: number;
  version: number;
  note?: string | null;
  uploaded_by?: string | null;
}) {
  const result = getDb().prepare(`INSERT INTO document_attachments
    (document_id, file_name, stored_name, mime_type, size_bytes, version, note, uploaded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
    entry.document_id,
    entry.file_name,
    entry.stored_name,
    entry.mime_type || null,
    entry.size_bytes,
    entry.version,
    entry.note || null,
    entry.uploaded_by || null,
  );
  return getDocumentAttachment(Number(result.lastInsertRowid));
}

export function deleteDocumentAttachment(id: number) {
  const row = getDocumentAttachment(id);
  if (!row) return null;
  getDb().prepare('DELETE FROM document_attachments WHERE id = ?').run(Number(id));
  try {
    const abs = attachmentAbsPath(row.stored_name);
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  } catch {  }
  return row;
}

export function nextDocumentNo(docType: string, prefixFallback?: string) {
  try {
    const series = ensureSeriesRow(docType, prefixFallback);
    const period = ['year', 'month', 'none'].includes(String(series.period)) ? String(series.period) : 'none';
    const key = periodKeyNow(period);
    let seq = Number(series.last_seq) || 0;
    if (period !== 'none' && String(series.last_period_key || '') !== key) {
      seq = 0;
    }
    seq += 1;
    const pad = Math.min(8, Math.max(2, Number(series.pad) || 4));
    const prefix = String(series.prefix || prefixFallback || docType || 'DOC')
      .toUpperCase()
      .replace(/[^A-Z0-9\-]/g, '')
      .slice(0, 12) || 'DOC';
    const includePeriod = Number(series.include_period) === 1 && key;
    const docNo = includePeriod
      ? `${prefix}-${key}-${String(seq).padStart(pad, '0')}`
      : `${prefix}-${String(seq).padStart(pad, '0')}`;
    getDb().prepare('UPDATE document_series SET last_seq = ?, last_period_key = ? WHERE doc_type = ?')
      .run(seq, period === 'none' ? null : key, docType);
    return docNo;
  } catch {
    const pre = (prefixFallback || docType || 'DOC').toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 12) || 'DOC';
    const last = getDb().prepare(`SELECT doc_no FROM documents WHERE doc_type = ? ORDER BY id DESC LIMIT 1`).get(docType) as any;
    let seq = 1;
    if (last?.doc_no) {
      const match = String(last.doc_no).match(/(\d+)\s*$/);
      if (match) seq = Number(match[1]) + 1;
    }
    return `${pre}-${String(seq).padStart(4, '0')}`;
  }
}

export function listDocumentSeries() {
  for (const docType of Object.keys(DEFAULT_SERIES)) ensureSeriesRow(docType);
  return getDb().prepare('SELECT * FROM document_series ORDER BY label').all() as any[];
}

export function saveDocumentSeries(rows: any[]) {
  const upsert = getDb().prepare(`INSERT INTO document_series
    (doc_type, label, prefix, pad, period, include_period, last_period_key, last_seq)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(doc_type) DO UPDATE SET
      label = excluded.label,
      prefix = excluded.prefix,
      pad = excluded.pad,
      period = excluded.period,
      include_period = excluded.include_period`);
  const tx = getDb().transaction(() => {
    for (const row of rows || []) {
      const docType = String(row.doc_type || '').trim();
      if (!docType) continue;
      const existing = getDb().prepare('SELECT last_period_key, last_seq FROM document_series WHERE doc_type = ?').get(docType) as any;
      const prefix = String(row.prefix || docType).toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 12) || 'DOC';
      const pad = Math.min(8, Math.max(2, Number(row.pad) || 4));
      const period = ['year', 'month', 'none'].includes(String(row.period)) ? String(row.period) : 'none';
      const includePeriod = row.include_period ? 1 : 0;
      upsert.run(
        docType,
        String(row.label || docType).trim() || docType,
        prefix,
        pad,
        period,
        includePeriod,
        existing?.last_period_key ?? null,
        Number(existing?.last_seq) || 0,
      );
    }
  });
  tx();
  return listDocumentSeries();
}

export function previewNextDocumentNo(docType: string) {
  const series = ensureSeriesRow(docType);
  const period = ['year', 'month', 'none'].includes(String(series.period)) ? String(series.period) : 'none';
  const key = periodKeyNow(period);
  let seq = Number(series.last_seq) || 0;
  if (period !== 'none' && String(series.last_period_key || '') !== key) seq = 0;
  seq += 1;
  const pad = Math.min(8, Math.max(2, Number(series.pad) || 4));
  const prefix = String(series.prefix || 'DOC').toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 12) || 'DOC';
  const includePeriod = Number(series.include_period) === 1 && key;
  return includePeriod
    ? `${prefix}-${key}-${String(seq).padStart(pad, '0')}`
    : `${prefix}-${String(seq).padStart(pad, '0')}`;
}

export function resetDocumentSeriesCounter(docType: string) {
  ensureSeriesRow(docType);
  getDb().prepare('UPDATE document_series SET last_seq = 0, last_period_key = NULL WHERE doc_type = ?').run(docType);
  return previewNextDocumentNo(docType);
}

export function upsertDocument(entry: {
  doc_type: string;
  doc_no: string;
  status: DocumentStatus;
  doc_date?: string | null;
  note?: string | null;
  party?: string | null;
  author?: string | null;
  ref_table?: string | null;
  ref_id?: number | null;
  amount?: number | null;
  posted_by?: string | null;
  parent_id?: number | null;
}) {
  const existing = getDb().prepare('SELECT id, status FROM documents WHERE doc_type = ? AND doc_no = ?')
    .get(entry.doc_type, entry.doc_no) as any;
  const today = new Date().toISOString().slice(0, 10);
  if (!existing) {
    const result = getDb().prepare(`INSERT INTO documents (
      doc_type, doc_no, status, doc_date, posted_at, posted_by, author, party, note, ref_table, ref_id, amount, parent_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      entry.doc_type,
      entry.doc_no,
      entry.status,
      entry.doc_date || today,
      entry.status === 'posted' ? new Date().toISOString() : null,
      entry.status === 'posted' ? (entry.posted_by || entry.author || null) : null,
      entry.author || null,
      entry.party || null,
      entry.note || null,
      entry.ref_table || null,
      entry.ref_id ?? null,
      entry.amount ?? null,
      entry.parent_id ?? null,
    );
    return { id: Number(result.lastInsertRowid), created: true };
  }
  getDb().prepare(`UPDATE documents SET
    status = ?,
    doc_date = COALESCE(?, doc_date),
    party = COALESCE(?, party),
    note = COALESCE(?, note),
    amount = COALESCE(?, amount),
    parent_id = COALESCE(?, parent_id),
    workflow_status = CASE
      WHEN ? IN ('posted', 'cancelled') THEN NULL
      ELSE workflow_status
    END,
    posted_at = CASE WHEN ? = 'posted' THEN COALESCE(posted_at, CURRENT_TIMESTAMP) ELSE posted_at END,
    posted_by = CASE WHEN ? = 'posted' THEN COALESCE(posted_by, ?) ELSE posted_by END,
    cancelled_at = CASE WHEN ? = 'cancelled' THEN CURRENT_TIMESTAMP ELSE cancelled_at END,
    cancelled_by = CASE WHEN ? = 'cancelled' THEN ? ELSE cancelled_by END
    WHERE id = ?`).run(
    entry.status,
    entry.doc_date || null,
    entry.party || null,
    entry.note || null,
    entry.amount ?? null,
    entry.parent_id ?? null,
    entry.status,
    entry.status, entry.status, entry.posted_by || entry.author || null,
    entry.status, entry.status, entry.posted_by || entry.author || null,
    existing.id,
  );
  return { id: Number(existing.id), created: false };
}

export function getDocumentById(id: number) {
  return getDb().prepare(`SELECT d.*, p.doc_no AS parent_doc_no, p.doc_type AS parent_doc_type
    FROM documents d LEFT JOIN documents p ON p.id = d.parent_id WHERE d.id = ?`).get(id) as any;
}

export function listDocumentChildren(parentId: number) {
  return getDb().prepare('SELECT * FROM documents WHERE parent_id = ? ORDER BY id').all(parentId) as any[];
}
