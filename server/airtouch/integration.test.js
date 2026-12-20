// End-to-end test: a real AirTouchClient talking to the simulator over TCP,
// exercising the full startup sequence and every control path.

import test from 'node:test'
import assert from 'node:assert/strict'
import { AirTouchClient } from './client.js'
import { AirTouchSimulator } from '../simulator/sim.js'

const PORT = 19005

function waitFor(client, predicate, label, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const check = (state) => {
      if (predicate(state)) {
        client.off('state', check)
        clearTimeout(timer)
        resolve(state)
      }
    }
    const timer = setTimeout(() => {
      client.off('state', check)
      reject(new Error(`Timed out waiting for: ${label}`))
    }, timeoutMs)
    client.on('state', check)
    check(client.getState())
  })
}

test('client and simulator complete a full session over TCP', async () => {
  const sim = new AirTouchSimulator({ tcpPort: PORT, discovery: false })
  sim.start()
  const client = new AirTouchClient(`127.0.0.1:${PORT}`)
  client.connect()

  try {
    // Startup: abilities, names, version, and both status snapshots arrive.
    const ready = await waitFor(
      client,
      (s) =>
        s.acs.length === 1 &&
        s.zones.length === 5 &&
        s.acs[0].ability != null &&
        s.zones[0].name === 'Living' &&
        s.connection.version === '1.2.3' &&
        s.acs[0].timers != null,
      'initial state',
    )
    assert.equal(ready.acs[0].name, 'Living AC')
    assert.equal(ready.acs[0].ability.zoneCount, 5)
    assert.deepEqual(ready.acs[0].ability.fanSpeeds, [
      'auto', 'quiet', 'low', 'medium', 'high', 'powerful', 'turbo',
    ])

    // AC controls round-trip through the console's status pushes.
    client.setAcMode(0, 'heat')
    await waitFor(client, (s) => s.acs[0].mode === 'heat', 'mode change')

    client.setAcSetpoint(0, 25.5)
    await waitFor(client, (s) => s.acs[0].setpoint === 25.5, 'setpoint change')

    client.setAcFanSpeed(0, 'powerful')
    await waitFor(client, (s) => s.acs[0].fanSpeed === 'powerful', 'fan change')

    client.setAcPower(0, 'sleep')
    await waitFor(client, (s) => s.acs[0].power === 'sleep', 'sleep mode')
    client.setAcPower(0, 'on')
    await waitFor(client, (s) => s.acs[0].power === 'on', 'back on')

    // Zone controls.
    client.setZonePower(4, 'on')
    await waitFor(client, (s) => s.zones[4].power === 'on', 'zone on')

    client.setZonePercent(4, 55)
    await waitFor(client, (s) => s.zones[4].openPercent === 55, 'zone percent')

    client.setZoneSetpoint(0, 24.5)
    await waitFor(client, (s) => s.zones[0].setpoint === 24.5, 'zone setpoint')

    // Quick timer set + cancel.
    client.setQuickTimer(0, 'off', 90)
    await waitFor(client, (s) => s.acs[0].timers.off.enabled, 'timer set')

    client.cancelTimer(0, 'off')
    await waitFor(client, (s) => !s.acs[0].timers.off.enabled, 'timer cancelled')
  } finally {
    client.destroy()
    sim.stop()
  }
})

test('client reconnects after the console drops the connection', async () => {
  const sim = new AirTouchSimulator({ tcpPort: PORT + 1, discovery: false })
  sim.start()
  const client = new AirTouchClient(`127.0.0.1:${PORT + 1}`)
  // Speed the test up: shrink the reconnect delay.
  client.connect()

  try {
    await waitFor(client, (s) => s.connection.status === 'connected' && s.acs.length === 1, 'connected')

    // Kill every socket server-side; the client should notice and retry.
    for (const socket of sim.sockets) socket.destroy()
    await waitFor(client, (s) => s.connection.status !== 'connected', 'disconnect noticed')
    await waitFor(
      client,
      (s) => s.connection.status === 'connected' && s.acs.length === 1,
      'reconnected',
      10_000,
    )
  } finally {
    client.destroy()
    sim.stop()
  }
})

test('zone half-degree fallback checks the console and respects newer commands', async () => {
  const sim = new AirTouchSimulator({ tcpPort: PORT + 2, discovery: false })
  const writes = []
  let rejectAllHalves = false
  const apply = sim.applyZoneControl.bind(sim)
  sim.applyZoneControl = (entry) => {
    const id = entry[0]
    const value = (entry[2] + 100) / 10
    writes.push([id, value])
    // Emulate a console which compares whole degrees before applying changes.
    if (Math.floor(sim.zones[id].setpoint) === Math.floor(value)) return
    if (rejectAllHalves && !Number.isInteger(value)) return
    apply(entry)
  }
  sim.start()
  const client = new AirTouchClient(`127.0.0.1:${PORT + 2}`)
  client.connect()
  try {
    await waitFor(client, (s) => s.acs[0]?.timers != null, 'startup')
    client.setZoneSetpoint(0, 23.5)
    client.setZoneSetpoint(1, 22)
    client.setZoneSetpoint(3, 22.5)
    client.setZoneSetpoint(3, 24)
    await waitFor(client, (s) => s.zones[0].setpoint === 23.5 && s.zones[1].setpoint === 22, 'both retries')
    const values = (id) => writes.filter(([zone]) => zone === id).map(([, value]) => value)
    assert.deepEqual(values(0), [23.5, 24, 23.5])
    assert.deepEqual(values(1), [22, 23, 22])
    assert.deepEqual(values(3), [22.5, 24])

    // A wall panel changes the target before the bridge polls. Even if it
    // chose the exact value we'd use as a temporary step, leave it alone.
    client.setZoneSetpoint(0, 23)
    await waitFor(client, () => values(0).length === 4, 'direct write')
    sim.zones[0].setpoint = 24
    sim.broadcast(sim.zoneStatusFrame(1))
    await waitFor(client, (s) => s.zones[0].setpoint === 24, 'wall panel change')

    // The console hasn't yet reported 25 when the held button reaches 25.5.
    client.setZoneSetpoint(3, 25)
    client.setZoneSetpoint(3, 25.5)
    await waitFor(client, (s) => s.zones[3].setpoint === 25.5, 'rapid half-step')
    assert.deepEqual(values(3).slice(-4), [25, 25.5, 26, 25.5])
    client.setZoneSetpoint(3, 24)
    await waitFor(client, (s) => s.zones[3].setpoint === 24, 'back to 24')

    // If even the second attempt fails, don't leave the temporary target set.
    rejectAllHalves = true
    client.setZoneSetpoint(3, 24.5)
    await waitFor(client, (s) => s.zones[3].setpoint === 25, 'temporary target')
    await waitFor(client, (s) => s.zones[3].setpoint === 24, 'original target restored')
    assert.deepEqual(values(3).slice(-4), [24.5, 25, 24.5, 24])
    assert.deepEqual(values(0), [23.5, 24, 23.5, 23])
    assert.equal(sim.zones[0].setpoint, 24)
  } finally {
    client.destroy()
    sim.stop()
  }
})
