import assert from "node:assert/strict";
import { test } from "node:test";

import { H12, H24, LAYOUTS, formatTime, frame, parseOffset, readZone } from "../src/clock.js";

const utc = (text) => new Date(text + "Z");

// What the display says, as "zone time date" for each line.
function lines(now, info, format) {
  const texts = frame(utc(now), readZone(info), format).map((element) => element.text);
  return [texts.slice(0, 3).join(" "), texts.slice(3).join(" ")];
}

const NEW_YORK = { abbr: "EST", offset: "-05:00" };

test("midnight and noon", () => {
  const cases = [
    ["00:00:00", "00:00:00", "12:00:00A"],
    ["00:59:59", "00:59:59", "12:59:59A"],
    ["01:02:03", "01:02:03", "1:02:03A"],
    ["11:59:59", "11:59:59", "11:59:59A"],
    ["12:00:00", "12:00:00", "12:00:00P"],
    ["13:00:00", "13:00:00", "1:00:00P"],
    ["23:59:59", "23:59:59", "11:59:59P"]
  ];

  for (const [time, h24, h12] of cases) {
    assert.equal(formatTime(utc("2026-12-25T" + time), H24), h24);
    assert.equal(formatTime(utc("2026-12-25T" + time), H12), h12);
  }
});

test("Eastern time in winter and summer", () => {
  assert.deepEqual(lines("2026-12-26T01:28:41", NEW_YORK, H24), ["EST 20:28:41 DEC 25", "UTC 01:28:41 DEC 26"]);
  assert.deepEqual(lines("2026-12-26T01:28:41", NEW_YORK, H12), ["EST 8:28:41P DEC25", "UTC 1:28:41A DEC26"]);
  assert.deepEqual(lines("2026-07-04T03:59:59", { abbr: "EDT", offset: "-04:00" }, H24), ["EDT 23:59:59 JUL 3", "UTC 03:59:59 JUL 4"]);
});

test("each line has its own date across a new year and a leap day", () => {
  assert.deepEqual(lines("2027-01-01T04:59:59", NEW_YORK, H24), ["EST 23:59:59 DEC 31", "UTC 04:59:59 JAN 1"]);
  assert.deepEqual(lines("2027-01-01T05:00:00", NEW_YORK, H24), ["EST 00:00:00 JAN 1", "UTC 05:00:00 JAN 1"]);
  assert.deepEqual(lines("2026-12-31T15:00:00", { abbr: "JST", offset: "+09:00" }, H24), ["JST 00:00:00 JAN 1", "UTC 15:00:00 DEC 31"]);
  assert.deepEqual(lines("2028-03-01T02:00:00", NEW_YORK, H24), ["EST 21:00:00 FEB 29", "UTC 02:00:00 MAR 1"]);
});

test("offsets that are not whole hours", () => {
  assert.equal(lines("2026-12-25T18:30:00", { abbr: "IST", offset: "+05:30" }, H24)[0], "IST 00:00:00 DEC 26");
  assert.equal(lines("2026-12-25T18:14:59", { abbr: "NPT", offset: "+05:45" }, H24)[0], "NPT 23:59:59 DEC 25");
  assert.equal(lines("2026-12-25T03:29:59", { abbr: "NST", offset: "-03:30" }, H24)[0], "NST 23:59:59 DEC 24");
});

test("offsets are read with their sign, and anything else is refused", () => {
  assert.equal(parseOffset("-05:00"), -300);
  assert.equal(parseOffset("-03:30"), -210);
  assert.equal(parseOffset("+00:00"), 0);
  assert.equal(parseOffset("+12:45"), 765);
  assert.equal(parseOffset("+14:00"), 840);

  for (const bad of [undefined, null, "", "05:00", "+5:00", "+0530", "Z", "+05:30 "]) {
    assert.equal(parseOffset(bad), null);
  }

  assert.equal(readZone({ abbr: "EST" }), null);
  assert.equal(readZone({ abbr: "", offset: "-05:00" }), null);
  assert.equal(readZone({ offset: "-05:00" }), null);
});

test("four-letter zones shorten the date, and longer names are cut to four", () => {
  const alaska = { abbr: "AKST", offset: "-09:00" };
  assert.deepEqual(lines("2026-12-26T05:28:41", alaska, H24), ["AKST 20:28:41 DEC25", "UTC 05:28:41 DEC26"]);
  assert.deepEqual(lines("2026-12-26T05:28:41", alaska, H12), ["AKST 8:28:41P 25", "UTC 5:28:41A 26"]);

  const azores = { abbr: "AZOST", offset: "+00:00" };
  assert.equal(readZone(azores).name, "AZOS");
  assert.equal(lines("2026-07-04T12:00:00", azores, H12)[0], "AZOS 12:00:00P 4");
});

test("both lines share their columns, local on top", () => {
  for (const [abbr, size] of [["EST", "short"], ["AKST", "long"], ["AZOST", "long"]]) {
    for (const format of [H24, H12]) {
      const elements = frame(utc("2026-12-25T12:00:00"), readZone({ abbr: abbr, offset: "-05:00" }), format);
      const layout = LAYOUTS[format][size];
      const columns = [layout.zoneLeft, layout.timeRight, layout.dateRight];

      assert.deepEqual(elements.map((element) => element.x), columns.concat(columns));
      assert.deepEqual(elements.map((element) => element.y), [0, 0, 0, 7, 7, 7]);
      assert.equal(new Set(elements.map((element) => element.id)).size, 6);
    }
  }
});
