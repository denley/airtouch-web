import { useState } from 'react'
import { Dropdown } from './Dropdown'
import { MoreIcon, PowerIcon, VentIcon } from './icons'

interface Props {
  showDampers: boolean
  onToggleDampers: () => void
  anyZoneOn: boolean
  onAllPower: (state: 'on' | 'off') => void
}

export function ZoneMenu(props: Props) {
  return (
    <Dropdown iconOnly label="Zone options" trigger={<MoreIcon />}>
      {(close) => <ZoneOptions {...props} close={close} />}
    </Dropdown>
  )
}

function ZoneOptions({ showDampers, onToggleDampers, anyZoneOn, onAllPower, close }: Props & { close: () => void }) {
  // Keep the chosen action stable if another controller changes a zone.
  const [confirm, setConfirm] = useState<'on' | 'off' | null>(null)
  const target = confirm ?? (anyZoneOn ? 'off' : 'on')
  const action = 'Turn all zones ' + target

  return confirm ? (
    <>
      <p className="menu-caption">{action}?</p>
      <button autoFocus className="option" onClick={close}>
        Cancel
      </button>
      <button
        className="option confirm"
        onClick={() => {
          onAllPower(confirm)
          close()
        }}
      >
        <PowerIcon size={17} /> {action}
      </button>
    </>
  ) : (
    <>
      <button
        className="option"
        onClick={() => {
          onToggleDampers()
          close()
        }}
      >
        <VentIcon size={18} /> {showDampers ? 'Hide' : 'Show'} damper positions
      </button>
      <button className="option divided" onClick={() => setConfirm(target)}>
        <PowerIcon size={18} /> {action}
      </button>
    </>
  )
}
