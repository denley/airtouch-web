import { Dropdown } from './Dropdown'
import type { AcState, TimerState } from '../types'
import { ClockIcon, CloseIcon } from './icons'

interface Props {
  ac: AcState
  onQuickTimer: (type: 'on' | 'off', minutes: number) => void
  onCancelTimer: (type: 'on' | 'off') => void
}

const PRESETS: Array<{ label: string; minutes: number }> = [
  { label: '30m', minutes: 30 },
  { label: '1h', minutes: 60 },
  { label: '2h', minutes: 120 },
  { label: '4h', minutes: 240 },
  { label: '8h', minutes: 480 },
]

function formatTime(timer: TimerState): string {
  const date = new Date()
  date.setHours(timer.hour, timer.minute, 0, 0)
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function TimerControls({ ac, onQuickTimer, onCancelTimer }: Props) {
  const types = ['off', 'on'] as const
  const timers = ac.timers
  const enabled = types.filter((type) => timers?.[type].enabled)
  const active = enabled.map((type) => ({
    type,
    action: type === 'on' ? 'On' : 'Off',
    time: formatTime(timers![type]),
  }))
  const summary = active.map(({ action, time }) => action + ' ' + time).join(', ')

  return (
    <Dropdown
      label={summary ? 'Timer, ' + summary : 'Timer'}
      active={enabled.length > 0}
      trigger={
        <>
          <ClockIcon size={16} />
          {active.length === 1 ? (
            <span className="timer-summary">
              {active[0].action}
              <time>{active[0].time}</time>
            </span>
          ) : active.length === 2 ? (
            '2 timers'
          ) : (
            'Timer'
          )}
        </>
      }
    >
      {(close) => (
        <div className="timer-panel">
          {types.map((type) => (
            <div key={type}>
              <h3>Turn {type} in</h3>
              <div className="durations">
                {PRESETS.map(({ minutes, label }) => (
                  <button
                    key={minutes}
                    aria-label={'Turn ' + type + ' in ' + label}
                    onClick={() => {
                      onQuickTimer(type, minutes)
                      close()
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {active.map(({ type, action, time }) => (
            <button
              className="option cancel-timer"
              key={type}
              onClick={() => {
                onCancelTimer(type)
                close()
              }}
            >
              <CloseIcon size={16} /> Cancel timer · {action} {time}
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  )
}
