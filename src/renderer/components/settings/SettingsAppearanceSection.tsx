import { useI18n } from '../../i18n';

export default function SettingsAppearanceSection(props: {
  THEMES: { id: string; labelKey: string }[];
  locale: any;
  onNotice: any;
  saveTheme: any;
  setLocale: any;
  t: any;
  theme: any;
}) {
  const { tr } = useI18n();
  const { THEMES, locale, onNotice, saveTheme, setLocale, t, theme } = props;
  return (
    <section className="card settings-card">
      <div className="section-label">{t('language')}</div>
      <div className="theme-options theme-options-grid" style={{ marginBottom: 18 }}>
        <button type="button" className={`theme-option ${locale === 'ru' ? 'selected' : ''}`} onClick={() => { setLocale('ru'); onNotice(tr('Язык: русский', 'Language: Russian')); }}>{t('russian')}</button>
        <button type="button" className={`theme-option ${locale === 'en' ? 'selected' : ''}`} onClick={() => { setLocale('en'); onNotice(tr('Язык: English', 'Language: English')); }}>{t('english')}</button>
      </div>
      <div className="settings-theme-group">
        <div className="section-label">{t('appearance')}</div>
        <div className="theme-options theme-options-grid">
          {THEMES.map((option) => (
            <button key={option.id} type="button" className={`theme-option ${theme === option.id ? 'selected' : ''}`} onClick={() => saveTheme(option.id)}>
              <span className={`theme-swatch theme-swatch-${option.id}`} />
              {t(option.labelKey)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
