# Dual Clock

A JavaScript app for [BUSY Bar](https://busy.bar) that shows your local time and UTC on the front display, one line each with the date, updating every second.

![Dual Clock showing local time in New York and UTC](screenshots/front-1@8x.png)

![Dual Clock showing local time in Tokyo and UTC](screenshots/front-2@8x.png)

## Features

- Local time in white and UTC in green, both in 24-hour format.
- Local time is labeled with the time zone set on the BUSY Bar, such as EST or JST, and follows daylight saving time.
- Each line has its own date, since UTC is often a day ahead or behind.
- Each update lands just after the second changes.
- Works without Wi-Fi.

Zone names of four letters leave no room for the space in the date (`DEC25`), and longer names are cut to four letters.

There are no settings. Short-press **Back** to quit.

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
npm run build         # builds dist/io.github.connor-sec.dualclock.tgz
npm run app:install   # installs it on the BUSY Bar connected over USB
npm run app:run       # starts it
```

`npm run app:stop` quits the app and `npm run app:uninstall` removes it. See the [JS apps docs](https://docs.busy.app/bar/dev/js-apps) for more.

```
├── src/
│   ├── main.js               the app
│   └── appmeta/
│       ├── manifest.json     id, name, version, API version
│       ├── icon_front_8x8.png
│       └── icon_back_11x11.png
├── screenshots/
├── package.json
└── package-lock.json
```

## Release

1. Raise `version` in `src/appmeta/manifest.json` and commit it.
2. Push a tag with the same version, for example `1.1.1`.

GitHub Actions builds the app and attaches the `.tgz` to a new release.

## License

MIT. Copyright (c) 2026 Connor Haft. See [LICENSE](LICENSE).
