// Calendar-date helpers.
// A "date key" is a plain "YYYY-MM-DD" string. Dates are stored in Mongo as
// UTC midnight of that calendar day (what `new Date("2026-03-05")` gives), so
// results never depend on the server's timezone. "Today" is today in India.

const { WEEK_OFF_DAYS } = require("../config/policy");

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 330 * 60 * 1000;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const isDateKey = (value) =>
  typeof value === "string" &&
  DATE_KEY_RE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

const toDate = (key) => new Date(`${key}T00:00:00.000Z`);

// Stored Date (UTC midnight) -> "YYYY-MM-DD"
const toKey = (date) => new Date(date).toISOString().slice(0, 10);

const todayKey = () => new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);

const addDays = (key, days) => toKey(toDate(key).getTime() + days * DAY_MS);

const daysBetween = (fromKey, toKeyValue) =>
  Math.round((toDate(toKeyValue) - toDate(fromKey)) / DAY_MS);

const isWeekOff = (key) => WEEK_OFF_DAYS.includes(toDate(key).getUTCDay());

const monthKey = (key) => key.slice(0, 7); // "YYYY-MM"

// Number of months from monthA to monthB ("2026-01" -> "2026-03" = 2)
const monthsBetween = (fromMonth, toMonth) => {
  const [fy, fm] = fromMonth.split("-").map(Number);
  const [ty, tm] = toMonth.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
};

// Joining date as a key, for dates stored by older code (with a time part)
// shift to IST first so the calendar day is right.
const istKeyOf = (date) => new Date(new Date(date).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

/* ───────── times of day (IST) ───────── */

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const isTime = (value) => typeof value === "string" && TIME_RE.test(value);

// "10:45" -> 645
const timeToMinutes = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

// 645 -> "10:45"
const minutesToTime = (mins) => {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

// The instant of a date key + "HH:mm" in India
const istDateTime = (key, time) =>
  new Date(toDate(key).getTime() + timeToMinutes(time) * 60000 - IST_OFFSET_MS);

// Minutes since midnight (IST) of an instant
const istMinutesOf = (date) => {
  const d = new Date(new Date(date).getTime() + IST_OFFSET_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};

module.exports = {
  isTime,
  timeToMinutes,
  minutesToTime,
  istDateTime,
  istMinutesOf,
  isDateKey,
  toDate,
  toKey,
  todayKey,
  addDays,
  daysBetween,
  isWeekOff,
  monthKey,
  monthsBetween,
  istKeyOf,
};
