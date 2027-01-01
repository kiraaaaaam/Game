# 2048 × PokéAPI

[![CI/CD](https://github.com/kiraaaaaam/Game/actions/workflows/ci-cd.yml/badge.svg?branch=master)](https://github.com/kiraaaaaam/Game/actions/workflows/ci-cd.yml)

**Опубликованное приложение:** https://kiraaaaaam.github.io/Game/

Браузерная игра **2048** на React + TypeScript с интеграцией **PokéAPI**, коллекцией покемонов, выбором талисмана партии, светлой/тёмной темой и клиентской маршрутизацией.

## Возможности

- Игровое поле 4×4 с управлением с клавиатуры, автоматическим сохранением прогресса, рекорда и списка целей в `localStorage`.
- Каталог покемонов из PokéAPI (`/catalog`) с фильтрацией по стихии, поиском и сохранением состояния в URL (`?type=...&q=...`).
- Детальная карточка покемона (`/pokemon/:id`) с характеристиками, способностями, выбором талисмана и обработкой 404/ошибок сети с повторной загрузкой.
- Страница 404 для неизвестных адресов с навигацией обратно в рабочие разделы.
- Корректная работа прямых ссылок, перезагрузки страницы и открытия ссылок в новой вкладке на GitHub Pages (`404.html` SPA fallback и `BrowserRouter` `basename`).

## Скрипты

```bash
npm ci                 # Установка зависимостей
npm run dev            # Локальный dev-сервер (PokéAPI)
npm run dev:mock       # Локальный dev-сервер с локальным мок-сервером API
npm run lint           # Проверка линтером (ESLint)
npm run typecheck      # Проверка типов (TypeScript)
npm test               # Юнит- и компонентные тесты (Vitest + Testing Library)
npm run build          # Продакшн-сборка в dist/ (включая 404.html и .nojekyll)
npm run preview:static # Предпросмотр продакшн-сборки как на GitHub Pages
npm run test:e2e       # E2E-тесты Playwright на продакшн-сборке dist/
```

## CI/CD (GitHub Actions + GitHub Pages)

Конфигурация пайплайна хранится в [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml):

- **Триггеры:** создание/обновление pull request в `master` и каждый `push` в `master`.
- **Проверки:** `lint` (ESLint), `typecheck` (`tsc -b --force`), `unit-tests` (Vitest + RTL), `build` (продакшн-сборка `dist/`), `e2e` (Playwright на артефакте продакшн-сборки).
- **Единый артефакт сборки:** `e2e` и `deploy` используют один и тот же артефакт `production-build`, собранный на шаге `build`, без повторной сборки.
- **Публикация:** задача `deploy` запускается **только** при `push` в `master` после успешного прохождения всех пяти проверок; при падении любой проверки текущая опубликованная версия остаётся доступной.
- **Защита от гонок публикаций:** настроена `concurrency`-группа на уровне workflow (последовательное выполнение запусков в `master` с `cancel-in-progress: false` и отменой устаревших запусков в PR) и на уровне `deploy`.
- **Диагностика падений E2E:** при падении Playwright-тестов автоматически сохраняются HTML-отчёт (`playwright-report/`), трейсы, скриншоты и видео (`test-results/`) в артефакт `playwright-e2e-diagnostics`.
- **Безопасность и минимальные права:** права на уровне workflow сброшены (`permissions: {}`), проверкам выдано только `contents: read`, а `pages: write` и `id-token: write` — исключительно задаче `deploy`.
