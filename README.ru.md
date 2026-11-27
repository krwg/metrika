<p align="center">
  <a href="README.md">🇺🇸 English</a> · 🇷🇺 Русский
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/wordmark-dark.svg" />
    <img src="docs/assets/readme/wordmark.svg" alt="Metrika Home" width="480" />
  </picture>
</p>

<p align="center">
  <strong>Локальный складской учёт для Windows</strong><br />
  Каталог · штрихкоды · адресное хранение · сборка · аналитика<br />
  Без облачного аккаунта. Пустой первый запуск. Данные остаются на вашем ПК.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-555.svg?style=flat-square&amp;labelColor=2F6FED" alt="Лицензия GPL-3.0" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/version-0.5.0-555.svg?style=flat-square&amp;labelColor=0B57D0" alt="Версия 0.5.0" /></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-555.svg?style=flat-square&amp;labelColor=0078D6&amp;logo=windows&amp;logoColor=white" alt="Windows" />
  <img src="https://img.shields.io/badge/offline--first-yes-555.svg?style=flat-square&amp;labelColor=188038" alt="Offline-first" />
  <img src="https://img.shields.io/badge/Electron-31-555.svg?style=flat-square&amp;labelColor=47848F&amp;logo=electron&amp;logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/React-18-555.svg?style=flat-square&amp;labelColor=20232A&amp;logo=react&amp;logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/SQLite-local-555.svg?style=flat-square&amp;labelColor=003B57&amp;logo=sqlite&amp;logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/TypeScript-5-555.svg?style=flat-square&amp;labelColor=3178C6&amp;logo=typescript&amp;logoColor=white" alt="TypeScript" />
</p>

<p align="center">
  <a href="https://krwg.github.io/metrika/demo/"><strong>▶ Онлайн-демо</strong></a> ·
  <a href="https://github.com/krwg/metrika/releases/tag/v0.5.0"><strong>Скачать установщик Windows</strong></a> ·
  <a href="#быстрый-старт">Быстрый старт</a> ·
  <a href="docs/USER_GUIDE.md">Руководство</a> ·
  <a href="docs/ARCHITECTURE.md">Архитектура</a>
</p>

<p align="center">
  <img src="docs/assets/readme/divider.svg" alt="" width="520" />
</p>

## Обзор

**Metrika Home** — настольная система складского учёта для мастерских, лабораторий, малых складов и домашней кладовой комплектующих. Она связывает каталог, сканер штрихкодов, карту ячеек, складские операции, ревизии, сборочные проекты, пополнение и аналитику в одной **локальной базе SQLite**.

**0.5 Home** — линейка offline-first: для ежедневной работы не нужны сервер и облачный вход. Расширенный контур (организации, документы, CRM, внутренний ЭДО) работает на той же машине — это не hosted SaaS.

| Для кого | Чем не является |
| --- | --- |
| Один ПК как источник правды по остаткам | Обязательный облачный SaaS |
| Размещение товара сканером | Замена сертифицированного оператора ЭДО / УКЭП |
| Небольшие команды и личные склады | Мультисайтовый ERP без своего сервера |

### Что нового в публичном установщике Home [0.5]

- **Свежая установка = пустой лаунчер** — без демо-организации, без предзасеянных пользователей и паролей  
- **Первого администратора задаёте вы** при создании организации (имя, логин, пароль)  
- **Новая иконка** — ярлык, панель задач, трей и установщик  
- **Брендинг установщика** — продукт **Metrika**, файл `Metrika-Setup-0.5.0.exe`, путь установки без кириллицы  

## Возможности

### Ядро склада (реализовано)

| Область | Что умеет |
| --- | --- |
| **Каталог** | Несколько штрихкодов на товар, артикулы, вложенные категории с цветами, мин./макс. остатки, доп. поля, варианты, комплекты |
| **Поиск** | Префиксы: `#` штрихкод, `@` название, `!` категория, `=` ячейка, `<` остаток меньше N |
| **Хранение** | Склад → подсклад → карта ячеек, зоны, вместимость |
| **Операции** | Приёмка, расход, перемещение, пакетные акты, журнал ledger |
| **Сканер** | COM через `serialport`; режим «товар + ячейка (+1)» в любом порядке |
| **Ревизия** | Обход ячеек, факт vs учёт, корректировка расхождений |
| **Сборка** | Спецификация (BOM), тираж, резерв по ячейкам, комплектация ТСД, списание комплекта |
| **Закупки** | Поставщики, заказы, частичная приёмка, трекинг отправлений |
| **Импорт** | CSV с предпросмотром; существующие штрихкоды не перезаписываются |
| **Печать** | Этикетки Code 128 (`bwip-js`), печатные формы, опция ZPL |
| **Пополнение** | Расход 90 дней, срок поставки, страховой запас → CSV-план |
| **Аналитика** | Низкие остатки, ABC / XYZ, покрытие, сохранённые отчёты |
| **Бэкап** | Экспорт/импорт полной БД со страховкой перед заменой |

### Расширенный локальный контур (0.5)

В той же desktop-сборке, по-прежнему локально:

- Организации, пользователи, роли и права с привязкой к складам  
- Журнал документов (draft → posted → cancelled)  
- Окна CRM / клиентского портала (локальный транспорт; Remote HTTP — опционально и в рамках машины)  
- Внутренний журнал ЭДО и пакеты для оператора — **не** замена внешнего оператора УКЭП  
- MIAPI / webhooks / правила автоматизации для интеграций на вашем хосте  

<details>
<summary>Честные границы продукта</summary>

- Ежедневный offline-режим не требует аккаунта.  
- Открытые порты локальных API (MIAPI, CRM remote) — под вашим контролем на этом ПК.  
- Шифрование диска (BitLocker и аналоги) — зона ОС; см. [SECURITY.md](SECURITY.md).

</details>

## Превью интерфейса

Превью рабочих мест в визуальном языке приложения (иллюстративные; подписи как в русской UI по умолчанию).

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/readme/preview-overview.svg" alt="Обзор: KPI и складские операции" />
      <p align="center"><sub>Обзор — KPI и операции</sub></p>
    </td>
    <td width="50%">
      <img src="docs/assets/readme/preview-locations.svg" alt="Карта адресного хранения" />
      <p align="center"><sub>Хранение — склад → ячейки и вместимость</sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <p align="center">
        <img src="docs/assets/readme/preview-assembly.svg" alt="Проект сборки: BOM и статусы резерва" width="720" />
      </p>
      <p align="center"><sub>Проекты — BOM, доступность и резервирование</sub></p>
    </td>
  </tr>
</table>

> **Попробовать в браузере:** [онлайн-демо](https://krwg.github.io/metrika/demo/) (каталог · ячейки · размещение сканером).  
> Полный продукт: установщик Windows из [Releases](https://github.com/krwg/metrika/releases/tag/v0.5.0).

## Архитектура

```mermaid
flowchart TB
  subgraph Renderer["Renderer — React + Vite"]
    UI[Workspace pages]
    CRM[CRM / Client / Config windows]
  end

  subgraph Preload["Preload"]
    Bridge["contextBridge API"]
  end

  subgraph Main["Electron main"]
    IPC[IPC handlers]
    Reg[("registry · metrika-registry.db")]
    DB[("org warehouse · SQLite")]
    COM[serialport scanner]
    Print[bwip-js / print forms]
    Ext[MIAPI · CRM remote · automation]
  end

  UI --> Bridge
  CRM --> Bridge
  Bridge --> IPC
  IPC --> Reg
  IPC --> DB
  IPC --> COM
  IPC --> Print
  IPC --> Ext
```

Путь данных по умолчанию (Windows): `%APPDATA%\metrika\`  
(реестр организаций + отдельная БД на организацию). Свежая установка открывает **пустой** список организаций.

## Стек

| Роль | Технология | Назначение |
| --- | --- | --- |
| Оболочка | [Electron](https://www.electronjs.org/) 31 | Окна, NSIS-пакет |
| UI | [React](https://react.dev/) 18 + [Vite](https://vitejs.dev/) | Рабочее место, темы, i18n RU/EN |
| Язык | [TypeScript](https://www.typescriptlang.org/) 5 | Main + renderer |
| Данные | [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) | Локальный учёт и каталог |
| Устройства | [serialport](https://serialport.io/) | COM-сканеры / весы |
| Штрихкоды | [bwip-js](https://github.com/metafloor/bwip-js) | Этикетки Code 128 |
| CSV | [Papa Parse](https://www.papaparse.com/) | Импорт с предпросмотром |

## Быстрый старт

### Пользователям (Windows)

1. Скачайте **[Metrika-Setup-0.5.0.exe](https://github.com/krwg/metrika/releases/download/v0.5.0/Metrika-Setup-0.5.0.exe)**.  
2. Установите **Metrika Home** (ярлык и меню Пуск с новой иконкой).  
3. При первом запуске список организаций пуст — **Добавить…**, реквизиты и **ваш** администратор (имя, логин, пароль).  
4. Создайте склад и ячейки, затем товары (вручную или CSV).  
5. При желании укажите COM-сканер в Настройках.

Если переустанавливаете на том же ПК и всё ещё видите старые организации — очистите `%APPDATA%\metrika` (это локальные данные, не содержимое установщика).

### Требования (разработка)

- Windows 10 / 11  
- [Node.js](https://nodejs.org/) **20+** (LTS) и npm  
- Опционально: USB COM-сканер (клавиатурные сканеры тоже работают через поле ввода)

### Установка и запуск (разработка)

```powershell
git clone https://github.com/krwg/metrika.git
cd metrika
npm install
npm run rebuild
npm run dev
```

`rebuild` собирает нативные модули (`better-sqlite3`, `serialport`) под Electron.

### Сборка установщика Windows

```powershell
npm run build
npm run dist:win
```

Артефакт: `release/Metrika-Setup-<version>.exe` (в git не входит).

## Структура проекта

```text
metrika/
├── .github/            Шаблоны issue/PR, CI, Dependabot
├── src/main/           Electron main: БД, IPC, устройства, интеграции
├── src/renderer/       React UI, страницы, i18n, темы
├── scripts/            Headless self-tests (*-selftest.mjs)
├── docs/               Гайды + ACL + архитектура
├── build/              Иконки приложения (ICO / PNG / SVG / tray)
├── package.json        Скрипты, Electron Builder (NSIS → Metrika Home)
└── index.html          Вход Vite
```

## Roadmap

| Горизонт | Фокус |
| --- | --- |
| **0.5 Home** | Стабильный локальный склад, пустой first-run, брендированный установщик, бэкапы, CSV, этикетки |
| **0.6 (активно)** | Корректность остатков, ACL, hardening MIAPI/tray, self-tests/CI; далее распил модулей + частичный Rust |
| **Позже** | Опциональный server-контур портала; богаче печать; честные внешние адаптеры |
| **Не цели 0.x** | Облачный SaaS как обязательный режим; имитация оператора ЭДО; перепись UI без продуктовой нужды |

Полные заметки: [docs/ROADMAP.md](docs/ROADMAP.md) · [milestone 0.6](https://github.com/krwg/metrika/milestone/1)

## Участие

См. [CONTRIBUTING.md](CONTRIBUTING.md), [SUPPORT.md](SUPPORT.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). ACL: [docs/ACL.md](docs/ACL.md). Канонический язык README — английский; при смене структуры синхронизируйте `README.ru.md`.

## Лицензия

[GNU General Public License v3.0](LICENSE).

Сообщения о безопасности: [GitHub Security Advisory](https://github.com/krwg/metrika/security/advisories) или [krwg](https://github.com/krwg). Подробности: [SECURITY.md](SECURITY.md).

---

<p align="center">
  <img src="docs/assets/readme/logo.svg" alt="" width="40" height="40" /><br />
  <sub>Metrika Home [0.5] · локальный склад · <a href="https://github.com/krwg">krwg</a></sub>
</p>
