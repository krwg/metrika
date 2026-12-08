<p align="center">
  <img src="docs/assets/readme/logo.png" width="88" height="88" alt="Metrika" />
</p>

<h1 align="center">Metrika</h1>

<p align="center">
  <strong>Складской учёт для Windows.</strong>
  <br />
  Каталог, хранение, складские операции и сборка — со складским движком на Rust.
</p>

<p align="center">
  <a href="README.md">🇺🇸 English</a> ·
  <a href="https://github.com/krwg/metrika/releases">Скачать</a> ·
  <a href="docs/USER_GUIDE.md">Документация</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-GPL--3.0-555?style=flat-square&labelColor=2F6FED" alt="GPL-3.0" />
  <img src="https://img.shields.io/badge/version-0.6.3-555?style=flat-square&labelColor=0B57D0" alt="Version 0.6.3" />
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-555?style=flat-square&labelColor=0078D6&logo=windows&logoColor=white" alt="Windows 10/11" />
  <img src="https://img.shields.io/badge/Electron-31-555?style=flat-square&labelColor=47848F&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/React-18-555?style=flat-square&labelColor=20232A&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Rust-stock%20engine-555?style=flat-square&labelColor=DEA584&logo=rust&logoColor=black" alt="Rust" />
  <img src="https://img.shields.io/badge/SQLite-555?style=flat-square&labelColor=003B57&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/TypeScript-5-555?style=flat-square&labelColor=3178C6&logo=typescript&logoColor=white" alt="TypeScript" />
</p>

---

## Обзор

Metrika — настольное приложение для Windows для учёта физических остатков.

Оно объединяет каталог, адресное хранение, сканирование штрихкодов, складские движения, закупки, сборку и отчёты в одной системе на SQLite — горячие пути остатков идут через движок на **Rust** (`metrika-core` / `metrika-napi`) под Electron.

Приложение рассчитано на малые склады, мастерские, лаборатории, кладовые комплектующих и компании, которым нужен структурированный складской учёт без обязательного облачного SaaS.

Та же информация подробнее доступна **внутри приложения**: **Система → Информация** (у оператора — кнопка **Справка** в шапке АРМ).

### Принципы

| Принцип | Реализация |
|:--|:--|
| Хранение в SQLite | Данные склада лежат в базах SQLite на компьютере установки. |
| Rust там, где важно | Леджер, перемещения, комплекты, ABC и пополнение предпочитают native-движок. |
| Единый источник правды | Один ПК — основной носитель данных приложения. |
| Ориентация на сканер | Штрихкоды закрывают и идентификацию товара, и размещение в ячейке. |
| Контроль доступа | Организации, роли и права с привязкой к складам. |
| Расширяемость | Опциональные интеграции, автоматизация и внешние обработки (`.mep`). |

### Границы

Metrika заточена под складские операции, а не под замену всех бизнес-систем.

| Входит в контур | Вне контура |
|:--|:--|
| Учёт на одном ПК | Обязательная облачная инфраструктура |
| Небольшие команды и самостоятельные операторы | Мультисайтовый ERP без своего сервера |
| Внутренние документные сценарии | Сервисы сертифицированного оператора ЭДО / УКЭП |
| Складские операции по штрихкоду | Внешняя регуляторная сертификация |

## Возможности

### Каталог и хранение

| Модуль | Функции |
|:--|:--|
| Каталог | Артикулы, несколько штрихкодов на позицию, вложенные категории, доп. поля, варианты и комплекты |
| Поиск | Префиксы по штрихкоду, названию, категории, ячейке и низкому остатку |
| Хранение | Склады, подуровни, карта ячеек, зоны и вместимость |
| Движения | Приход, расход, перемещение, пакетные акты и история |
| Ревизия | Обход ячеек, сравнение с учётом, пакетная корректировка расхождений |
| Импорт | CSV с предпросмотром; существующие штрихкоды пропускаются |
| Печать | Этикетки Code 128, печатные формы, опционально ZPL |
| Резервные копии | Полный экспорт/импорт БД со страховкой перед заменой |

### Складская автоматизация

**Сканирование штрихкодов**

COM-сканеры подключаются через `serialport`. Режим «товар + ячейка» принимает коды в любом порядке: оператор фиксирует размещение с корректировкой остатка на единицу.

**Сборка и производство**

- Спецификация (BOM).
- Настраиваемый тираж.
- Резервы материалов по ячейкам.
- Отбор с ТСД.
- Списание комплектующих и закрытие комплекта.

**Закупки и пополнение**

- Справочник поставщиков.
- Заказы поставщику.
- Частичная приёмка.
- Трекинг отправлений.
- План пополнения по расходу за 90 дней, сроку поставки и страховому запасу.
- Выгрузка плана в CSV.

### Внешние обработки (`.mep`)

Установка одного файла `.mep` в **Настройки → Дополнительные обработки**. Обработка открывает свою форму (окно или вкладка) и обращается к каталогу только через `window.mepHost` — чтение, проверка proposal, запись после явного подтверждения. Без сырого SQL; цены и фото вне allowlist.

Если в `plugin.json` указан `repository` (URL GitHub или `owner/repo`), в том же разделе настроек можно:

- открыть **README** обработки в окне с полным рендером markdown (как заметки к релизу приложения);
- **проверить** GitHub Releases на более новый `.mep` и **скачать** его в хранилище текущей организации.

Формат и API хоста: [`docs/plugins-mep.md`](docs/plugins-mep.md). Пример: [Chat Agent](https://github.com/krwg/chat-agent).

### Отчёты и аналитика

- Контроль низких остатков.
- Классификация ABC / XYZ (горячий путь на Rust).
- Покрытие запасом.
- План пополнения по расходу, сроку поставки и страховому запасу (горячий путь на Rust).
- Сохранённые отчёты.

### Складской движок на Rust

В Metrika 0.6 native-ядро склада написано на **Rust** и подключено к Electron через **N-API** (`crates/metrika-core`, `crates/metrika-napi`):

- Свой доступ к SQLite для мутаций остатков и целостности леджера.
- Count delta, многострочные перемещения, резерв / списание комплектов, пути с партиями.
- ABC и пополнение на native-стороне.
- По умолчанию `core.engine=rust` с автоматическим откатом на TypeScript, если addon недоступен.

Оболочка desktop — **Electron + React**. Производительная складская математика — в Rust; это native-ставка версии 0.6.

### Организации и доступ

Metrika поддерживает несколько организаций, у каждой — свои пользователи, роли и права по складам.

Журнал документов идёт по жизненному циклу:

`Черновик → Проведён → Отменён`

Внутренний журнал ЭДО и пакеты для оператора предназначены для внутренних сценариев и **не** заменяют внешнего сертифицированного оператора ЭДО / УКЭП.

### Синтаксис поиска

| Префикс | Цель |
|:--:|:--|
| `#` | Штрихкод |
| `@` | Название |
| `!` | Категория |
| `=` | Ячейка |
| `<` | Остаток ниже заданного значения |

## Архитектура

Metrika использует Electron как оболочку, React для интерфейса, SQLite для хранения и Rust для складского ядра.

Интерфейс, привилегированные операции desktop, native-движок и доступ к БД разделены.

```mermaid
flowchart TB
    subgraph Renderer["Renderer · React + Vite"]
        UI["Рабочие страницы"]
    end

    subgraph Preload["Preload"]
        Bridge["contextBridge API"]
    end

    subgraph Main["Electron main"]
        IPC["IPC-обработчики"]
        Registry[("Реестр")]
        DB[("БД организации")]
        Rust["metrika-napi · Rust stock engine"]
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

### Организация данных

Данные приложения:

```text
%APPDATA%\metrika\
```

В каталоге — реестр установки и отдельные складские БД по организациям. Установленные `.mep` копируются по организации:

```text
%APPDATA%\metrika\plugins\org-{organizationId}\{pluginId}\
```

Свежая установка открывает **пустой** список организаций. Демо-организация, предзасеянные пользователи и пароль администратора по умолчанию не создаются.

### Bridge внешних обработок

Формы `.mep` грузятся в Electron `webview` с отдельным preload. Форма видит только `window.mepHost`: чтение каталога, validate/apply proposal, настройки в scope обработки, синхронизация темы/языка и опциональный `ai.proxyFetch`. API к SQLite и Rust-ядру остаются в main за сессией и правами. Подробнее: [`docs/plugins-mep.md`](docs/plugins-mep.md).

### Типовой сценарий

```mermaid
sequenceDiagram
    participant Operator as Оператор
    participant UI as Metrika
    participant Main as Electron main
    participant DB as SQLite

    Operator->>UI: Сканирует товар и ячейку
    UI->>Main: IPC корректировка остатка (+1)
    Main->>DB: Пишет леджер и баланс

    Operator->>UI: Создаёт заказ на сборку
    UI->>Main: Резерв BOM по ячейкам
    Main->>DB: Обновляет регистр резервов

    Operator->>UI: Отбор / списание комплекта
    Main->>DB: Фиксирует расход и статус проекта
```

### Развёртывание

Для ежедневной работы не нужны аккаунт и hosted-бэкенд.

Опциональные API-порты и интеграции остаются под контролем хоста.

Шифрование диска — зона ОС. Подробности: [SECURITY.md](SECURITY.md).

## Стек

| Слой | Технология | Назначение |
|:--|:--|:--|
| Оболочка | [Electron 31](https://www.electronjs.org/) | Окна и пакет Windows |
| UI | [React 18](https://react.dev/) + [Vite](https://vitejs.dev/) | Рабочее место, темы, i18n |
| Язык | [TypeScript 5](https://www.typescriptlang.org/) | Main и renderer |
| БД | [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) | Каталог, леджер, хранение |
| Native stock engine | [Rust](https://www.rust-lang.org/) + N-API (`metrika-core` / `metrika-napi`) | Леджер, перемещения, комплекты, ABC, пополнение |
| Оборудование | [serialport](https://serialport.io/) | COM-сканеры и весы |
| Штрихкоды | [bwip-js](https://github.com/metafloor/bwip-js) | Этикетки Code 128 |
| CSV | [Papa Parse](https://www.papaparse.com/) | Импорт с предпросмотром |

## Быстрый старт

### Установка

**Требования**

- Windows 10 или Windows 11.
- Для установщика отдельный runtime не нужен.

**Установка Metrika**

1. Скачайте [установщик Windows](https://github.com/krwg/metrika/releases).
2. Запустите установщик.
3. Откройте Metrika из меню Пуск или с ярлыка.
4. Нажмите **Добавить…**, чтобы создать первую организацию.
5. Укажите название организации и создайте учётную запись администратора.
6. Создайте склад, подуровни и ячейки.
7. Добавьте товары вручную или через CSV.

Первый запуск — с пустым списком организаций. Учётные данные администратора задаются при создании организации.

**Данные предыдущей установки**

Если после переустановки остаются старые организации, каталог данных можно очистить вручную:

```text
%APPDATA%\metrika\
```

Это данные пользователя; установщик их сам не затирает. Перед очисткой сделайте резервную копию.

### Среда разработки

**Предусловия**

- Windows 10 / 11.
- [Node.js 20+](https://nodejs.org/) (LTS).
- npm.
- По желанию: USB COM-сканер.

Клавиатурный wedge тоже работает через поле ввода приложения.

**Клонирование и установка**

```powershell
git clone https://github.com/krwg/metrika.git
cd metrika

npm install
npm run rebuild
npm run build:native
npm run dev
```

Назначение native-шагов:

| Команда | Назначение |
|:--|:--|
| `npm run rebuild` | Пересборка native-модулей Electron (`better-sqlite3`, `serialport`). |
| `npm run build:native` | Сборка Rust-движка (`metrika-napi`). |

Rust-движок предпочтителен для целостности леджера. Если native недоступен, используется TypeScript-реализация.

Подготовка одним шагом:

```powershell
npm run dev:prepare
```

### Первичная настройка склада

Типичный порядок:

1. **Хранение** — склад, подуровни и ячейки; по возможности адресные штрихкоды.
2. **Категории** — структура каталога и цвета для карты хранения.
3. **Товары** — вручную или импорт CSV.
4. **Сканер** — COM-порт и скорость в Настройках.

Документация:

- [Быстрый старт](docs/GETTING_STARTED.md)
- [Руководство пользователя](docs/USER_GUIDE.md)
- В приложении: **Система → Информация**

## Сборка

### Установщик Windows

```powershell
npm run build
npm run dist:win
```

Артефакт:

```text
release/Metrika-Setup-<version>.exe
```

Сборочные артефакты в Git не входят.

### Портативный пакет

Распакованный пакет без NSIS:

```powershell
npm run package:win
```

### Самопроверки

```powershell
npm run test:all
```

Headless-тесты SQLite, ACL и складских операций в `scripts/`.

## Структура репозитория

```text
metrika/
├── .github/           Шаблоны issue/PR, CI, Dependabot
├── src/
│   ├── main/          Electron main, БД, IPC, устройства
│   └── renderer/      React UI, страницы, i18n, темы
├── crates/            Rust stock engine и N-API addon
├── scripts/           Headless self-tests
├── docs/              Быстрый старт и руководство
├── build/             Иконки и лицензии
├── package.json       Скрипты и Electron Builder
└── index.html         Вход Vite
```

## Участие

Приветствуются вклад в:

- складские и сканерные сценарии;
- онбординг и удобство;
- автотесты;
- документацию и локализацию.

Крупные архитектурные изменения — сначала issue, потом реализация.

### Рабочий процесс

1. Форк и ветка от `main`.
2. Установка зависимостей и native-модулей:

   ```powershell
   npm install
   npm run rebuild
   npm run dev
   ```

3. Нужные `npm run test:*` или полный набор:

   ```powershell
   npm run test:all
   ```

4. Pull request с мотивацией, реализацией и шагами проверки.

Политики:

- [CONTRIBUTING.md](CONTRIBUTING.md)
- [SUPPORT.md](SUPPORT.md)
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

Канонический язык README — английский. При смене структуры или формулировок синхронизируйте [README.ru.md](README.ru.md).

## Безопасность

Уязвимости — через закрытый [GitHub Security Advisory](https://github.com/krwg/metrika/security/advisories).

Подробности: [SECURITY.md](SECURITY.md).

## Лицензия

Metrika распространяется под [GNU General Public License v3.0](LICENSE).

Использование, изучение, изменение и распространение — на условиях GPL-3.0.

---

<p align="center">
  <img src="docs/assets/readme/logo.png" width="36" height="36" alt="Metrika" />
  <br />
  <sub>Metrika · Складской учёт для Windows</sub>
  <br />
  <sub><a href="https://github.com/krwg">krwg</a></sub>
</p>
