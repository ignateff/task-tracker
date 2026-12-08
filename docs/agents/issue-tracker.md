# Issue tracker: GitHub

Issues и спеки для этого репозитория живут в GitHub Issues. Все операции — через `gh` CLI.

## Соглашения

- **Создать issue**: `gh issue create --title "..." --body "..."`. Многострочное тело — через heredoc.
- **Прочитать issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **Список issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` с фильтрами `--label` и `--state`.
- **Сделать issue подзадачей родителя**: `gh issue create --parent <parent> ...` или `gh issue edit <parent> --add-sub-issue <child>` (`gh` 2.94+). На более старых версиях — `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, как в разделе «Блокировки» ниже). Если sub-issues недоступны — строка `Part of #<parent>` в начале тела.
- **Комментарий**: `gh issue comment <number> --body "..."`
- **Метки**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Закрыть**: `gh issue close <number> --comment "..."`

Репозиторий определяется из `git remote -v`; `gh` делает это сам при запуске внутри клона.

## Pull requests как поверхность триажа

**PRs как источник запросов: нет.** _(Поставьте `yes`, если этот репозиторий считает внешние PR фича-реквестами; `/triage` читает этот флаг.)_

При `yes` PR проходят те же метки и состояния, что и issues, через аналоги `gh pr`:

- **Прочитать PR**: `gh pr view <number> --comments` и `gh pr diff <number>`.
- **Список внешних PR для триажа**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Комментарий / метки / закрытие**: `gh pr comment`, `gh pr edit --add-label` / `--remove-label`, `gh pr close`.

GitHub использует общее пространство номеров для issues и PR, поэтому `#42` может быть любым из них: уточняйте через `gh pr view 42`, при неудаче — `gh issue view 42`.

## Когда скилл говорит «опубликовать в issue tracker»

Создать GitHub issue.

## Когда скилл говорит «получить нужный тикет»

Прочитать его способом из раздела «Прочитать issue».

## Wayfinding

Используется `/wayfinder`. **Карта** — один issue с меткой `wayfinder:map`, хранящий тело с разделами Notes / Decisions-so-far / Fog. **Дочерний тикет** — issue, связанный с картой как GitHub sub-issue. Где sub-issues недоступны, добавить дочерний тикет в task list в теле карты и строку `Part of #<map>` в начало тела тикета. Метки: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). После взятия тикет назначается на ведущего разработчика.

- **Блокировки**: нативные GitHub dependencies — каноническое, видимое в UI представление. Добавить ребро: `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, где `<blocker-db-id>` — числовой **database id** блокера (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`), а не `#number` или `node_id`. GitHub отдаёт `issue_dependencies_summary.blocked_by` (только открытые блокеры — живой гейт). Где dependencies недоступны — строка `Blocked by: #<n>, #<n>` в начале тела. Тикет разблокирован, когда все блокеры закрыты.
- **Frontier-запрос**: открытые дочерние тикеты карты в её порядке, отбросить те, у кого есть открытый блокер (`issue_dependencies_summary.blocked_by > 0` или открытый issue в строке `Blocked by`) либо assignee; первый по порядку карты побеждает.
- **Claim**: `gh issue edit <n> --add-assignee @me` — первая запись сессии.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, затем `gh issue close <n>`, затем добавить указатель на контекст (gist + ссылка) в Decisions-so-far карты.
