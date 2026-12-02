# 🎅 Secret Santa Telegram

Анимированное Telegram Mini App + бот для проведения «Тайного Санты».

## Что умеет
- Создавать комнаты и приглашать друзей по ссылке или коду
- Показывать список участников
- Запускать жеребьёвку организатором
- Исключать назначение участника самому себе
- Отправлять каждому его результат в личные сообщения бота
- Хранить данные в PostgreSQL
- Проверять подпись Telegram Mini App перед доступом к API

## Деплой на Render
1. Открой Render и выбери **New → Blueprint**.
2. Подключи репозиторий `Oskeg2/secret-santa-telegram`. Render прочитает `render.yaml` и создаст Web Service и PostgreSQL.
3. В Environment сервиса добавь:
   - `BOT_TOKEN` — токен, полученный у [@BotFather](https://t.me/BotFather)
   - `BOT_USERNAME` — username бота без символа @
   - `WEBAPP_URL` — публичный HTTPS-адрес созданного Render Web Service, например `https://secret-santa-telegram.onrender.com`
4. Нажми Deploy. После изменения переменных перезапусти сервис.
5. В чате с @BotFather выполни `/setmenubutton`, выбери своего бота, укажи тот же HTTPS URL и название кнопки «Открыть Санту».
6. Открой бота в Telegram и нажми Start.

## Важно
Каждый участник должен хотя бы один раз открыть бота и нажать Start — Telegram не разрешает боту первым начинать личный диалог. Не публикуй `BOT_TOKEN` и не добавляй его в GitHub.

## Локальный запуск
Нужны Node.js 20+ и PostgreSQL. Выполни `npm install`, задай `BOT_TOKEN`, `BOT_USERNAME`, `WEBAPP_URL` и `DATABASE_URL`, затем `npm start`.
