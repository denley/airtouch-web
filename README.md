# AirTouch Web

Control a Polyaire **AirTouch 5** console from a browser on your local network.

The AirTouch 5 speaks a binary TCP protocol that browsers can't talk to directly, so this app has
two parts:

- **Bridge server** (`server/`) — a small Node.js server that discovers the console via UDP,
  maintains a TCP connection to it, and exposes live state + controls to the browser over a
  WebSocket. It also serves the built web app.
- **Web app** (`web/`) — a React UI with full AC + zone controls, live updates, light/dark themes,
  and a mobile-first layout.

## Features

- **Auto-discovery** of AirTouch 5 consoles on the network (with manual IP fallback)
- **AC control**: power, mode (cool/heat/fan/dry/auto), fan speed, setpoint in **0.5° steps** (finer
  than the official app!), plus **Sleep** and **Away** presets — with each AC's actual supported
  modes/fan speeds/setpoint ranges read from the console. The dial shows the target from the zones
  and offers direct adjustment when an open zone needs the AC setpoint. Sleep, Away and console
  settings are in the top-right menu
- **Quick timers**: "turn off in 2h" / "turn on in 30m" style timers, shown with their scheduled
  time and cancellable with a tap
- **Zone control**: fixed-height room rows with one-tap power and press-and-hold controls for
  temperature or damper percentage. The zone menu reveals an optional Open column for checking
  damper positions
- **Temperature history**: the bridge records zone temperatures once a minute and keeps them
  indefinitely. Open History beside the zone list to see the graph and each room’s low, high and
  current temperature. Tap a room to isolate it, use Compare to select several, or choose On now
  for currently enabled rooms. The chart covers 3 hours to all time, steps back through earlier
  periods and shows a min–max band for a single room on longer ranges. The server downsamples
  queries to at most ~1000 points using hourly and daily rollups
- **Live state**: the console pushes changes (from wall panels, the official app, schedules) and the
  UI updates instantly in every open browser; changes made here show up optimistically and reconcile
  with the console
- **Status indicators**: current temps, spill/bypass/turbo, low sensor battery, AC error text
- **Quick actions**: the zone menu includes all zones on/off with a confirmation step
- Automatic reconnect to both the console and the bridge; light/dark themes; installable as a
  home-screen app on phones

## Getting started

Use Node 22 or 24 with Corepack. The project pins pnpm in `package.json`.

```
corepack pnpm install --frozen-lockfile
corepack pnpm run build
corepack pnpm start
```

Then open <http://localhost:3000> (or `http://<this-machine>:3000` from your phone), hit
**Search for consoles**, and pick your console. The chosen console IP is remembered in
`data/config.json`.

You can also set the console IP up front: `AIRTOUCH_IP=192.168.1.50 corepack pnpm start`, and `PORT` to change
the web port.

## Development

```
corepack pnpm run dev
```

Runs the bridge server (port 3000) and the Vite dev server (port 5173, proxying to the bridge) with
hot reload.

### Simulator

No console handy? Run with a simulated AirTouch 5 (real protocol, fake hardware) — it connects
automatically:

```
corepack pnpm run start:sim
```

(or `corepack pnpm run dev:sim` for the hot-reload version). The simulator has one AC and five zones, responds
to all controls, answers discovery, and drifts its temperatures toward setpoints over time. Nothing
is saved to `data/config.json` in sim mode, so your real console setup is untouched.

### Tests

```
corepack pnpm test
```

Runs the protocol codec tests (verified byte-for-byte against the official protocol document's
example packets) and an end-to-end integration test that drives a real client against the simulator
over TCP, including reconnect behaviour.

## Notes

- Some AirTouch 5 consoles ignore changes between 22° and 22.5° (and similar pairs).
  If a fresh reading confirms the zone target stayed unchanged, the bridge briefly sets
  the next whole degree (23° in this example), then retries the requested target once.
  You may see that intermediate value on the wall panel or in other connected apps.
- Ports used by the console: UDP `49005` (discovery), TCP `9005` (control protocol).
- The bridge keeps a single TCP connection to the console and fans state out to any number of
  browser tabs.
- History is stored in `data/history.db` (SQLite, roughly 90 MB per year with eight zones); the
  chosen console in `data/config.json`. A `data/history.json` from older versions is imported on
  first start and renamed to `history.json.imported`.
- Day boundaries in long-range history use the server's timezone: set `TZ` (for Docker, in a `.env`
  file next to `compose.yaml`, e.g. `TZ=Australia/Adelaide`).

## Acknowledgements

The protocol implementation was written from the official Polyaire "AirTouch 5 Communication
Protocol" document, with byte-level details and real-world quirks cross-checked against two
excellent open-source implementations: [airtouch5py](https://github.com/danzel/airtouch5py) and
[pyairtouch](https://github.com/TheNoctambulist/pyairtouch). The undocumented timer messages follow
pyairtouch's reverse engineering.

This is an unofficial hobby project. *AirTouch* is a trademark of Polyaire Pty Ltd; this project is
not affiliated with or endorsed by Polyaire.

## License

[MIT](LICENSE)
