(function () {
  const cfg = window.METRIKA_SITE || {};
  const THEME_KEY = 'metrika-site-theme';
  const LANG_KEY = 'metrika-lang';

  const I18N = {
    ru: {
      navProduct: 'Продукт',
      navScan: 'Сканер',
      navSpec: 'Спецификация',
      navLocal: 'Local',
      navDemo: 'Демо',
      themeLight: 'Светлая тема',
      themeDark: 'Тёмная тема',
      menu: 'Меню',
      kicker: 'HOME · WINDOWS · LOCAL SQLITE',
      heroTitle: 'Складской учёт.\nЛокально. Точно.',
      heroLead: 'Каталог, штрихкоды, адресные ячейки, сканер, ревизии и сборка — на вашем Windows‑ПК. Offline-first, SQLite, без обязательного облака.',
      ctaDemo: 'Открыть демо',
      ctaDownload: 'Скачать для Windows',
      fact1k: 'Платформа',
      fact1v: 'Windows 10 / 11',
      fact2k: 'Данные',
      fact2v: 'SQLite на ПК',
      fact3k: 'Сеть',
      fact3v: 'Offline-first',
      fact4k: 'Релиз',
      heroStageLabel: 'UI · ОБЗОР СКЛАДА',
      scanTitle: 'Один жест: товар + ячейка',
      scanLead: 'Сканер COM принимает штрихкод позиции и код ячейки в любом порядке. Размещение без лишних кликов.',
      scanAt: 'Товар',
      scanAd: 'Штрихкод или артикул из каталога',
      scanBt: 'Ячейка',
      scanBd: 'Адрес на карте хранения',
      scanCt: '+1 на месте',
      scanCd: 'Остаток и журнал обновляются сразу',
      productTitle: 'Интерфейс приложения',
      productLead: 'Превью рабочих экранов в языке Metrika Home. Не вымышленный UI — композиция повторяет десктоп-сборку.',
      shot1t: 'Обзор склада',
      shot1d: 'KPI, остатки и операционная сводка',
      shot2t: 'Адресное хранение',
      shot2d: 'Склад → подсклад → ячейка и вместимость',
      shot3t: 'Сборка по BOM',
      shot3d: 'Спецификация, резерв и комплектация',
      specTitle: 'Спецификация Home [0.5]',
      specLead: 'Только то, что уже есть в десктоп-приложении.',
      f1t: 'Каталог и штрихкоды',
      f1d: 'Несколько кодов на позицию, артикулы, вложенные категории, мин./макс. остатки.',
      f2t: 'Адресное хранение',
      f2d: 'Склад → подсклад → карта ячеек с зонами и вместимостью.',
      f3t: 'Складские операции',
      f3d: 'Приёмка, расход, перемещение, пакетные акты и ledger-журнал.',
      f4t: 'Сканер COM',
      f4d: 'Подключение через serialport; товар и ячейка в любом порядке.',
      f5t: 'Ревизия',
      f5d: 'Обход ячеек, факт против учёта, корректировка расхождений.',
      f6t: 'Сборка и резервы',
      f6d: 'BOM, тираж, резерв по ячейкам, комплектация и списание комплекта.',
      f7t: 'Закупки',
      f7d: 'Поставщики, заказы, частичная приёмка и трекинг отправлений.',
      f8t: 'Печать этикеток',
      f8d: 'Code 128, печатные формы и опция ZPL.',
      f9t: 'Аналитика',
      f9d: 'Низкие остатки, ABC/XYZ, покрытие и план пополнения в CSV.',
      localTitle: 'Данные на вашем ПК',
      localLead: 'Metrika Home рассчитана на offline-работу: локальная SQLite-база, без обязательного облачного аккаунта.',
      local1: 'Реестр и склад в %APPDATA%\\metrika\\',
      local2: 'Ежедневная работа без постоянного интернета',
      local3: 'Бэкап и восстановление полной базы',
      local4: 'Локальные API — только под вашим контролем на этом ПК',
      finalTitle: 'Начните с пустой организации',
      finalLead: 'Откройте демо или установите Metrika Home. Первого администратора задаёте вы.',
      footAbout: 'Локальный складской учёт для мастерских, лабораторий и небольших складов.',
      footProduct: 'Продукт',
      footResources: 'Ресурсы',
      footDemo: 'Онлайн-демо',
      footDownload: 'Скачать Windows',
      footGithub: 'GitHub',
      footGuide: 'Руководство',
      footArch: 'Архитектура',
      footReleases: 'Релизы',
      copyright: 'Metrika Home. Локальный продукт.',
      demoUnavailable: 'Демо временно недоступно',
    },
    en: {
      navProduct: 'Product',
      navScan: 'Scanner',
      navSpec: 'Spec',
      navLocal: 'Local',
      navDemo: 'Demo',
      themeLight: 'Light theme',
      themeDark: 'Dark theme',
      menu: 'Menu',
      kicker: 'HOME · WINDOWS · LOCAL SQLITE',
      heroTitle: 'Inventory control.\nLocal. Precise.',
      heroLead: 'Catalog, barcodes, bin addresses, scanner, stocktakes and assembly — on your Windows PC. Offline-first, SQLite, no mandatory cloud.',
      ctaDemo: 'Open demo',
      ctaDownload: 'Download for Windows',
      fact1k: 'Platform',
      fact1v: 'Windows 10 / 11',
      fact2k: 'Data',
      fact2v: 'SQLite on device',
      fact3k: 'Network',
      fact3v: 'Offline-first',
      fact4k: 'Release',
      heroStageLabel: 'UI · WAREHOUSE OVERVIEW',
      scanTitle: 'One gesture: item + bin',
      scanLead: 'A COM scanner accepts an item barcode and a bin code in either order. Putaway without extra clicks.',
      scanAt: 'Item',
      scanAd: 'Barcode or SKU from the catalog',
      scanBt: 'Bin',
      scanBd: 'Address on the storage map',
      scanCt: '+1 in place',
      scanCd: 'Stock and ledger update immediately',
      productTitle: 'Application interface',
      productLead: 'Workspace previews in Metrika Home’s visual language. Not a fictional UI — compositions mirror the desktop build.',
      shot1t: 'Warehouse overview',
      shot1d: 'KPIs, stock and operations summary',
      shot2t: 'Address storage',
      shot2d: 'Warehouse → sub-location → bin capacity',
      shot3t: 'BOM assembly',
      shot3d: 'Bill of materials, reserves and kitting',
      specTitle: 'Home [0.5] specification',
      specLead: 'Only what already ships in the desktop app.',
      f1t: 'Catalog & barcodes',
      f1d: 'Multiple codes per SKU, nested categories, min/max stock.',
      f2t: 'Address storage',
      f2d: 'Warehouse → sub-location → bin map with zones and capacity.',
      f3t: 'Stock operations',
      f3d: 'Receipt, issue, transfer, batch acts and a ledger journal.',
      f4t: 'COM scanner',
      f4d: 'serialport connection; item and bin in any order.',
      f5t: 'Stocktake',
      f5d: 'Walk bins, compare fact vs book, correct variances.',
      f6t: 'Assembly & reserves',
      f6d: 'BOM, runs, cell reserves, kitting and kit write-off.',
      f7t: 'Purchasing',
      f7d: 'Suppliers, POs, partial receiving and shipment tracking.',
      f8t: 'Label printing',
      f8d: 'Code 128, print forms and optional ZPL.',
      f9t: 'Analytics',
      f9d: 'Low stock, ABC/XYZ, coverage and replenishment CSV.',
      localTitle: 'Data on your PC',
      localLead: 'Metrika Home is built for offline work: a local SQLite database with no mandatory cloud account.',
      local1: 'Registry and stock in %APPDATA%\\metrika\\',
      local2: 'Day-to-day work without a permanent internet link',
      local3: 'Full database backup and restore',
      local4: 'Local APIs only under your control on this PC',
      finalTitle: 'Start from an empty organization',
      finalLead: 'Open the demo or install Metrika Home. You set the first administrator.',
      footAbout: 'Local inventory for workshops, labs and small warehouses.',
      footProduct: 'Product',
      footResources: 'Resources',
      footDemo: 'Online demo',
      footDownload: 'Download Windows',
      footGithub: 'GitHub',
      footGuide: 'User guide',
      footArch: 'Architecture',
      footReleases: 'Releases',
      copyright: 'Metrika Home. Local-first product.',
      demoUnavailable: 'Demo unavailable',
    },
  };

  function detectLang() {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'ru') return saved;
    return (navigator.language || '').toLowerCase().startsWith('en') ? 'en' : 'ru';
  }

  function detectTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  let lang = detectLang();
  let theme = detectTheme();

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || I18N.ru[key] || key;
  }

  function setThemeColor() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0E1012' : '#F3F2EE');
  }

  function applyTheme(next) {
    theme = next === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    setThemeColor();
    const btn = document.getElementById('themeToggle');
    if (btn) {
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      btn.setAttribute('aria-label', theme === 'dark' ? t('themeLight') : t('themeDark'));
      btn.title = theme === 'dark' ? t('themeLight') : t('themeDark');
    }
  }

  function applyText(el, value) {
    if (value == null) return;
    if (value.indexOf('\n') !== -1) {
      el.textContent = '';
      value.split('\n').forEach((line, i, arr) => {
        el.appendChild(document.createTextNode(line));
        if (i < arr.length - 1) el.appendChild(document.createElement('br'));
      });
      return;
    }
    el.textContent = value;
  }

  function applyLang(next) {
    lang = next === 'en' ? 'en' : 'ru';
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
    localStorage.setItem(LANG_KEY, lang);
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) applyText(el, t(key));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria');
      if (key) el.setAttribute('aria-label', t(key));
    });
    document.querySelectorAll('.lang-switch button').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
    applyTheme(theme);
    document.title = lang === 'en'
      ? 'Metrika Home — local warehouse inventory for Windows'
      : 'Metrika Home — локальный складской учёт для Windows';
  }

  function wireCtas() {
    const demoEnabled = cfg.demoEnabled !== false && !!cfg.demoUrl;
    document.querySelectorAll('[data-cta="demo"]').forEach((el) => {
      if (!demoEnabled) {
        el.setAttribute('aria-disabled', 'true');
        el.href = '#';
        el.addEventListener('click', (e) => {
          e.preventDefault();
          alert(t('demoUnavailable'));
        });
        return;
      }
      el.href = cfg.demoUrl;
    });
    document.querySelectorAll('[data-cta="download"]').forEach((el) => {
      el.href = cfg.downloadUrl || cfg.releasesUrl || '#';
    });
    document.querySelectorAll('[data-href="github"]').forEach((el) => { el.href = cfg.githubUrl || '#'; });
    document.querySelectorAll('[data-href="docs"]').forEach((el) => { el.href = cfg.docsUrl || '#'; });
    document.querySelectorAll('[data-href="arch"]').forEach((el) => { el.href = cfg.architectureUrl || '#'; });
    document.querySelectorAll('[data-href="releases"]').forEach((el) => { el.href = cfg.releasesUrl || '#'; });
    document.querySelectorAll('[data-text="version"]').forEach((el) => {
      el.textContent = cfg.version || '';
    });
    document.querySelectorAll('[data-text="versionLabel"]').forEach((el) => {
      el.textContent = cfg.versionLabel || cfg.version || '';
    });
    document.querySelectorAll('[data-text="year"]').forEach((el) => {
      el.textContent = String(cfg.year || new Date().getFullYear());
    });
  }

  function wireNav() {
    const nav = document.getElementById('siteNav');
    const toggle = document.getElementById('navToggle');
    if (toggle && nav) {
      toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      nav.querySelectorAll('.nav-links a').forEach((a) => {
        a.addEventListener('click', () => {
          nav.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
        });
      });
    }
    document.getElementById('themeToggle')?.addEventListener('click', () => {
      applyTheme(theme === 'dark' ? 'light' : 'dark');
    });
    document.querySelectorAll('.lang-switch button').forEach((btn) => {
      btn.addEventListener('click', () => applyLang(btn.getAttribute('data-lang')));
    });
  }

  function showAllReveals() {
    document.querySelectorAll('.reveal').forEach((n) => {
      n.classList.remove('is-pending');
      n.classList.add('is-in');
    });
  }

  function wireReveal() {
    document.documentElement.classList.add('js');
    const nodes = document.querySelectorAll('.reveal');
    if (!nodes.length) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      showAllReveals();
      return;
    }
    nodes.forEach((n) => {
      n.classList.add('is-pending');
      n.classList.remove('is-in');
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove('is-pending');
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    nodes.forEach((n) => io.observe(n));
    // Safety: never leave above-the-fold content invisible
    requestAnimationFrame(() => {
      nodes.forEach((n) => {
        const rect = n.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92) {
          n.classList.remove('is-pending');
          n.classList.add('is-in');
          io.unobserve(n);
        }
      });
    });
  }

  function wireBfcache() {
    window.addEventListener('pageshow', (ev) => {
      if (ev.persisted) showAllReveals();
    });
  }

  try {
    applyTheme(theme);
    applyLang(lang);
    wireCtas();
    wireNav();
    wireReveal();
    wireBfcache();
  } catch (err) {
    document.documentElement.classList.add('js');
    showAllReveals();
    console.error(err);
  }
})();
