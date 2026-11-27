export default function SettingsWorkspaceSection(props: {
  compactFilters: any;
  locale: any;
  pageSize: any;
  save: any;
  setCompactFilters: any;
  setPageSize: any;
}) {
  const { compactFilters, locale, pageSize, save, setCompactFilters, setPageSize } = props;
  return (
    <section className="card settings-card">
            <div className="form-grid">
              <label>{locale === 'ru' ? 'Размер страницы в подборе' : 'Picker page size'}
                <select value={pageSize} onChange={(event) => { setPageSize(event.target.value); save('ui.pageSize', event.target.value, locale === 'ru' ? 'Размер страницы сохранён' : 'Page size saved'); }}>
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                  <option value="200">200</option>
                </select>
              </label>
              <label>{locale === 'ru' ? 'Компактные фильтры по умолчанию' : 'Compact filters by default'}
                <select value={compactFilters} onChange={(event) => { setCompactFilters(event.target.value); save('ui.compactFilters', event.target.value, locale === 'ru' ? 'Режим фильтров сохранён' : 'Filter mode saved'); }}>
                  <option value="on">{locale === 'ru' ? 'Свёрнутая панель' : 'Collapsed'}</option>
                  <option value="off">{locale === 'ru' ? 'Всегда раскрыта' : 'Always expanded'}</option>
                </select>
              </label>
            </div>
          </section>
  
  );
}
