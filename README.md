# Task Tracker

Фронтенд-проект для практики в Fusion.

## Страницы

- `/` — стартовая страница с заголовком «Добро пожаловать в Task tracker» и кнопкой-ссылкой Dashboard. Переход на `/dashboard` выполняется без перезагрузки страницы, мышью или с клавиатуры (Tab, Enter).
- `/dashboard` — самостоятельная минимальная страница с заголовком Dashboard, пока без управления задачами. Доступна по прямой ссылке и после перезагрузки; кнопка Back браузера возвращает к приветствию после перехода со стартовой страницы.

## Запуск

```sh
mise trust
mise install
mise run install
mise run install-hooks
mise run dev
```

Регистрация в Fusion использует эту папку как корень Git-проекта. Точка входа приложения находится в `apps/web/src/main.tsx`.

## Проверки

| Команда                   | Проверки                                                                                                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mise run check:quick`    | Oxlint, oxfmt и TypeScript                                                                                                                                                  |
| `mise run check:files`    | Файловые проверки hk, включая ShellCheck и Hadolint                                                                                                                         |
| `mise run check:push`     | Быстрые проверки всего проекта, Knip, jactionlint, поиск секретов и Conventional Commits                                                                                    |
| `mise run check:security` | jactionlint, Betterleaks по файлам и Git-истории, OSV-Scanner по lockfile                                                                                                   |
| `mise run check`          | Полная проверка, включая Vitest, проверку закреплённых навыков, Playwright со скриншотами, HTTP-контракт, актуальность генерации TypeSpec/Orval, сборку и Docker smoke test |

Для полного запуска нужны Chromium (`mise run test:e2e:install`), запущенный Docker и доступ к базе OSV. HTTP-контракт проверяет статический `/health.json` через реальный HTTP-запрос. Обновление спецификации и SDK выполняется командой `pnpm run generate`.

В GitHub Actions проверка `check` покрывает push и PR, `head-browser` проверяет точный коммит PR, `security` запускается по расписанию. Если репозиторий будет опубликован, обязательность этих проверок настраивается в правилах ветки GitHub.
