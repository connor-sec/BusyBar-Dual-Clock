// What the clock shows: times, dates, zones and layout. Nothing here talks to the bar, so it can be tested.

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

const WHITE = "#FFFFFFFF";
const DIM_WHITE = "#FFFFFF99";
const GREEN = "#AAFF00FF";
const DIM_GREEN = "#AAFF0099";

export const H24 = "24h";
export const H12 = "12h";

// Where things go on the 72 px display, by time format and by the length of the zone name.
// The date gives way when there is no room: first its space, then its month.
export const LAYOUTS = {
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
export function formatTime(d, format) {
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
export function parseOffset(offset) {
  const match = /^([+-])(\d\d):(\d\d)$/.exec(offset);

  if (!match) {
    return null;
  }

  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

// The bar's answer about its time zone → what the clock needs, or null if it makes no sense.
export function readZone(info) {
  const offset = parseOffset(info.offset);
  return info.abbr && offset !== null ? { name: info.abbr.slice(0, ZONE_LETTERS), offset: offset } : null;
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

export function frame(now, zone, format) {
  // The local zone sets the columns for both lines, so that they stay aligned.
  const layout = zone.name.length > 3 ? LAYOUTS[format].long : LAYOUTS[format].short;
  const local = new Date(now.getTime() + zone.offset * 60000);

  return line("local", 0, layout, zone.name, local, format, WHITE, DIM_WHITE).concat(
    line("utc", 7, layout, "UTC", now, format, GREEN, DIM_GREEN)
  );
}
