import { id as APP_ID } from "./appmeta/manifest.json";

const API = "http://localhost/api/";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

const WHITE = "#FFFFFFFF";
const DIM_WHITE = "#FFFFFF99";
const GREEN = "#AAFF00FF";
const DIM_GREEN = "#AAFF0099";

const H24 = "24h";
const H12 = "12h";
const SAVED_FORMAT = "time_format";

// Where things go on the 72 px display, by time format and by the length of the zone name.
// The date gives way when there is no room: first its space, then its month.
const LAYOUTS = {
  "24h": {
    short: { zoneLeft: 1, timeRight: 45, dateRight: 72, date: spacedDate }, // EST  20:28:41  DEC 25
    long: { zoneLeft: 0, timeRight: 48, dateRight: 73, date: tightDate } // AKST 20:28:41 DEC25
  },
  "12h": {
    short: { zoneLeft: 1, timeRight: 48, dateRight: 73, date: tightDate }, // EST  8:28:41P DEC25
    long: { zoneLeft: 0, timeRight: 53, dateRight: 72, date: dayOnly } // AKST 8:28:41P  25
  }
};

// The few longer names, such as AZOST, are cut to fit.
const ZONE_LETTERS = 4;

function pad(n) {
  return n < 10 ? "0" + n : String(n);
}

// Both lines read their Date with the UTC accessors: local time is passed in already shifted by its offset.
function formatTime(d, format) {
  const hours = d.getUTCHours();
  const rest = ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds());

  if (format === H12) {
    return String(hours % 12 || 12) + rest + (hours < 12 ? "A" : "P");
  }

  return pad(hours) + rest;
}

function spacedDate(d) {
  return MONTHS[d.getUTCMonth()] + " " + d.getUTCDate();
}

function tightDate(d) {
  return MONTHS[d.getUTCMonth()] + d.getUTCDate();
}

function dayOnly(d) {
  return String(d.getUTCDate());
}

// "-05:00" → -300
function parseOffset(offset) {
  const match = /^([+-])(\d\d):(\d\d)$/.exec(offset);

  if (!match) {
    return null;
  }

  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

function text(id, value, x, y, align, font, color) {
  return { id: id, type: "text", display: "front", text: value, x: x, y: y, align: align, font: font, color: color, timeout: 0 };
}

function line(id, y, layout, name, date, format, color, dateColor) {
  return [
    text(id + "-zone", name, layout.zoneLeft, y, "top_left", "small", color),
    text(id + "-time", formatTime(date, format), layout.timeRight, y, "top_right", "small", color),
    text(id + "-date", layout.date(date), layout.dateRight, y, "top_right", "small", dateColor)
  ];
}

function frame(now, zone, format) {
  // The local zone sets the columns for both lines, so that they stay aligned.
  const layout = zone.name.length > 3 ? LAYOUTS[format].long : LAYOUTS[format].short;
  const local = new Date(now.getTime() + zone.offset * 60000);

  return line("local", 0, layout, zone.name, local, format, WHITE, DIM_WHITE).concat(
    line("utc", 7, layout, "UTC", now, format, GREEN, DIM_GREEN)
  );
}

// The format last shown, and what the setting was at that time.
function loadFormat() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_FORMAT));

    if (saved && LAYOUTS[saved.shown]) {
      return saved;
    }
  } catch (e) {
    console.log("saved format error", e);
  }

  return { shown: H24, setting: H24 };
}

function saveFormat(format) {
  try {
    localStorage.setItem(SAVED_FORMAT, JSON.stringify(format));
  } catch (e) {
    console.log("saved format error", e);
  }
}

function main() {
  let stopped = false;
  let drawing = false;
  let shownFrame = "";
  let rejectedStatus = 0;
  // Used only until the bar has given its time zone.
  let zone = { name: "LOC", offset: -new Date().getTimezoneOffset() };
  let format = loadFormat();
  let refreshedMinute = -1;
  let timerId;

  async function updateZone() {
    const resp = await fetch(API + "time/timezone");

    if (!resp.ok) {
      console.log("time zone rejected", resp.status);
      return;
    }

    const info = await resp.json();
    const offset = parseOffset(info.offset);

    if (info.abbr && offset !== null) {
      zone = { name: info.abbr.slice(0, ZONE_LETTERS), offset: offset };
    } else {
      console.log("time zone not understood", JSON.stringify(info));
    }
  }

  // Apps cannot write their settings, so Start / Pause keeps its choice in local storage.
  // Whichever was changed last counts: a setting that is not what it was replaces that choice.
  async function updateFormat() {
    const resp = await fetch(API + "apps/settings?app_id=" + APP_ID);

    if (!resp.ok) {
      console.log("settings rejected", resp.status);
      return;
    }

    const setting = (await resp.json()).values.time_format;

    if (LAYOUTS[setting] && setting !== format.setting) {
      format = { shown: setting, setting: setting };
      saveFormat(format);
    }
  }

  // The zone changes with daylight saving time, and both can change in the bar's settings: read them every minute.
  async function refresh() {
    const minute = new Date().getMinutes();

    if (minute === refreshedMinute) {
      return;
    }

    refreshedMinute = minute;

    try {
      await updateZone();
    } catch (e) {
      console.log("time zone error", e);
    }

    try {
      await updateFormat();
    } catch (e) {
      console.log("settings error", e);
    }
  }

  async function updateDisplay() {
    if (stopped || drawing) {
      return;
    }

    drawing = true;

    try {
      await refresh();

      if (stopped) {
        return;
      }

      const elements = frame(new Date(), zone, format.shown);
      const next = JSON.stringify(elements);

      if (next === shownFrame) {
        return;
      }

      const resp = await fetch(API + "display/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ application_name: APP_ID, elements: elements })
      });

      if (resp.ok) {
        shownFrame = next;
        rejectedStatus = 0;
      } else if (resp.status !== rejectedStatus) {
        // Draws are refused during a BUSY session, for example. Log once per status, not every second.
        rejectedStatus = resp.status;
        console.log("draw rejected", resp.status);
      }
    } catch (e) {
      console.log("clock error", e);
    } finally {
      drawing = false;
    }
  }

  function stop() {
    if (stopped) {
      return;
    }

    stopped = true;

    if (timerId !== undefined) {
      clearTimeout(timerId);
    }

    // Removing the last listener closes the app after this handler returns.
    setTimeout(unbind, 0);
  }

  function toggleFormat() {
    format = { shown: format.shown === H24 ? H12 : H24, setting: format.setting };
    saveFormat(format);

    // Show it now rather than at the next second.
    clearTimeout(timerId);
    tick();
  }

  const unbind = listen("input", function (event) {
    if (stopped || event.action !== "short") {
      return;
    }

    if (event.key === "back") {
      stop();
    } else if (event.key === "start") {
      toggleFormat();
    }
  });

  // Schedule each tick just after the next second starts, so the display stays in step with the clock.
  function tick() {
    if (drawing) {
      // The last draw is still running: check again shortly instead of skipping this second.
      timerId = setTimeout(tick, 50);
      return;
    }

    updateDisplay();
    timerId = setTimeout(tick, 1000 - (Date.now() % 1000) + 20);
  }

  tick();
}

main();
