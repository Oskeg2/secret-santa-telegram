const { Telegraf, Markup } = require("telegraf");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const token = process.env.BOT_TOKEN;
if (!token) {
  console.error("Missing BOT_TOKEN environment variable.");
  process.exit(1);
}

const bot = new Telegraf(token);
const dataFile = process.env.DATA_FILE || path.join(process.cwd(), "data.json");
const sessions = new Map();

function loadStore() {
  try {
    return JSON.parse(fs.readFileSync(dataFile, "utf8"));
  } catch {
    return { games: {} };
  }
}

let store = loadStore();

function saveStore() {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  const temp = dataFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(store, null, 2));
  fs.renameSync(temp, dataFile);
}

function makeCode() {
  return crypto.randomBytes(5).toString("hex");
}

function isOrganizer(game, userId) {
  return String(game.organizerId) === String(userId);
}

function getGameByCode(code) {
  return store.games[code];
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"]/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
  }[c]));
}

function gameKeyboard(code, game, userId) {
  const rows = [];
  if (game.status === "open") {
    rows.push([Markup.button.callback("👥 Участники", `players:${code}`)]);
    if (isOrganizer(game, userId)) {
      rows.push([Markup.button.callback("🎲 Провести жеребьёвку", `draw:${code}`)]);
      rows.push([Markup.button.callback("🔗 Ссылка-приглашение", `invite:${code}`)]);
      rows.push([Markup.button.callback("🗑 Отменить игру", `cancel:${code}`)]);
    }
  } else {
    rows.push([Markup.button.callback("👥 Участники", `players:${code}`)]);
  }
  return Markup.inlineKeyboard(rows);
}

function gameText(game) {
  const status = game.status === "open" ? "🟢 Набор участников" : "🎁 Жеребьёвка проведена";
  return `🎄 <b>${escapeHtml(game.title)}</b>\n\n${status}\n👥 Участников: <b>${game.participants.length}</b>\n\n${game.status === "open" ? "Приглашай друзей по ссылке и запускай жеребьёвку, когда все присоединятся!" : "Результаты отправлены участникам в личные сообщения 🤫"}`;
}

async function sendGame(ctx, code, game) {
  return ctx.reply(gameText(game), {
    parse_mode: "HTML",
    ...gameKeyboard(code, game, ctx.from.id)
  });
}

bot.start(async (ctx) => {
  const payload = ctx.startPayload;
  if (payload && payload.startsWith("join_")) {
    const code = payload.slice(5);
    const game = getGameByCode(code);
    if (!game || game.status !== "open") {
      return ctx.reply("😕 Эта игра уже недоступна. Попроси организатора прислать актуальную ссылку.");
    }
    const user = ctx.from;
    if (game.participants.some((p) => String(p.id) === String(user.id))) {
      return ctx.reply("Ты уже участвуешь! 🎅", gameKeyboard(code, game, user.id));
    }
    game.participants.push({
      id: user.id,
      name: [user.first_name, user.last_name].filter(Boolean).join(" "),
      username: user.username || null
    });
    saveStore();
    await ctx.reply(`🎉 <b>Ты в игре «${escapeHtml(game.title)}»!</b>\n\nКогда организатор проведёт жеребьёвку, я пришлю тебе имя получателя в личные сообщения. 🤫`, { parse_mode: "HTML" });
    try {
      await bot.telegram.sendMessage(game.organizerId, `➕ ${escapeHtml(user.first_name)} присоединился(ась). Всего участников: ${game.participants.length}`, { parse_mode: "HTML" });
    } catch {}
    return;
  }
  await ctx.reply(
    "🎅 <b>Добро пожаловать в Тайного Санту!</b>\n\nСоздай игру, отправь друзьям ссылку и устройте праздничную жеребьёвку. Каждый узнает своего получателя только в личном сообщении.",
    {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([[Markup.button.callback("✨ Создать игру", "create")], [Markup.button.callback("❔ Как это работает", "how")]])
    }
  );
});

bot.command("new", async (ctx) => {
  sessions.set(ctx.from.id, { step: "title" });
  await ctx.reply("🎄 Как назовём вашу игру? Например: «Тайный Санта 2026»");
});

bot.command("help", async (ctx) => {
  await ctx.reply("🎅 <b>Как играть</b>\n\n1. Нажми «Создать игру».\n2. Отправь друзьям ссылку-приглашение.\n3. Все участники нажимают Start и вступают.\n4. Организатор запускает жеребьёвку.\n5. Каждый получает имя своего получателя в личку.\n\nКоманда /new создаёт новую игру.", { parse_mode: "HTML" });
});

bot.command("cancel", async (ctx) => {
  const active = Object.entries(store.games).find(([, g]) => isOrganizer(g, ctx.from.id) && g.status === "open");
  if (!active) return ctx.reply("У тебя нет активной игры, которую можно отменить.");
  delete store.games[active[0]];
  saveStore();
  sessions.delete(ctx.from.id);
  await ctx.reply("Игра отменена. Если захочешь начать заново — /new 🎄");
});

bot.action("create", async (ctx) => {
  await ctx.answerCbQuery();
  sessions.set(ctx.from.id, { step: "title" });
  await ctx.reply("🎄 Как назовём вашу игру? Например: «Тайный Санта 2026»");
});

bot.action("how", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply("✨ Создай игру → поделись ссылкой → соберите участников → проведи жеребьёвку. Я отправлю каждому его пару лично, а остальные её не увидят. Для личного сообщения каждый участник должен хотя бы раз открыть бота и нажать Start.");
});

bot.on("text", async (ctx, next) => {
  const session = sessions.get(ctx.from.id);
  if (!session || session.step !== "title" || ctx.message.text.startsWith("/")) return next();
  const title = ctx.message.text.trim().slice(0, 60);
  if (title.length < 2) return ctx.reply("Название слишком короткое. Напиши ещё раз:");
  const code = makeCode();
  store.games[code] = {
    title,
    organizerId: ctx.from.id,
    organizerName: ctx.from.first_name,
    status: "open",
    participants: [{
      id: ctx.from.id,
      name: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" "),
      username: ctx.from.username || null
    }],
    createdAt: new Date().toISOString()
  };
  saveStore();
  sessions.delete(ctx.from.id);
  const me = await bot.telegram.getMe();
  const link = `https://t.me/${me.username}?start=join_${code}`;
  await ctx.reply(
    `<b>🎄 Игра создана: ${escapeHtml(title)}</b>\n\n🔗 <a href="${link}">Ссылка для участников</a>\n\nОтправь её друзьям. Когда все вступят, нажми «Провести жеребьёвку».\n\n<i>Важно: каждый участник должен открыть бота по ссылке и нажать Start.</i>`,
    { parse_mode: "HTML", ...gameKeyboard(code, store.games[code], ctx.from.id), link_preview_options: { is_disabled: true } }
  );
});

bot.action(/^players:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const code = ctx.match[1];
  const game = getGameByCode(code);
  if (!game) return ctx.reply("Игра не найдена.");
  const list = game.participants.map((p, i) => `${i + 1}. ${escapeHtml(p.name)}${p.username ? ` (@${escapeHtml(p.username)})` : ""}`).join("\n") || "Пока никого нет";
  const buttons = isOrganizer(game, ctx.from.id) && game.status === "open"
    ? game.participants.filter(p => String(p.id) !== String(game.organizerId)).map(p => [Markup.button.callback(`➖ ${p.name.slice(0, 25)}`, `remove:${code}:${p.id}`)])
    : [];
  await ctx.reply(`👥 <b>${escapeHtml(game.title)}</b>\n\n${list}\n\nВсего: ${game.participants.length}`, { parse_mode: "HTML", ...Markup.inlineKeyboard([...buttons, [Markup.button.callback("↻ Обновить", `players:${code}`)]]) });
});

bot.action(/^remove:([^:]+):(\d+)$/, async (ctx) => {
  const [, code, id] = ctx.match;
  const game = getGameByCode(code);
  if (!game || !isOrganizer(game, ctx.from.id) || game.status !== "open") return ctx.answerCbQuery("Недоступно", { show_alert: true });
  game.participants = game.participants.filter(p => String(p.id) !== id);
  saveStore();
  await ctx.answerCbQuery("Участник удалён");
  await ctx.reply("Участник удалён из игры. 👥");
});

bot.action(/^invite:(.+)$/, async (ctx) => {
  const code = ctx.match[1];
  const game = getGameByCode(code);
  if (!game || !isOrganizer(game, ctx.from.id)) return ctx.answerCbQuery("Нет доступа", { show_alert: true });
  const me = await bot.telegram.getMe();
  const link = `https://t.me/${me.username}?start=join_${code}`;
  await ctx.answerCbQuery();
  await ctx.reply(`🔗 Ссылка на игру «${escapeHtml(game.title)}»:\n${link}`, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
});

bot.action(/^draw:(.+)$/, async (ctx) => {
  const code = ctx.match[1];
  const game = getGameByCode(code);
  if (!game || !isOrganizer(game, ctx.from.id)) return ctx.answerCbQuery("Только организатор может начать жеребьёвку.", { show_alert: true });
  if (game.status !== "open") return ctx.answerCbQuery("Жеребьёвка уже проведена.", { show_alert: true });
  if (game.participants.length < 2) return ctx.answerCbQuery("Нужно минимум два участника.", { show_alert: true });

  await ctx.answerCbQuery("Провожу жеребьёвку…");
  const people = [...game.participants];
  // A random cyclic shift of a shuffled list guarantees nobody gets themselves.
  for (let i = people.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [people[i], people[j]] = [people[j], people[i]];
  }
  const shift = crypto.randomInt(1, people.length);
  const assignments = people.map((giver, i) => ({ giver, receiver: people[(i + shift) % people.length] }));
  game.status = "drawn";
  game.drawnAt = new Date().toISOString();
  game.assignments = assignments.map(a => ({ giverId: a.giver.id, receiverId: a.receiver.id }));
  saveStore();

  let sent = 0;
  const failed = [];
  for (const { giver, receiver } of assignments) {
    try {
      await bot.telegram.sendMessage(giver.id,
        `🎁 <b>Жеребьёвка состоялась!</b>\n\nВ игре «${escapeHtml(game.title)}» ты даришь подарок:\n\n✨ <b>${escapeHtml(receiver.name)}</b>\n\n🤫 Никому не рассказывай — это секрет!`,
        { parse_mode: "HTML" }
      );
      sent++;
    } catch {
      failed.push(giver.name);
    }
  }
  const failedText = failed.length
    ? `\n\n⚠️ Не удалось отправить личное сообщение: ${failed.map(escapeHtml).join(", ")}. Попроси их открыть бота и нажать Start до следующей игры.`
    : "";
  await ctx.reply(`🎉 <b>Жеребьёвка завершена!</b>\n\nУчастников: ${people.length}\nСообщения отправлены: ${sent}\n\nКаждый получил своего Тайного Санту. Не раскрывай пары! 🤫${failedText}`, { parse_mode: "HTML" });
});

bot.catch((err) => console.error("Bot error:", err));
bot.launch().then(() => console.log("🎅 Secret Santa bot is running."));

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
