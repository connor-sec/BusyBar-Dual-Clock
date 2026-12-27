# Dual Clock

A JavaScript app for [BUSY Bar](https://busy.bar) that shows your local time and UTC on the front display, one line each with the date, updating every second.

![Dual Clock showing local time in New York and UTC](screenshots/front-1@8x.png)

![Dual Clock in 12-hour time](screenshots/front-2@8x.png)

![Dual Clock showing local time in Tokyo and UTC](screenshots/front-3@8x.png)

## Features

- Local time in white and UTC in green, in 24-hour or 12-hour format.
- Local time is labeled with the time zone set on the BUSY Bar, such as EST or JST, and follows daylight saving time.
- Each line has its own date, since UTC is often a day ahead or behind.
- Each update lands just after the second changes.
- Works without Wi-Fi.

## Controls

- **Start / Pause:** switch between 24-hour and 12-hour time. The choice is kept after you quit.
- **Back:** quit.

## Settings

- **Time format:** 24-hour (default) or 12-hour. You can change it in **Setup** on the BUSY Bar or in the web interface. This setting and the Start / Pause button do the same thing, and whichever was changed last counts.

## Good to know

- In 12-hour time, `A` stands for AM and `P` for PM.
- The date gives way when space is short: it loses its space in 12-hour time or with a four-letter zone name (`DEC25`), and shows only the day with both.
- Zone names longer than four letters are cut to four.
- Tested on a BUSY Bar set to Eastern time (EST). Other time zones are covered by the automated tests.

## Install

Requires firmware 1.3.1 or later.

1. Download the `.tgz` from the [latest release](https://github.com/connor-sec/BusyBar-Dual-Clock/releases/latest).
2. Connect BUSY Bar to a computer via USB and open http://10.0.4.20 in a browser.
3. Go to the **Apps** tab, click **Add app**, select the file and install it.
4. Start **Dual Clock** from Apps on the device or in the web interface.

Details: [Manage apps on BUSY Bar](https://docs.busy.app/bar/apps-and-integrations).

## Build from source

Requires Node 24 (see `.nvmrc`).

```sh
npm ci
npm test              # checks the times, dates, zones and layout
npm run build         # builds dist/io.github.connor-sec.dualclock.tgz
npm run app:install   # installs it on the BUSY Bar connected over USB
npm run app:run       # starts it
```

`npm run app:stop` quits the app and `npm run app:uninstall` removes it. See the [JS apps docs](https://docs.busy.app/bar/dev/js-apps) for more.

```
├── src/
│   ├── main.js               the app: buttons, settings and drawing
│   ├── clock.js              times, dates, zones and layout
│   └── appmeta/
│       ├── manifest.json     id, name, version, API version
│       ├── settings.json     the Time format setting
│       ├── icon_front_8x8.png
│       └── icon_back_11x11.png
├── test/
│   └── clock.test.js
├── screenshots/
├── package.json
└── package-lock.json
```

## Release

1. Raise `version` in `src/appmeta/manifest.json` and commit it.
2. Push a tag with the same version, for example `1.2.2`.

GitHub Actions builds the app and attaches the `.tgz` to a new release.

## License

MIT. Copyright (c) 2026 connor-sec. See [LICENSE](LICENSE).
