'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { BASE_PRICE, earlyListingMinimum, formatAmount, valuation } from '@/lib/league/rules'
import { useLeague } from '@/lib/league/store'
import type { Player } from '@/lib/league/types'
import { Modal, NumberField } from './ui'

export function ListDialog({ player, onClose }: { player: Player | null; onClose: () => void }) {
  return (
    <Modal
      open={player !== null}
      onClose={onClose}
      title={player ? `掛牌出售 ${player.name}` : '掛牌出售'}
      description="掛牌後進入交易大廳 1 分鐘競價，最後出價者得"
    >
      {player && <ListForm key={player.id} player={player} onClose={onClose} />}
    </Modal>
  )
}

function ListForm({ player, onClose }: { player: Player; onClose: () => void }) {
  const { dispatch } = useLeague()
  const [early, setEarly] = useState(false)
  const minimum = early ? earlyListingMinimum(player) : BASE_PRICE
  const [floor, setFloor] = useState(String(BASE_PRICE))
  const value = Number(floor)
  const invalid = floor === '' || !Number.isInteger(value) || value < minimum

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        現時身價 <span className="font-mono text-foreground">{formatAmount(valuation(player))}</span> · 合約剩 {player.contract} 季
      </p>
      <label className="flex items-start gap-3 rounded-xl bg-secondary/60 p-3 text-sm">
        <input
          type="checkbox"
          checked={early}
          onChange={(e) => {
            setEarly(e.target.checked)
            if (e.target.checked && Number(floor) < earlyListingMinimum(player)) setFloor(String(earlyListingMinimum(player)))
          }}
          className="mt-1 size-4 accent-primary"
        />
        <span className="flex flex-col gap-0.5">
          <span className="font-medium">提早完成交易</span>
          <span className="text-xs leading-relaxed text-muted-foreground">
            底價最低為身價 0.7 倍（{formatAmount(earlyListingMinimum(player))} 友金）
          </span>
        </span>
      </label>
      <NumberField
        label="底價（整數）"
        value={floor}
        onChange={setFloor}
        min={minimum}
        invalid={invalid}
        hint={invalid ? `底價須為整數且不少於 ${formatAmount(minimum)}` : `最低 ${formatAmount(minimum)} 友金`}
      />
      <Button
        size="lg"
        className="h-11"
        disabled={invalid}
        onClick={() => {
          dispatch({ type: 'LIST', playerId: player.id, floor: value, early, now: Date.now() })
          onClose()
        }}
      >
        確認掛牌
      </Button>
    </div>
  )
}
