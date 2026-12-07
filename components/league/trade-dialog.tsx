'use client'

import { Lock } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  NEGOTIATION_LIMIT,
  availableFunds,
  forceMinimum,
  formatAmount,
  negotiationKey,
  negotiationRange,
  seasonSalary,
  valuation,
} from '@/lib/league/rules'
import { useLeague } from '@/lib/league/store'
import type { Player } from '@/lib/league/types'
import { Amount, Modal, NumberField, Segmented, Stat } from './ui'

export function TradeDialog({ player, onClose }: { player: Player | null; onClose: () => void }) {
  const { state } = useLeague()
  const owner = state.clubs.find((c) => c.id === player?.clubId)
  return (
    <Modal
      open={player !== null}
      onClose={onClose}
      title={player ? `交易申請：${player.name}` : '交易申請'}
      description={
        player && (
          <span>
            {owner?.name} · {player.position} · {player.ovr} · {player.age} 歲 · 身價 {formatAmount(valuation(player))} · 合約剩{' '}
            {player.contract} 季
          </span>
        )
      }
    >
      {player && <TradeForm key={player.id} player={player} onClose={onClose} />}
    </Modal>
  )
}

function TradeForm({ player, onClose }: { player: Player; onClose: () => void }) {
  const { state, dispatch } = useLeague()
  const [mode, setMode] = useState<'negotiate' | 'force'>('negotiate')
  const range = negotiationRange(player)
  const forceMin = forceMinimum(player)
  const [amount, setAmount] = useState(String(range.min))
  const value = Number(amount)
  const available = availableFunds(state, state.myClubId)
  const used = player.clubId ? (state.negotiationCounts[negotiationKey(state.myClubId, player.clubId)] ?? 0) : 0
  const pendingMine = state.negotiations.some((n) => n.playerId === player.id && n.buyerClubId === state.myClubId)
  const pendingOthers = state.negotiations.filter((n) => n.playerId === player.id && n.buyerClubId !== state.myClubId).length

  const blocked =
    state.phase !== 'buy'
      ? '斟介與強制收購只在第一階段收購市開放'
      : player.lockSeasons > 0
        ? `強制收購禁售中：剩餘 ${player.lockSeasons} 季`
        : mode === 'negotiate' && player.contract < 2
          ? '合約剩 1 季不可出售，只可強制收購'
          : mode === 'negotiate' && pendingMine
            ? '你已對此球員發出斟介，請等待對方確認'
            : mode === 'negotiate' && used >= NEGOTIATION_LIMIT
              ? `同隊每窗限 ${NEGOTIATION_LIMIT} 單，已達上限`
              : null

  const error =
    amount === '' || !Number.isInteger(value)
      ? '金額須為整數'
      : mode === 'negotiate' && (value < range.min || value > range.max)
        ? `斟介金額須介乎 ${formatAmount(range.min)} 至 ${formatAmount(range.max)}`
        : mode === 'force' && value < forceMin
          ? `強制收購最低 ${formatAmount(forceMin)}`
          : value > available
            ? '出價高於可動用資金'
            : null

  function switchMode(next: 'negotiate' | 'force') {
    setMode(next)
    setAmount(String(next === 'force' ? forceMin : range.min))
  }

  function submit() {
    if (blocked || error) return
    dispatch(
      mode === 'negotiate'
        ? { type: 'NEGOTIATE', playerId: player.id, amount: value, now: Date.now() }
        : { type: 'FORCE', playerId: player.id, amount: value, now: Date.now() },
    )
    onClose()
  }

  const estSalary = !error ? seasonSalary(value, player.age) : null

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="交易方式"
        value={mode}
        onChange={switchMode}
        options={[
          { value: 'negotiate', label: '斟介交易' },
          { value: 'force', label: '強制收購' },
        ]}
      />

      <div className="rounded-xl bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground">
        {mode === 'negotiate' ? (
          <>
            出價限 身價 × 0.7 至 × 1.99（{formatAmount(range.min)} – {formatAmount(range.max)}，底價 100）。需雙方出價一致方會即時成交，同隊每窗限 {NEGOTIATION_LIMIT}{' '}
            單（已用 {used} 單）。
          </>
        ) : (
          <>
            最低出價 {player.lastNegotiatedFee ? '新轉會費' : '身價'} × 2 = {formatAmount(forceMin)}。出價即成交、簽約 4 季、首 2 季禁售且不可放棄
            {pendingOthers > 0 && <span className="text-destructive">；該球員有 {pendingOthers} 單未完成斟介將自動取消</span>}。
          </>
        )}
      </div>

      {blocked ? (
        <p className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <Lock className="size-4 shrink-0" />
          {blocked}
        </p>
      ) : (
        <>
          <NumberField
            label={mode === 'negotiate' ? '斟介出價（整數）' : '強制收購出價（整數）'}
            value={amount}
            onChange={setAmount}
            min={mode === 'force' ? forceMin : range.min}
            max={mode === 'negotiate' ? range.max : undefined}
            invalid={error !== null}
            hint={error ?? `可動用資金 ${formatAmount(available)} 友金`}
          />
          <div className="grid grid-cols-2 gap-2">
            <Stat label="成交後預估季度薪金" tone="gold">
              {estSalary !== null ? <Amount value={estSalary} /> : '—'}
            </Stat>
            <Stat label="成交後流動資金" tone={!error && available - value < 0 ? 'red' : undefined}>
              {!error ? <Amount value={available - value} /> : '—'}
            </Stat>
          </div>
        </>
      )}

      <Button
        size="lg"
        variant={mode === 'force' ? 'destructive' : 'default'}
        className="h-11 font-bold"
        disabled={blocked !== null || error !== null}
        onClick={submit}
      >
        {mode === 'negotiate' ? '發出斟介' : `確認強制收購（${!error ? formatAmount(value) : '—'} 友金）`}
      </Button>
    </div>
  )
}
