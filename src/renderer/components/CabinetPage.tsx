import { useI18n } from '../i18n';
import { useEffect, useState } from 'react';
import FloatingWidget from './FloatingWidget';

type Props = {
  session: any;
  refreshToken: number;
  onNotice: (msg: string) => void;
  onSession: (session: any) => void;
  onChanged: () => void;
};

export default function CabinetPage({ session, refreshToken, onNotice, onSession, onChanged }: Props) {
  const { tr, t, locale } = useI18n();
  const user = session?.user || {};
  const [form, setForm] = useState({
    last_name: '',
    first_name: '',
    middle_name: '',
    display_name: '',
    password: '',
  });
  const [inbox, setInbox] = useState<any[]>([]);
  const [mine, setMine] = useState<any[]>([]);
  const [viewDoc, setViewDoc] = useState<any | null>(null);
  const [previewHtml, setPreviewHtml] = useState('');
  const [esign, setEsign] = useState<any>(null);
  const [orgKeys, setOrgKeys] = useState<any[]>([]);
  const [error, setError] = useState('');

  async function load() {
    try {
      const [pending, own, myEsign] = await Promise.all([
        (window as any).api.listEdoDocuments({ inbox: true }),
        (window as any).api.listEdoDocuments({ mine: true }),
        (window as any).api.getMyEsign?.().catch(() => null),
      ]);
      setInbox(pending || []);
      setMine(own || []);
      setEsign(myEsign);
      if (user.role === 'admin') {
        try {
          const keys = await (window as any).api.listEsignKeys?.(session?.organization?.id);
          setOrgKeys(keys || []);
        } catch { setOrgKeys([]); }
      }
    } catch {
      setInbox([]);
      setMine([]);
    }
  }

  useEffect(() => {
    setForm({
      last_name: user.last_name || '',
      first_name: user.first_name || user.display_name || '',
      middle_name: user.middle_name || '',
      display_name: user.display_name || '',
      password: '',
    });
    void load();
  }, [refreshToken, user.id, user.last_name, user.first_name, user.middle_name, user.display_name]);

  async function registerEsign() {
    try {
      const result = await (window as any).api.generateMyEsign();
      setEsign(result?.esign || result);
      if (result?.session) onSession(result.session);
      onNotice(result?.esign?.has_esign || result?.has_esign
        ? tr('Ключ ЭП зарегистрирован', 'Ключ ЭП зарегистрирован')
        : tr('Ключ ЭП уже был зарегистрирован ранее', 'Ключ ЭП уже был зарегистрирован ранее'));
      onChanged();
      void load();
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось зарегистрировать ключ', 'Could not зарегистрировать ключ'));
    }
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    try {
      const result = await (window as any).api.updateSelfProfile({
        last_name: form.last_name,
        first_name: form.first_name,
        middle_name: form.middle_name,
        display_name: form.display_name || form.first_name,
        password: form.password || undefined,
      });
      if (result?.session) onSession(result.session);
      setForm((f) => ({ ...f, password: '' }));
      onNotice(tr('Профиль сохранён', 'Profile сохранён'));
      onChanged();
    } catch (e: any) {
      setError(e?.message || tr('Не удалось сохранить профиль', 'Could not сохранить профиль'));
    }
  }

  async function openDoc(doc: any) {
    setViewDoc(doc);
    setPreviewHtml('');
    try {
      const res = await (window as any).api.previewEdoDocument?.(doc.id);
      setPreviewHtml(res?.html || '');
      if (res?.doc) setViewDoc(res.doc);
    } catch {  }
  }

  async function sign(doc: any) {
    try {
      const signed = await (window as any).api.signEdoDocument(doc.id);
      onNotice(tr(`Подписан ${doc.doc_no}${signed?.stamp_key ? ` · ${signed.stamp_key}` : ''}`, `Signed ${doc.doc_no}${signed?.stamp_key ? ` · ${signed.stamp_key}` : ''}`));
      setViewDoc(signed || doc);
      try {
        const res = await (window as any).api.previewEdoDocument?.(doc.id);
        setPreviewHtml(res?.html || '');
        if (res?.doc) setViewDoc(res.doc);
      } catch {  }
      await load();
      onChanged();
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось подписать', 'Could not подписать'));
    }
  }

  async function removeDoc(id: number) {
    if (!window.confirm(tr('Удалить документ безвозвратно?', 'Delete документ безвозвратно?'))) return;
    try {
      await (window as any).api.deleteEdoDocument(id);
      setViewDoc(null);
      await load();
      onChanged();
      onNotice(tr('Документ удалён', 'Document удалён'));
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось удалить', 'Could not удалить'));
    }
  }

  async function reject(doc: any) {
    const reason = window.prompt(tr('Причина отклонения:', 'Причина отклонения:'), '') || '';
    try {
      await (window as any).api.rejectEdoDocument(doc.id, reason);
      onNotice(tr(`Отклонён ${doc.doc_no}`, `Отклонён ${doc.doc_no}`));
      setViewDoc(null);
      await load();
      onChanged();
    } catch (e: any) {
      onNotice(e?.message || tr('Не удалось отклонить', 'Could not отклонить'));
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div className="section-label">{tr('Профиль', 'Profile')}</div>
          <h1>{tr('Личный кабинет', 'Personal cabinet')}</h1>
          <p>{tr('Учётная запись, документы на подписание и история ЭДО.', 'Account, документы на подписание и история EDI.')}</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => void (window as any).api.openClientPortal?.()
            .then(() => onNotice(tr('Открыт портал Метрика:Клиент', 'Opened портал Метрика:Клиент')))
            .catch((e: any) => onNotice(e?.message || tr('Нет привязки к контрагенту', 'Нет привязки к контрагенту')))}
        >
          {tr('Метрика:Клиент', 'Метрика:Клиент')}
                  </button>
      </div>

      <div className="org-layout">
        <section className="card">
          <h2>{tr('Учётная запись', 'Account')}</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {tr('Логин:', 'Login:')} <strong>{user.login}</strong> · {tr('роль:', 'role:')} <strong>{user.role}</strong>
            {session?.organization?.name ? <> · {session.organization.name}</> : null}
          </p>
          {error && <div className="form-error">{error}</div>}
          <form className="form-grid" onSubmit={saveProfile}>
            <label>{tr('Фамилия', 'Фамилия')}<input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></label>
            <label>{tr('Имя', 'Имя')}<input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required /></label>
            <label>{tr('Отчество', 'Отчество')}<input value={form.middle_name} onChange={(e) => setForm({ ...form, middle_name: e.target.value })} /></label>
            <label>{tr('Имя для приветствия', 'Имя для приветствия')}<input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} placeholder={tr('Как обращаться', 'Как обращаться')} /></label>
            <label className="span-2">{tr('Новый пароль', 'Новый пароль')}<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={tr('Оставьте пустым, чтобы не менять', 'Оставьте пустым, чтобы не менять')} /></label>
            <div className="modal-actions span-2">
              <button type="submit" className="btn btn-primary">{tr('Сохранить', 'Save')}</button>
            </div>
          </form>

          <h2 style={{ marginTop: 28 }}>{tr('Электронная подпись METRIKA', 'Электронная подпись METRIKA')}</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {tr('Ключ регистрируется один раз и используется для подписания документов ЭДО.', 'The signing key is registered once and used for EDI document signing.')}
            {tr('На бланке появится штамп «ДОКУМЕНТ ПОДПИСАН ЭЛЕКТРОННОЙ ПОДПИСЬЮ».', 'На бланке появится штамп «ДОКУМЕНТ ПОДПИFromАН ЭЛЕКТРОННОЙ ПОДПИFromЬЮ».')}
                      </p>
          {esign?.has_esign ? (
            <div className="about-grid" style={{ marginTop: 8 }}>
              <div><span>{tr('Сертификат', 'Fromертификат')}</span><strong className="mono" style={{ wordBreak: 'break-all' }}>{esign.cert}</strong></div>
              <div><span>{tr('Владелец', 'Владелец')}</span><strong>{esign.owner}</strong></div>
              <div><span>{tr('Действителен', 'Действителен')}</span><strong>с {esign.valid_from_ru} по {esign.valid_to_ru}</strong></div>
            </div>
          ) : (
            <div className="modal-actions" style={{ marginTop: 8 }}>
              <button type="button" className="btn btn-primary" onClick={() => void registerEsign()}>
                {tr('Зарегистрировать ключ ЭП', 'Зарегистрировать ключ ЭП')}
                              </button>
            </div>
          )}
        </section>

        <section className="card">
          <h2>{tr('На подписание', 'Awaiting signature')} · {inbox.length}</h2>
          {inbox.length === 0 ? (
            <p className="muted">{tr('Нет документов, ожидающих вашей подписи.', 'Нет документов, ожидающих вашей подписи.')}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>{tr('Тег', 'Tag')}</th><th>{tr('Рег. №', 'Reg. #')}</th><th>{tr('Документ', 'Document')}</th><th>{tr('От кого', 'From')}</th><th></th></tr>
                </thead>
                <tbody>
                  {inbox.map((doc) => (
                    <tr key={doc.id}>
                      <td><span className="edo-doc-tag">{doc.doc_tag || '—'}</span></td>
                      <td className="mono">{doc.doc_no}</td>
                      <td>
                        <button type="button" className="linkish" onClick={() => void openDoc(doc)}>
                          {doc.title}
                        </button>
                        <div className="muted">{doc.kind_label || doc.form_label}</div>
                      </td>
                      <td>{doc.author_name}</td>
                      <td>
                        <button type="button" className="btn btn-primary" onClick={() => void sign(doc)}>{tr('Подписать', 'Sign')}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {user.role === 'admin' && (
          <section className="card" style={{ gridColumn: '1 / -1' }}>
            <h2>{tr('Ключи ЭП организации', 'Organization signing keys')} · {orgKeys.length}</h2>
            <p className="muted" style={{ marginTop: 0 }}>{tr('Видимость для администратора: кто зарегистрировал сертификат и срок действия.', 'Kindимqtyь для администратора: кто зарегистрировал сертификат и срок действия.')}</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>{tr('Пользователь', 'User')}</th><th>{tr('Логин', 'Логин')}</th><th>{tr('Сертификат', 'Fromертификат')}</th><th>{tr('Срок', 'Fromрок')}</th></tr>
                </thead>
                <tbody>
                  {orgKeys.length === 0 ? (
                    <tr><td colSpan={4} className="muted">{tr('Пока никто не зарегистрировал ключ', 'Toка никто не зарегистрировал ключ')}</td></tr>
                  ) : orgKeys.map((row) => (
                    <tr key={row.user_id}>
                      <td>{row.owner}</td>
                      <td className="mono">{row.login}</td>
                      <td className="mono" style={{ maxWidth: 220, wordBreak: 'break-all' }}>
                        {row.has_esign ? row.cert : tr('— не зарегистрирован', '— не зарегистрирован')}
                      </td>
                      <td>{row.has_esign ? tr(`с ${row.valid_from_ru} по ${row.valid_to_ru}`, `с ${row.valid_from_ru} по ${row.valid_to_ru}`) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="card" style={{ gridColumn: '1 / -1' }}>
          <h2>{tr('Мои документы ЭДО', 'My EDI documents')}</h2>
          {mine.length === 0 ? (
            <p className="muted">{tr('Пока нет документов, связанных с вашей учётной записью.', 'None yet документов, связанных с вашей учётной записью.')}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>{tr('Тег', 'Tag')}</th><th>{tr('Рег. №', 'Reg. #')}</th><th>{tr('Заголовок', 'Title')}</th><th>{tr('Статус', 'Status')}</th><th>{tr('Кому', 'To')}</th><th></th></tr>
                </thead>
                <tbody>
                  {mine.map((doc) => (
                    <tr key={doc.id}>
                      <td><span className="edo-doc-tag">{doc.doc_tag || '—'}</span></td>
                      <td className="mono">{doc.doc_no}</td>
                      <td>
                        {doc.title}
                        <div className="muted">{doc.kind_label || doc.form_label}</div>
                      </td>
                      <td>{doc.status_label}</td>
                      <td>{doc.to_user_name || '—'}</td>
                      <td>
                        <button type="button" className="btn btn-secondary" onClick={() => void openDoc(doc)}>{tr('Открыть', 'Open')}</button>{' '}
                        <button type="button" className="btn btn-secondary" onClick={() => void removeDoc(doc.id)}>{tr('Удалить', 'Delete')}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {viewDoc && (
        <FloatingWidget
          title={tr(`${viewDoc.doc_tag || 'ЭДО'} · ${viewDoc.doc_no}`, `${viewDoc.doc_tag || 'ЭДО'} · ${viewDoc.doc_no}`)}
          open
          onClose={() => setViewDoc(null)}
          width={860}
        >
          <div style={{ padding: '4px 4px 12px', display: 'grid', gap: 12 }}>
            <div className="edo-tag-row">
              <span className="edo-doc-tag">{viewDoc.doc_tag || '—'}</span>
              <span className="section-label" style={{ margin: 0 }}>{viewDoc.kind_label || viewDoc.form_label}</span>
            </div>
            <h2 style={{ margin: 0 }}>{viewDoc.title}</h2>
            <div className="about-grid">
              <div><span>{tr('Рег. №', 'Reg. #')}</span><strong className="mono">{viewDoc.doc_no}</strong></div>
              <div><span>{tr('Теги', 'Tagи')}</span><strong>{viewDoc.tags_label || viewDoc.category_tag || '—'}</strong></div>
              <div><span>{tr('Статус', 'Status')}</span><strong>{viewDoc.status_label}</strong></div>
              <div><span>{tr('Автор', 'Author')}</span><strong>{viewDoc.author_name || '—'}</strong></div>
              <div><span>{tr('Кому', 'To')}</span><strong>{viewDoc.to_user_name || '—'}</strong></div>
              <div><span>{tr('Создан', 'Fromоздан')}</span><strong>{viewDoc.created_at}</strong></div>
              {viewDoc.stamp_key && <div><span>{tr('Ключ ЭП', 'Ключ ЭП')}</span><strong>{viewDoc.stamp_key}</strong></div>}
            </div>
            <div className="edo-preview-wrap">
              {previewHtml ? (
                <iframe title={tr('Предпросмотр ЭДО', 'EDI preview')} className="edo-preview-frame" srcDoc={previewHtml} />
              ) : (
                <div className="card" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{viewDoc.body || '—'}</div>
              )}
            </div>
            {viewDoc.reject_reason && <div className="form-error">{tr('Причина отклонения:', 'Rejection reason:')} {viewDoc.reject_reason}</div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => void (window as any).api.printEdoDocument(viewDoc.id).then(() => onNotice(tr('Печать…', 'Print…'))).catch((e: any) => onNotice(e?.message || tr('Ошибка печати', 'Error печати')))}>{tr('Печать', 'Print')}</button>
              <button type="button" className="btn btn-secondary" onClick={() => void (window as any).api.exportEdoPdf?.(viewDoc.id).then((r: any) => onNotice(r?.ok ? `PDF: ${r.path}` : tr('Отменено', 'Cancelled')))}>PDF</button>
              {viewDoc.status === 'sent' && Number(viewDoc.to_user_id) === Number(user.id) && (
                <>
                  <button type="button" className="btn btn-secondary" onClick={() => void reject(viewDoc)}>{tr('Отклонить', 'Reject')}</button>
                  <button type="button" className="btn btn-primary" onClick={() => void sign(viewDoc)}>{tr('Подписать', 'Sign')}</button>
                </>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => void removeDoc(viewDoc.id)}>{tr('Удалить', 'Delete')}</button>
              <button type="button" className="btn btn-secondary" onClick={() => setViewDoc(null)}>{tr('Закрыть', 'Close')}</button>
            </div>
          </div>
        </FloatingWidget>
      )}
    </>
  );
}
