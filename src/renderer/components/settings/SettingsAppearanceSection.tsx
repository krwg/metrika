import { useI18n } from '../../i18n';
export default function SettingsAppearanceSection(props: {
  THEMES: any;
  groups: any;
  locale: any;
  onNotice: any;
  saveTheme: any;
  setLocale: any;
  t: any;
  theme: any;
}) {
  const { tr } = useI18n();
  const { THEMES, groups, locale, onNotice, saveTheme, setLocale, t, theme } = props;
  return (
    <section className="card settings-card">
            <div className="section-label">{t('language')}</div>
            <div className="theme-options theme-options-grid" style={{ marginBottom: 18 }}>
              <button type="button" className={`theme-option ${locale === 'ru' ? 'selected' : ''}`} onClick={() => { setLocale('ru'); onNotice(tr('Язык: русский', 'Language: Russian')); }}>{t('russian')}</button>
              <button type="button" className={`theme-option ${locale === 'en' ? 'selected' : ''}`} onClick={() => { setLocale('en'); onNotice(tr('Язык: English', 'Language: English')); }}>{t('english')}</button>
            </div>
            {groups.map((groupKey) => (
              <div key={groupKey} className="settings-theme-group">
                <div className="section-label">{t(groupKey)}</div>
                <div className="theme-options theme-options-grid">
                  {THEMES.filter((option) => option.groupKey === groupKey).map((option) => (
                    <button key={option.id} type="button" className={`theme-option ${theme === option.id ? 'selected' : ''}`} onClick={() => saveTheme(option.id)}>
                      <span className={`theme-swatch theme-swatch-${option.id}`} />
                      {t(option.labelKey)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>
  
  );
}
