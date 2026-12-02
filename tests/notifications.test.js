// Unit tests for local daily quest reminder logic (node:test)
const test = require("node:test");
const assert = require("node:assert/strict");
const Notify = require("../notifications.js");

test("parseTime validates HH:MM and falls back to 19:00 on invalid inputs", () => {
  assert.deepEqual(Notify.parseTime("20:05"), { hours: 20, minutes: 5, text: "20:05" });
  assert.deepEqual(Notify.parseTime("7:30"), { hours: 7, minutes: 30, text: "07:30" });
  assert.deepEqual(Notify.parseTime("invalid"), { hours: 19, minutes: 0, text: "19:00" });
  assert.deepEqual(Notify.parseTime("25:90"), { hours: 19, minutes: 0, text: "19:00" });
});

test("shouldNotifyToday triggers only when enabled, granted, pending > 0, past target time, and not already sent today", () => {
  const afterTarget = new Date(2026, 11, 1, 19, 15, 0);
  const beforeTarget = new Date(2026, 11, 1, 18, 45, 0);
  const base = {
    enabled: true,
    permission: "granted",
    time: "19:00",
    now: afterTarget,
    todayKey: "2026-12-01",
    lastSentDay: null,
    pendingCount: 2,
    totalCount: 5
  };

  assert.equal(Notify.shouldNotifyToday(base), true);
  assert.equal(Notify.shouldNotifyToday({ ...base, enabled: false }), false);
  assert.equal(Notify.shouldNotifyToday({ ...base, permission: "denied" }), false);
  assert.equal(Notify.shouldNotifyToday({ ...base, pendingCount: 0 }), false);
  assert.equal(Notify.shouldNotifyToday({ ...base, totalCount: 0, pendingCount: 0 }), false);
  assert.equal(Notify.shouldNotifyToday({ ...base, lastSentDay: "2026-12-01" }), false);
  assert.equal(Notify.shouldNotifyToday({ ...base, now: beforeTarget }), false);
});

test("nextTriggerDate schedules today when before target time and tomorrow when at or past target time", () => {
  const morning = new Date(2026, 11, 1, 10, 0, 0);
  const nextSameDay = Notify.nextTriggerDate(morning, "19:00");
  assert.equal(Notify.localDayKey(nextSameDay), "2026-12-01");
  assert.equal(nextSameDay.getHours(), 19);

  const evening = new Date(2026, 11, 1, 20, 0, 0);
  const nextTomorrow = Notify.nextTriggerDate(evening, "19:00");
  assert.equal(Notify.localDayKey(nextTomorrow), "2026-12-02");
  assert.equal(nextTomorrow.getHours(), 19);
});

test("buildReminderPayload formats singular/plural French messages with streak and boss details", () => {
  const single = Notify.buildReminderPayload({
    pendingCount: 1,
    totalCount: 4,
    streak: 3,
    bossName: "Dame Fatigue",
    bossActive: true,
    todayKey: "2026-12-01"
  });
  assert.equal(single.title, "1 quête t'attend encore aujourd'hui");
  assert.match(single.body, /Progression du jour : 3\/4\./);
  assert.match(single.body, /série de 3 jours/);
  assert.match(single.body, /Frappe Dame Fatigue/);

  const multi = Notify.buildReminderPayload({
    pendingCount: 3,
    totalCount: 5,
    streak: 0,
    bossActive: false,
    todayKey: "2026-12-01"
  });
  assert.equal(multi.title, "3 quêtes t'attendent encore aujourd'hui");
  assert.equal(multi.data.url, "./#quetes");
});

test("setTime resets lastSentDay when rescheduled later today and sendTestNotification works via Notification fallback", async () => {
  const mem = {};
  const created = [];
  global.localStorage = {
    getItem: k => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); }
  };
  global.Notification = function (title, opts) {
    if (opts && opts.actions) throw new TypeError("Actions not supported on direct Notification");
    created.push({ title, opts });
  };
  global.Notification.permission = "granted";

  const today = Notify.localDayKey(new Date());
  mem[Notify.KEY] = JSON.stringify({ enabled: true, time: "00:05", lastSentDay: today });

  const now = new Date();
  const futureMinutes = Math.min(23 * 60 + 59, now.getHours() * 60 + now.getMinutes() + 10);
  const hh = String(Math.floor(futureMinutes / 60)).padStart(2, "0");
  const mm = String(futureMinutes % 60).padStart(2, "0");
  if (now.getHours() * 60 + now.getMinutes() < 23 * 60 + 50) {
    await Notify.setTime(hh + ":" + mm);
    assert.equal(Notify.getStatus().lastSentDay, null);
  }

  const res = await Notify.sendTestNotification();
  assert.equal(res.ok, true);
  assert.equal(created.length, 1);
  assert.equal(created[0].opts.actions, undefined);
  await Notify.setEnabled(false);
});
