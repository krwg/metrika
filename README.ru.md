<div align="center">

<img width="112" height="112" alt="Metrika" src="docs/assets/readme/logo.png" />

# Metrika

**Складской учёт для Windows.**  
Каталог, адресное хранение, сканер, складские операции и сборка в одном десктопном приложении. Данные лежат в SQLite на вашем ПК: без аккаунта и без облачного бэкенда.

Горячая математика остатков — в native-движке на **Rust** под оболочкой Electron + React.

[![Release](https://img.shields.io/github/v/release/krwg/metrika?style=flat-square&labelColor=0B57D0&color=555)](https://github.com/krwg/metrika/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/krwg/metrika/total?style=flat-square&labelColor=0B57D0&color=555)](https://github.com/krwg/metrika/releases)
[![License](https://img.shields.io/badge/license-GPL--3.0-555?style=flat-square&labelColor=2F6FED)](LICENSE)
![Windows 10/11](https://img.shields.io/badge/platform-Windows%2010%2F11-555?style=flat-square&labelColor=0078D6&logo=windows&logoColor=white)
![Rust](https://img.shields.io/badge/engine-Rust-555?style=flat-square&labelColor=DEA584&logo=rust&logoColor=black)
![Electron](https://img.shields.io/badge/Electron-31-555?style=flat-square&labelColor=47848F&logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-18-555?style=flat-square&labelColor=20232A&logo=react&logoColor=61DAFB)
![SQLite](https://img.shields.io/badge/SQLite-555?style=flat-square&labelColor=003B57&logo=sqlite&logoColor=white)

[English](README.md) · [Релизы](https://github.com/krwg/metrika/releases) · [Документация](docs/USER_GUIDE.md)

<!-- Сюда можно добавить скриншот главного окна -->

</div>

## Зачем Metrika

Малым складам, мастерским, лабораториям и кладовым комплектующих нужен нормальный учёт: ячейки, штрихкоды, движения, сборка, закупки. SaaS и многофилиальный ERP для этого чаще избыточны.

Metrika как раз про это. Установили, создали организацию, положили первый товар в первую ячейку сканером — склад уже работает. Нечего хостить и некуда регистрироваться.

## Что есть в продукте

- **Нормальный каталог.** Артикулы, несколько штрихкодов на товар, дерево категорий, доп. поля, варианты и комплекты. CSV-импорт с превью; уже занятые штрихкоды пропускаются.
- **Сценарий под сканер.** COM-сканеры из коробки. Товар и ячейка — в любом порядке; размещение одним изменением количества.
- **Хранение как на полках.** Склады, подуровни, карта ячеек, зоны и лимиты вместимости.
- **Полный цикл остатков.** Приход, расход, перемещения, пакетные акты и журнал. Ревизия по ячейкам с выравниванием расхождений.
- **Сборка и производство.** BOM, размер партии, резервы по ячейкам, подбор с ТСД, списание комплектующих и закрытие комплекта.
- **Закупки и пополнение.** Поставщики, заказы, частичные поступления, отгрузки; план пополнения по расходу за 90 дней, сроку поставки и страховому запасу. Планы выгружаются.
- **Аналитика.** Низкие остатки, ABC / XYZ, покрытие запасом, сохранённые отчёты.
- **Этикетки и формы.** Code 128, печатные формы, опционально ZPL.
- **Команды и права.** Несколько организаций, у каждой свои пользователи, роли и права с привязкой к складам. Документы: `Черновик → Проведён → Отменён`.
- **Быстрый поиск.** Префиксы под типовые складские запросы (ниже).
- **Расширения.** Интеграции, автоматизация и внешние обработки (`.mep`) — без правок самой Metrika.
- **Резервные копии.** Полный экспорт и импорт БД; перед заменой делается страховочная копия.

### Префиксы поиска

| Префикс | Что ищет |
|:--:|:--|
| `#` | Штрихкод |
| `@` | Наименование |
| `!` | Категория |
| `=` | Ячейка |
| `<` | Количество ниже значения |

### Складской движок на Rust

В Metrika 0.6 native-ядро на **Rust** подключено к Electron через **N-API** (`crates/metrika-core`, `crates/metrika-napi`). Оно ведёт SQLite для мутаций остатков и целостности леджера: дельты количества, многострочные перемещения, резерв / списание комплектов, пути с партиями, ABC и пополнение.

По умолчанию `core.engine=rust`. Если addon недоступен, автоматически включается запасной путь на TypeScript.

### Внешние обработки (`.mep`)

Один файл `.mep` ставится в **Настройки → Дополнительные обработки**. Metrika поставляется без предустановленных обработок. Обработка открывает свою форму (окно или вкладка) и ходит в каталог только через `window.mepHost`: чтение, проверка proposal, запись после явного подтверждения. Без сырого SQL. Цены могут быть в allowlist proposal; бинарные фото товаров — только в UI Metrika (обработка видит метаданные).

Если в `plugin.json` указан `repository` (URL GitHub или `owner/repo`), в том же разделе можно открыть **README** обработки в окне markdown, проверить GitHub Releases на новый `.mep` и скачать его в хранилище текущей организации.

Формат и API хоста: [docs/plugins-mep.md](docs/plugins-mep.md). Пример: [Chat Agent](https://github.com/krwg/chat-agent).

> Metrika заточена под складской учёт. Это не замена любой бизнес-системе: без обязательного облака, без мультифилиального ERP без своего сервера, без сертифицированного ЭДО / УКЭП. Внутренний журнал ЭДО и пакеты оператора — только для внутренних документов.

---

## Установка

1. Скачайте установщик Windows с [Releases](https://github.com/krwg/metrika/releases/latest) и запустите.
2. Откройте Metrika из меню Пуск или с ярлыка на рабочем столе.
3. **Добавить…** — имя организации и учётная запись администратора.
4. Настройте склад, адреса и ячейки.
5. Заведите номенклатуру вручную или импортируйте CSV.

Нужны Windows 10 или 11. Отдельный runtime для packaged-сборки не требуется.

Свежая установка открывает пустой список организаций. Демо, предзасеянные пользователи и пароль админа «из коробки» не создаются.

### Порядок настройки

1. **Хранение.** Склад, подуровни, ячейки; по возможности — штрихкоды адресов.
2. **Категории.** Структура каталога и цвета для карты склада.
3. **Товары.** Вручную или CSV.
4. **Сканер.** COM-порт и скорость в Настройках. Клавиатурные сканеры работают через поле ввода приложения.

## Как это устроено на машине

Интерфейс, привилегированные операции десктопа и доступ к БД разделены.

```mermaid
flowchart TB
    subgraph Renderer["Renderer · React + Vite"]
        UI["Страницы рабочего места"]
    end

    subgraph Preload["Preload"]
        Bridge["contextBridge API"]
    end

    subgraph Main["Electron main process"]
        IPC["IPC-обработчики"]
        Registry[("Реестр")]
        DB[("Складская БД организации")]
        Rust["metrika-napi · Rust"]
        Scanner["serialport"]
        Printing["bwip-js / печатные формы"]
    end

    UI --> Bridge
    Bridge --> IPC
    IPC --> Registry
    IPC --> DB
    IPC --> Rust
    Rust --> DB
    IPC --> Scanner
    IPC --> Printing
```

**Где лежат данные.** Всё под `%APPDATA%\metrika\`: реестр приложения и отдельная складская БД на организацию. Установленные `.mep` копируются в `%APPDATA%\metrika\plugins\org-{organizationId}\{pluginId}\`.

**Один источник правды.** Один ПК — основной носитель данных.

**Сеть.** Для повседневной работы аккаунт и облачный бэкенд не нужны. Опциональные API и интеграции остаются под контролем этой машины.

**Bridge обработок.** Формы `.mep` грузятся в `webview` с отдельным preload и видят только `window.mepHost`: чтение каталога, validate / apply proposal, настройки в scope обработки, тема и язык, опционально `ai.proxyFetch`. Всё, что трогает SQLite или Rust-ядро, остаётся в main за сессией и правами.

**Шифрование.** На уровне ОС. См. [SECURITY.md](SECURITY.md).

## Известные ограничения

- Только Windows 10/11.
- Один ПК как основной хост; мультифилиальной синхронизации нет.
- Установщик не чистит `%APPDATA%\metrika\`. После переустановки старые организации могут остаться — сделайте бэкап и очистите папку вручную.
- Если Rust-addon не загрузился, работает TypeScript-fallback.
- Внутренний ЭДО не заменяет внешнего сертифицированного оператора или УКЭП.

## Сборка из исходников

Нужны Windows 10/11, [Node.js 20+](https://nodejs.org/) (LTS), npm. Опционально — USB COM-сканер.

```powershell
git clone https://github.com/krwg/metrika.git
cd metrika

npm install
npm run rebuild        # native-модули Electron (better-sqlite3, serialport)
npm run build:native   # Rust-ядро (metrika-napi)
npm run dev
```

`npm run dev:prepare` объединяет подготовку.

**Установщик и portable**

```powershell
npm run build
npm run dist:win       # release/Metrika-Setup-<version>.exe
npm run package:win    # распакованный пакет без NSIS
```

**Самотесты** (headless SQLite, доступ и складские операции в `scripts/`):

```powershell
npm run test:all
```

### Структура репозитория

```text
metrika/
├── .github/           шаблоны issue/PR, CI, Dependabot
├── src/
│   ├── main/          Electron main, БД, IPC, устройства
│   └── renderer/      React UI, страницы, i18n, темы
├── crates/            Rust-ядро и N-API addon
├── scripts/           headless-самотесты
├── docs/              установка и руководство
├── build/             иконки и лицензии
├── package.json       скрипты и Electron Builder
└── index.html         вход Vite
```

## Документация

| | |
|--|--|
| [Getting Started](docs/GETTING_STARTED.md) | Первый запуск |
| [User Guide](docs/USER_GUIDE.md) | Полный обзор. В приложении: **Система → Информация** (у оператора — **Справка** в шапке АРМ) |
| [docs/plugins-mep.md](docs/plugins-mep.md) | Формат `.mep` и API хоста |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Как участвовать |
| [SUPPORT.md](SUPPORT.md) | Помощь |
| [SECURITY.md](SECURITY.md) | Уязвимости через [GitHub Security Advisories](https://github.com/krwg/metrika/security/advisories) |

Приветствуются правки по складским и сканерным сценариям, онбордингу, автотестам, документации и локализации. Крупные архитектурные изменения — сначала issue. Канонический язык README — английский; держите [README.ru.md](README.ru.md) в синхроне.

## Стек

| Слой | Технология |
|:--|:--|
| Десктоп | [Electron 31](https://www.electronjs.org/) |
| UI | [React 18](https://react.dev/) + [Vite](https://vitejs.dev/), [TypeScript 5](https://www.typescriptlang.org/) |
| БД | [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) |
| Ядро остатков | [Rust](https://www.rust-lang.org/) + N-API |
| Сканеры и весы | [serialport](https://serialport.io/) |
| Штрихкоды | [bwip-js](https://github.com/metafloor/bwip-js) |
| CSV | [Papa Parse](https://www.papaparse.com/) |

Metrika распространяется под [GNU GPL v3.0](LICENSE): можно использовать, изучать, менять и распространять на условиях этой лицензии.

GPL-3.0 · [krwg](https://github.com/krwg)
