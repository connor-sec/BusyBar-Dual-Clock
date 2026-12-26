import { id as APP_ID } from "./appmeta/manifest.json";

const API = "http://localhost/api/";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

const WHITE = "#FFFFFFFF";
const DIM_WHITE = "#FFFFFF99";
const GREEN = "#AAFF00FF";
const DIM_GREEN = "#AAFF0099";

// Where things go on the 72 px display. A zone name of 4 letters leaves no room for a space in the date.
const SHORT_ZONE = { zoneLeft: 1, timeRight: 45, dateRight: 72, dateGap: " " }; // EST  20:28:41  DEC 25
const LONG_ZONE = { zoneLeft: 0, timeRight: 48, dateRight: 73, dateGap: "" }; // AKST 20:28:41 DEC25

// The few longer names, such as AZOST, are cut to fit.
const ZONE_LETTERS = 4;

function pad(n) {
  return n < 10 ? "0" + n : String(n);
}

// Both lines read their Date with the UTC accessors: local time is passed in already shifted by its offset.
function formatTime(d) {
  return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds());
}

function formatDate(d, gap) {
  return MONTHS[d.getUTCMonth()] + gap + d.getUTCDate();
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

function line(id, y, layout, name, date, color, dateColor) {
  return [
    text(id + "-zone", name, layout.zoneLeft, y, "top_left", "small", color),
    text(id + "-time", formatTime(date), layout.timeRight, y, "top_right", "small", color),
    text(id + "-date", formatDate(date, layout.dateGap), layout.dateRight, y, "top_right", "small", dateColor)
  ];
}

function frame(now, zone) {
  // The local zone sets the columns for both lines, so that they stay aligned.
  const layout = zone.name.length > 3 ? LONG_ZONE : SHORT_ZONE;
  const local = new Date(now.getTime() + zone.offset * 60000);

  return line("local", 0, layout, zone.name, local, WHITE, DIM_WHITE).concat(
    line("utc", 7, layout, "UTC", now, GREEN, DIM_GREEN)
  );
}

function main() {
  let stopped = false;
  let drawing = false;
  let shownFrame = "";
  let rejectedStatus = 0;
  // Used only until the bar has given its time zone.
  let zone = { name: "LOC", offset: -new Date().getTimezoneOffset() };
  let zoneMinute = -1;
  let timerId;

  // The zone changes with daylight saving time and with the bar's settings, so it is read again every minute.
  async function updateZone() {
    const minute = new Date().getMinutes();

    if (minute === zoneMinute) {
      return;
    }

    zoneMinute = minute;

    try {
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
    } catch (e) {
      console.log("time zone error", e);
    }
  }

  async function updateDisplay() {
    if (stopped || drawing) {
      return;
    }

    drawing = true;

    try {
      await updateZone();

      if (stopped) {
        return;
      }

      const elements = frame(new Date(), zone);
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

  const unbind = listen("input", function (event) {
    if (event.key === "back" && event.action === "short") {
      stop();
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
