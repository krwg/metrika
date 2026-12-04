import { useI18n } from '../../i18n';
import ThemedSelect from '../ThemedSelect';
export default function SettingsWorkspaceSection(props: {
  compactFilters: any;
  locale: any;
  pageSize: any;
  save: any;
  setCompactFilters: any;
  setPageSize: any;
  closeToTray?: string;
  setCloseToTray?: (value: string) => void;
}) {
  const { tr } = useI18n();
  const { compactFilters, locale, pageSize, save, setCompactFilters, setPageSize, closeToTray = 'on', setCloseToTray } = props;
  return (
    <section className="card settings-card">
            <div className="form-grid">
              <label>{tr('Размер страницы в подборе', 'Picker page size')}
                <ThemedSelect
                  aria-label={tr('Размер страницы в подборе', 'Picker page size')}
                  value={pageSize}
                  onChange={(v) => { setPageSize(v); save('ui.pageSize', v, tr('Размер страницы сохранён', 'Page size saved')); }}
                  options={[
                    { value: '25', label: '25' },
                    { value: '50', label: '50' },
                    { value: '100', label: '100' },
                    { value: '200', label: '200' },
                  ]}
                />
              </label>
              <label>{tr('Компактные фильтры по умолчанию', 'Compact filters by default')}
                <ThemedSelect
                  aria-label={tr('Компактные фильтры по умолчанию', 'Compact filters by default')}
                  value={compactFilters}
                  onChange={(v) => { setCompactFilters(v); save('ui.compactFilters', v, tr('Режим фильтров сохранён', 'Filter mode saved')); }}
                  options={[
                    { value: 'on', label: tr('Свёрнутая панель', 'Collapsed') },
                    { value: 'off', label: tr('Всегда раскрыта', 'Always expanded') },
                  ]}
                />
              </label>
              {setCloseToTray && (
                <label className="span-2">{tr('Закрытие окна', 'Window close')}
                  <ThemedSelect
                    aria-label={tr('Закрытие окна', 'Window close')}
                    value={closeToTray}
                    onChange={(v) => {
                      setCloseToTray(v);
                      save('ui.closeToTray', v, v === 'off'
                        ? tr('Окно будет закрывать приложение', 'Closing the window will quit the app')
                        : tr('Закрытие окна сворачивает в трей', 'Closing the window hides to tray'));
                    }}
                    options={[
                      { value: 'on', label: tr('Свернуть в трей (рекомендуется)', 'Hide to tray (recommended)') },
                      { value: 'off', label: tr('Выйти из приложения', 'Quit the application') },
                    ]}
                  />
                </label>
              )}
            </div>
            <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>
              {tr(
                'Полный выход — через иконку в трее → «Quit». Крестик окна по умолчанию только скрывает Metrika.',
                'Full quit is from the tray icon → “Quit”. The window close button hides Metrika by default.',
              )}
            </p>
          </section>
  
  );
}