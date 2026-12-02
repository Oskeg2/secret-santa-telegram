# 🎅 Secret Santa Telegram Bot

A Telegram bot for running Secret Santa games. Participants join through a personal invite link, the organizer starts the draw, and everyone receives their recipient privately.

## Features

- Create a Secret Santa game in a private chat with the bot
- Share a unique invite link with friends
- Join with one tap
- View the participant list
- Remove participants before the draw
- Run a random draw with no one assigned to themselves
- Send each participant their recipient in a private Telegram message
- Persistent JSON storage on a Render disk

## Run locally

1. Create a bot with [@BotFather](https://t.me/BotFather) and copy its token.
2. Install Node.js 20 or newer.
3. Run:

```bash
npm install
BOT_TOKEN=your_telegram_bot_token npm start
```

On Windows PowerShell:

```powershell
$env:BOT_TOKEN="your_telegram_bot_token"
npm start
```

## Deploy on Render

1. Push this repository to GitHub.
2. In Render choose **New → Blueprint** and select this repository (or create a Background Worker manually).
3. Render reads `render.yaml`. Add the secret `BOT_TOKEN` in the service environment.
4. Keep the persistent disk mounted at `/var/data`.
5. Deploy. The service must stay running as a **Background Worker**, not a Static Site.

## Bot commands

- `/start` — open the bot
- `/new` — create a new game
- `/help` — show instructions
- `/cancel` — cancel the current game (organizer only)

**Important:** each participant must open the bot and press Start before the draw, otherwise Telegram may prevent the bot from sending them a private message.
