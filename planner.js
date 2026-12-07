"use strict";

const get = id => document.getElementById(id);
const editor = get("editor");
const form = get("form");
const fields = form.elements;
const storageKey = "penelope-week-v1";
const kinds = {
  School: ["🎒", "#eee7ff"],
  Home: ["🏡", "#e4f5e9"],
  Class: ["🎨", "#fff0d7"],
  Playdate: ["🛝", "#ffe5f0"],
  Other: ["⭐", "#e2f3fb"],
};
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const fullDate = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const clockTime = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const quarterHours = Array.from({ length: (22 - 7) * 4 + 1 }, (_, index) =>
  [7 + Math.floor(index / 4), (index % 4) * 15].map(value => String(value).padStart(2, "0")).join(":"));

function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return clockTime.format(new Date(2000, 0, 1, hour, minute));
}

function shift(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function weekStart(date) {
  return shift(date, -((date.getDay() + 6) % 7));
}

function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, "0")).join("-");
}

const challenges = [
  ["🌙", "Did you snuggle into bed by 8:15 tonight?"],
  ["🍽️", "Did you gobble up your dinner in 30 minutes today?"],
  ["🤸", "Did you stretch like a cat for 20 minutes today?"],
  ["📚", "Did you go on 2 book adventures today?"],
  ["💧", "Did you sip your way through 2 cups of water today?"],
  ["🤝", "Did you say hello and make a new friend today?"],
  ["🎹", "Did your fingers dance on the piano keys while you practiced today?"],
  ["🧸", "Did you tuck five toys back into their homes today?"],
  ["🔎", "Did you spot three things outside that made you say “Whoa!” today?"],
  ["✨", "Did you tell someone one thing that made you proud today?"],
  ["💌", "Did you do one little thing to make someone smile today?"],
];
const starsKey = "penelope-challenge-stars-v1";
const starButton = get("earn-star");

function renderChallenge() {
  const today = new Date();
  const day = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86_400_000;
  const [icon, task] = challenges[((day % challenges.length) + challenges.length) % challenges.length];
  let count = 0;
  let completed = false;
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (key?.startsWith(starsKey + ":")) count++;
    }
    completed = localStorage.getItem(`${starsKey}:${dateKey(today)}`) === "earned";
    get("star-error").hidden = true;
  } catch {
    get("star-error").textContent = "Stars can’t be saved because browser storage is unavailable.";
    get("star-error").hidden = false;
  }
  get("challenge-icon").textContent = icon;
  get("challenge-task").textContent = task;
  const total = `⭐ ${count} ${count === 1 ? "star" : "stars"} earned`;
  if (get("star-count").textContent !== total) get("star-count").textContent = total;
  starButton.textContent = completed ? "Star earned! ⭐" : "I did it! ⭐";
  starButton.disabled = completed || !get("star-error").hidden;
  starButton.dataset.date = dateKey(today);
}

starButton.addEventListener("click", () => {
  const today = dateKey(new Date());
  if (today !== starButton.dataset.date) {
    renderChallenge();
    return;
  }
  try {
    localStorage.setItem(`${starsKey}:${today}`, "earned");
    renderChallenge();
  } catch {
    get("star-error").textContent = "Your star couldn’t be saved. Try again.";
    get("star-error").hidden = false;
  }
});
window.addEventListener("storage", event => {
  if (event.key === null || event.key.startsWith(starsKey + ":")) renderChallenge();
});

let selected = new Date();
let editDate;
let editing;
let noticeTimer;
let schedule;

function showNotice(message) {
  get("notice").textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { get("notice").textContent = ""; }, 3600);
}

function storeSchedule() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(schedule));
    return true;
  } catch {
    showNotice("Browser storage is unavailable. Changes last until you close this page.");
    return false;
  }
}

function sampleWeek(start) {
  const examples = [
    [["School day", "08:30", "School"], ["Story time", "19:00", "Home"]],
    [["School day", "08:30", "School"], ["Dance class", "16:00", "Class"]],
    [["School day", "08:30", "School"], ["Art club", "15:30", "Class"], ["Pajamas & a story", "19:00", "Home"]],
    [["School day", "08:30", "School"], ["Playground playdate", "16:00", "Playdate"]],
    [["School day", "08:30", "School"], ["Family movie night", "18:00", "Home"]],
    [["Library visit", "10:00", "Other"], ["Playdate at the park", "14:00", "Playdate"]],
    [["Pancake breakfast", "09:00", "Home"]],
  ];
  return Object.fromEntries(examples.map((entries, day) => [
    dateKey(shift(start, day)),
    entries.map(([title, time, kind], index) => ({ title, time, kind, id: `sample-${day}-${index}`, sample: true })),
  ]));
}

try {
  schedule = JSON.parse(localStorage.getItem(storageKey));
} catch {
  schedule = null;
}
if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) {
  schedule = sampleWeek(weekStart(selected));
  storeSchedule();
}

function entriesFor(date) {
  const key = dateKey(date);
  const repeats = (schedule.weekly || []).filter(entry =>
    entry.start <= key && entry.repeatDays.includes(date.getDay()));
  return [...(schedule[key] || []), ...repeats];
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function renderDay() {
  get("day-date").textContent = fullDate.format(selected);
  get("day-title").textContent = dateKey(selected) === dateKey(new Date()) ? "Today’s adventures" : `${weekday.format(selected)}’s adventures`;
  const activities = get("activities");
  activities.replaceChildren();
  const entries = [...entriesFor(selected)].sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
  if (!entries.length) activities.append(element("p", "empty", "Nothing planned yet. What sounds fun?"));
  for (const entry of entries) {
    const [icon, tint] = kinds[entry.kind] || kinds.Other;
    const row = element("button", "activity");
    row.style.setProperty("--tint", tint);
    const badge = element("span", "icon", icon);
    badge.setAttribute("aria-hidden", "true");
    const label = element("span", "", entry.title);
    const detail = entry.repeatDays ? " · Repeats weekly" : entry.sample ? " · Example" : "";
    label.append(element("small", "", entry.kind + detail));
    row.append(badge, label);
    if (entry.time) {
      const time = element("time", "", formatTime(entry.time));
      time.dateTime = entry.time;
      row.append(time);
    }
    row.addEventListener("click", () => openEditor(selected, entry));
    activities.append(row);
  }
}

function renderPrompt() {
  const now = new Date();
  const tomorrow = shift(now, 1);
  const name = weekday.format(tomorrow);
  get("prompt").textContent = now.getHours() >= 18
    ? `Before bedtime, what should we put on the calendar for ${name}?`
    : `Have something fun coming up on ${name}? Add it here.`;
}

function render(focusSelected = false) {
  const start = weekStart(selected);
  get("range").textContent = `${shortDate.format(start)} – ${shortDate.format(shift(start, 6))}, ${shift(start, 6).getFullYear()}`;
  const days = get("days");
  days.replaceChildren();
  const todayKey = dateKey(new Date());
  for (let offset = 0; offset < 7; offset++) {
    const date = shift(start, offset);
    const active = dateKey(date) === dateKey(selected);
    const count = entriesFor(date).length;
    const button = element("button", "day");
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", `${fullDate.format(date)}, ${count} ${count === 1 ? "activity" : "activities"}`);
    if (dateKey(date) === todayKey) button.setAttribute("aria-current", "date");
    button.append(element("span", "weekday", weekday.format(date).slice(0, 3)), element("strong", "", date.getDate()), element("small", "", dateKey(date) === todayKey ? "Today" : count ? `${count} ${count === 1 ? "plan" : "plans"}` : "Free"));
    button.addEventListener("click", () => { selected = date; render(true); });
    days.append(button);
    if (active && focusSelected) button.focus();
  }
  renderDay();
  renderPrompt();
}

const repeatDays = get("repeat-days");
const dayOptions = Array.from({ length: 7 }, (_, offset) => {
  const date = new Date(2024, 0, 1 + offset);
  const label = element("label", "weekday-option");
  const checkbox = element("input");
  checkbox.type = "checkbox";
  checkbox.value = date.getDay();
  checkbox.setAttribute("aria-label", weekday.format(date));
  label.append(checkbox, weekday.format(date).slice(0, 3));
  get("weekday-options").append(label);
  return checkbox;
});

function updateRepeatFields() {
  repeatDays.hidden = !fields.weekly.checked;
  for (const checkbox of dayOptions) checkbox.setCustomValidity("");
}

fields.weekly.addEventListener("change", updateRepeatFields);
repeatDays.addEventListener("change", updateRepeatFields);

function openEditor(date, entry) {
  editDate = date;
  editing = entry;
  get("editor-title").textContent = entry ? "Edit activity" : "Add activity";
  get("editor-date").textContent = fullDate.format(date);
  get("remove").hidden = !entry;
  get("remove").textContent = entry?.repeatDays ? "Delete series" : "Delete activity";
  get("repeat-note").hidden = !entry?.repeatDays;
  fields.title.value = entry?.title || "";
  fields.title.setCustomValidity("");
  const savedTime = entry?.time || "";
  fields.time.replaceChildren(element("option", "", "No time"));
  fields.time.firstElementChild.value = "";
  if (savedTime && !quarterHours.includes(savedTime)) {
    const current = element("option", "", "Keep saved time");
    current.value = savedTime;
    fields.time.append(current);
  }
  for (const value of quarterHours) {
    const option = element("option", "", formatTime(value));
    option.value = value;
    fields.time.append(option);
  }
  fields.time.value = savedTime;
  fields.kind.value = entry?.kind || "Home";
  fields.weekly.checked = Boolean(entry?.repeatDays);
  const selectedDays = entry?.repeatDays || [date.getDay()];
  for (const checkbox of dayOptions) checkbox.checked = selectedDays.includes(Number(checkbox.value));
  updateRepeatFields();
  editor.showModal();
  fields.title.focus();
}

function finishEdit(message) {
  const saved = storeSchedule();
  selected = editDate;
  editor.close();
  render(true);
  if (saved) showNotice(message);
}

fields.title.addEventListener("input", () => fields.title.setCustomValidity(""));
function removeEditedEntry() {
  if (!editing) return;
  const bucket = editing.repeatDays ? "weekly" : dateKey(editDate);
  schedule[bucket] = schedule[bucket].filter(entry => entry.id !== editing.id);
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const title = fields.title.value.trim();
  if (!title) {
    fields.title.setCustomValidity("Enter an activity name.");
    fields.title.reportValidity();
    return;
  }
  const repeating = fields.weekly.checked;
  const days = dayOptions.filter(checkbox => checkbox.checked).map(checkbox => Number(checkbox.value));
  if (repeating && !days.length) {
    dayOptions[0].setCustomValidity("Choose at least one weekday.");
    dayOptions[0].reportValidity();
    return;
  }
  const entry = { id: editing?.id || globalThis.crypto?.randomUUID?.() || String(Date.now()), title, time: fields.time.value, kind: fields.kind.value };
  const bucket = repeating ? "weekly" : dateKey(editDate);
  if (repeating) {
    entry.start = editing?.start || dateKey(editDate);
    entry.repeatDays = days;
  }
  removeEditedEntry();
  (schedule[bucket] ||= []).push(entry);
  finishEdit(repeating ? "Weekly activity saved!" : "Activity saved!");
});
get("remove").addEventListener("click", () => {
  removeEditedEntry();
  finishEdit(editing.repeatDays ? "Weekly series deleted." : "Activity deleted.");
});
get("close").addEventListener("click", () => editor.close());
get("add").addEventListener("click", () => openEditor(selected));
get("plan").addEventListener("click", () => openEditor(shift(new Date(), 1)));
get("today").addEventListener("click", () => { selected = new Date(); render(); });
get("prev").addEventListener("click", () => { selected = shift(selected, -7); render(); });
get("next").addEventListener("click", () => { selected = shift(selected, 7); render(); });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    render();
    renderChallenge();
  }
});
setInterval(() => {
  renderPrompt();
  renderChallenge();
}, 30_000);
render();
renderChallenge();
