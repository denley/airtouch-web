import type { ZoneState } from '../types'
import { formatSetpoint } from './AcCard'
import { StepButton } from './StepButton'
import { BatteryLowIcon, BoltIcon, ClockIcon, MinusIcon, PlusIcon, PowerIcon, WindIcon } from './icons'

interface Props {
  zone: ZoneState
  showDampers: boolean
  setpointRange: [number, number]
  onPower: (state: 'on' | 'off') => void
  onPercent: (value: number) => void
  onSetpoint: (value: number) => void
}

export function ZoneRow({ zone, showDampers, setpointRange, onPower, onPercent, onSetpoint }: Props) {
  const on = zone.power !== 'off'
  const name = zone.name || `Zone ${zone.id + 1}`
  const temp = zone.controlMethod === 'temp' && zone.hasSensor && zone.setpoint != null
  const [min, max] = temp ? setpointRange : [5, 100]
  const step = temp ? 0.5 : 5
  const value = temp ? zone.setpoint! : zone.openPercent
  const change = temp ? onSetpoint : onPercent
  const target = temp ? formatSetpoint(value) + '°' : value + '%'

  return (
    <div className="zone-row">
      <button
        className="zone-toggle"
        onClick={() => onPower(on ? 'off' : 'on')}
        aria-label={name}
        role="switch"
        aria-checked={on}
        title={name}
      >
        <span className="zr-power">
          <PowerIcon size={16} />
        </span>
        <span className="zr-label">
          <span className="zr-name">{name}</span>
          {(zone.power === 'turbo' || zone.spill || zone.lowBattery || zone.tempStale) && (
            <span className="zone-alerts">
              {zone.power === 'turbo' && (
                <span title="Turbo" aria-label="Turbo">
                  <BoltIcon size={12} />
                </span>
              )}
              {zone.spill && (
                <span title="Spill" aria-label="Spill">
                  <WindIcon size={13} />
                </span>
              )}
              {zone.lowBattery && (
                <span className="low" title="Low sensor battery" aria-label="Low sensor battery">
                  <BatteryLowIcon size={14} />
                </span>
              )}
              {zone.tempStale && (
                <span title="Reading unchanged for over 3 hours" aria-label="Possibly stale temperature">
                  <ClockIcon size={12} />
                </span>
              )}
            </span>
          )}
        </span>
      </button>
      {showDampers && <span className="zr-open">{on ? zone.openPercent + '%' : '–'}</span>}
      <span className="zr-now" title={zone.hasSensor ? undefined : 'No sensor'}>
        {zone.currentTemp != null ? zone.currentTemp.toFixed(1) + '°' : '–'}
      </span>
      {on ? (
        <div className="steps">
          <StepButton
            className="step-btn"
            disabled={value <= min}
            onStep={() => change(Math.max(min, value - step))}
            aria-label={temp ? `Lower ${name} setpoint` : `Close ${name} damper`}
          >
            <MinusIcon size={17} />
          </StepButton>
          <span>{target}</span>
          <StepButton
            className="step-btn"
            disabled={value >= max}
            onStep={() => change(Math.min(max, value + step))}
            aria-label={temp ? `Raise ${name} setpoint` : `Open ${name} damper`}
          >
            <PlusIcon size={17} />
          </StepButton>
        </div>
      ) : (
        <span className="saved-target">{temp ? target : 'Closed'}</span>
      )}
    </div>
  )
}
