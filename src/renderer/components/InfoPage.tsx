import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import {
  articlesForRole,
  groupArticlesBySection,
  normalizeKbRole,
  parseKbBody,
  roleLabelRu,
  type KbRole,
} from '../knowledgeBase';
import { getProcedure, type ProcedureHit } from '../procedureCatalog';
import OnboardingChecklist from './OnboardingChecklist';

function KbBody({ text }: { text: string }) {
  const blocks = parseKbBody(text);
  return (
    <>
      {blocks.map((block, index) => {
        const key = `${block.type}-${index}`;
        if (block.type === 'h2') return <h3 key={key}>{block.text}</h3>;
        if (block.type === 'h3') return <h4 key={key}>{block.text}</h4>;
        if (block.type === 'ul') {
          return (
            <ul key={key} className="kb-list">
              {block.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          );
        }
        if (block.type === 'ol') {
          return (
            <ol key={key} className="kb-steps">
              {block.items.map((item) => <li key={item}>{item}</li>)}
            </ol>
          );
        }
        return <p key={key}>{block.text}</p>;
      })}
    </>
  );
}

type Props = {
  session?: any;
  compact?: boolean;
  onRunProcedure?: (proc: ProcedureHit) => void;
  onClose?: () => void;
  onOpenPage?: (page: string) => void;
  refreshToken?: number;
};

export default function InfoPage({ session, compact = false, onRunProcedure, onClose, onOpenPage, refreshToken = 0 }: Props) {
  const { locale, t, tr } = useI18n();
  const role = normalizeKbRole(session?.user?.role) as KbRole;
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);

  const articles = useMemo(() => {
    const all = articlesForRole(role, locale === 'en' ? 'en' : 'ru');
    const q = query.trim().toLocaleLowerCase();
    if (!q) return all;
    return all.filter((a) => {
      const hay = [a.thesis, a.title, a.body, a.tip || '', a.warn || '', ...(a.steps || [])].join(' ').toLocaleLowerCase();
      return hay.includes(q);
    });
  }, [role, locale, query]);

  useEffect(() => {
    if (!articles.length) {
      setActiveId(null);
      return;
    }
    if (!activeId || !articles.some((a) => a.id === activeId)) {
      setActiveId(articles[0].id);
    }
  }, [articles, activeId]);

  const current = articles.find((a) => a.id === activeId) || articles[0] || null;
  const grouped = useMemo(
    () => groupArticlesBySection(articles, locale === 'en' ? 'en' : 'ru'),
    [articles, locale],
  );
  const roleName = locale === 'en'
    ? ({ admin: 'Administrator', user: 'User', operator: 'Operator' } as const)[role]
    : roleLabelRu(role);
  const launchProc = current?.procedureId ? getProcedure(current.procedureId) : undefined;

  function runFromArticle() {
    if (!launchProc || !onRunProcedure) return;
    onRunProcedure(launchProc);
    onClose?.();
  }

  return (
    <div className={`kb-page${compact ? ' is-compact' : ''}`}>
      {!compact && (
        <div className="page-header">
          <div>
            <div className="section-label">{tr('База знаний', 'Knowledge base')}</div>
            <h1>{t('info')}</h1>
            <p>
              {tr(
                `Полные статьи по складу и операциям (разделы, шаги, сбои). Роль: ${roleName}`,
                `Full warehouse and operations articles (sections, steps, failures). Role: ${roleName}`,
              )}
            </p>
          </div>
        </div>
      )}

      {compact && (
        <p className="subtext" style={{ margin: '0 0 12px' }}>
          {tr(`Роль: ${roleName}`, `Role: ${roleName}`)}
        </p>
      )}

      {onOpenPage && (
        <OnboardingChecklist
          refreshToken={refreshToken}
          forceShow
          onOpenPage={(page) => { onOpenPage(page); onClose?.(); }}
        />
      )}

      <div className="kb-toolbar">
        <input
          className="kb-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tr('Поиск по тезисам и тексту', 'Search topics and text')}
          aria-label={t('search')}
        />
        <span className="table-caption">{articles.length} {tr('статей', 'articles')}</span>
      </div>

      <div className="guide-layout kb-layout kb-layout-split">
        <nav className="guide-nav kb-nav" aria-label={tr('Оглавление', 'Contents')}>
          {grouped.map((group) => (
            <div key={group.section} className="kb-nav-group">
              <div className="kb-nav-group-label">{group.label}</div>
              {group.articles.map((article) => (
                <button
                  key={article.id}
                  type="button"
                  className={current?.id === article.id ? 'is-active' : ''}
                  onClick={() => setActiveId(article.id)}
                >
                  {article.thesis}
                </button>
              ))}
            </div>
          ))}
          {articles.length === 0 && (
            <span className="subtext" style={{ padding: '8px 12px' }}>
              {tr('Ничего не найдено', 'Nothing found')}
            </span>
          )}
        </nav>

        <div className="kb-article-pane">
          {!current ? (
            <p className="subtext">{tr('Выберите пункт слева', 'Select a topic on the left')}</p>
          ) : (
            <article className="kb-article-full">
              <div className="section-label">{current.thesis}</div>
              <h2>{current.title}</h2>
              <KbBody text={current.body} />
              {current.steps && current.steps.length > 0 && (
                <>
                  <h3>{tr('Порядок действий', 'Steps')}</h3>
                  <ol className="kb-steps">
                    {current.steps.map((step) => <li key={step}>{step}</li>)}
                  </ol>
                </>
              )}
              {current.tip && (
                <div className="kb-callout tip">
                  <strong>{tr('Подсказка', 'Tip')}.</strong> {current.tip}
                </div>
              )}
              {current.warn && (
                <div className="kb-callout warn">
                  <strong>{tr('Важно', 'Important')}.</strong> {current.warn}
                </div>
              )}
              {launchProc && onRunProcedure && (
                <div className="kb-article-actions">
                  <button type="button" className="btn btn-primary" onClick={runFromArticle}>
                    {tr(`Запустить: ${launchProc.name}`, `Run: ${launchProc.nameEn}`)}
                  </button>
                </div>
              )}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}