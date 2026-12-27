import { id as APP_ID } from "./appmeta/manifest.json";
import { H12, H24, LAYOUTS, frame, readZone } from "./clock.js";

const API = "http://localhost/api/";

const SAVED_FORMAT = "time_format";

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
    const next = readZone(info);

    if (next) {
      zone = next;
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
