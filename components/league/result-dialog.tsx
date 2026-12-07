'use client'

import { Check, Copy } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { resolveTie, tieLegs } from '@/lib/league/rules'
import { useLeague } from '@/lib/league/store'
import type { Match } from '@/lib/league/types'
import { cn } from '@/lib/utils'
import { Modal, Segmented } from './ui'

export function ResultDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="輸入比賽成績" description="由主隊領隊輸入，送出後積分榜即時更新">
      <ResultForm onClose={onClose} />
    </Modal>
  )
}

function ResultForm({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useLeague()
  const name = (id: string) => state.clubs.find((c) => c.id === id)?.name ?? id
  const [competition, setCompetition] = useState<'league' | 'cup'>('league')
  const pending = state.matches.filter((m) => m.competition === competition && m.homeGoals === null)
  const [matchId, setMatchId] = useState<string>('')
  const match = pending.find((m) => m.id === matchId) ?? pending[0]
  const [home, setHome] = useState('')
  const [away, setAway] = useState('')
  const [winnerId, setWinnerId] = useState('')
  const [method, setMethod] = useState<'et' | 'pens'>('pens')
  const [submitted, setSubmitted] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const selectId = useId()

  const homeGoals = home === '' ? null : Number(home)
  const awayGoals = away === '' ? null : Number(away)
  const valid =
    homeGoals !== null && awayGoals !== null && Number.isInteger(homeGoals) && Number.isInteger(awayGoals) && homeGoals >= 0 && awayGoals >= 0

  const tie = match?.tieId ? state.cupTies.find((t) => t.id === match.tieId) : undefined
  const leg1 = tie ? tieLegs(tie, state.matches).leg1 : undefined
  const tieRes =
    tie && leg1 && valid && match?.leg === 2
      ? resolveTie(tie, { home: leg1.homeGoals as number, away: leg1.awayGoals as number }, { home: homeGoals as number, away: awayGoals as number })
      : null
  const needsDecider = tieRes !== null && tieRes.winnerId === null

  function report(m: Match, h: number, a: number) {
    const label = m.competition === 'league' ? `甲組 ${m.round}` : `友聯盃 ${m.round}`
    let text = `【${label}】${name(m.homeId)} ${h} : ${a} ${name(m.awayId)}`
    if (tieRes) {
      text += `（總比分 ${name(tie!.firstHomeId)} ${tieRes.aggFirst} : ${tieRes.aggSecond} ${name(tie!.firstAwayId)}`
      if (tieRes.byAwayGoals) text += `，${name(tieRes.winnerId!)} 作客入球晉級`
      if (needsDecider && winnerId) text += `，${name(winnerId)} ${method === 'et' ? '加時' : '十二碼'}晉級`
      text += '）'
    }
    return text
  }

  function submit() {
    if (!match || !valid) return
    if (needsDecider && !winnerId) return
    dispatch({
      type: 'SUBMIT_RESULT',
      matchId: match.id,
      homeGoals: homeGoals as number,
      awayGoals: awayGoals as number,
      decider: needsDecider ? { winnerId, method } : undefined,
    })
    setSubmitted(report(match, homeGoals as number, awayGoals as number))
  }

  async function copy() {
    if (!submitted) return
    try {
      await navigator.clipboard.writeText(submitted)
      setCopied(true)
    } catch {
      dispatch({ type: 'NOTIFY', text: '瀏覽器不允許複製，請手動選取文字', tone: 'error' })
    }
  }

  function reset() {
    setSubmitted(null)
    setCopied(false)
    setHome('')
    setAway('')
    setWinnerId('')
    setMatchId('')
  }

  if (submitted) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">賽果已更新。複製以下戰報貼回 WhatsApp 群組存證：</p>
        <p className="rounded-xl border bg-background p-3 text-sm leading-relaxed select-all">{submitted}</p>
        <div className="flex gap-2">
          <Button size="lg" className="h-11 flex-1" onClick={copy}>
            {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
            {copied ? '已複製' : '一鍵複製 WhatsApp 戰報'}
          </Button>
          <Button size="lg" variant="outline" className="h-11" onClick={reset}>
            再輸入一場
          </Button>
        </div>
        <Button variant="ghost" onClick={onClose}>
          完成
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="賽事類型"
        value={competition}
        onChange={(v) => {
          setCompetition(v)
          setMatchId('')
          setWinnerId('')
        }}
        options={[
          { value: 'league', label: '聯賽（雙循環）' },
          { value: 'cup', label: '友聯盃（兩回合）' },
        ]}
      />

      {pending.length === 0 || !match ? (
        <p className="text-sm text-muted-foreground">此賽事暫無待賽場次。</p>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={selectId} className="text-xs font-medium text-muted-foreground">
              場次（主隊 vs 客隊）
            </label>
            <select
              id={selectId}
              value={match.id}
              onChange={(e) => {
                setMatchId(e.target.value)
                setWinnerId('')
              }}
              className="h-11 rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {pending.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.round}：{name(m.homeId)} vs {name(m.awayId)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
            <GoalInput label={`${name(match.homeId)}（主）`} value={home} onChange={setHome} />
            <span className="pb-3 font-mono text-2xl font-bold text-muted-foreground">:</span>
            <GoalInput label={`${name(match.awayId)}（客）`} value={away} onChange={setAway} />
          </div>

          {tie && leg1 && (
            <div className="rounded-xl bg-secondary/60 p-3 text-xs leading-relaxed">
              <p className="text-muted-foreground">
                首回合：{name(leg1.homeId)} {leg1.homeGoals} : {leg1.awayGoals} {name(leg1.awayId)}
              </p>
              {tieRes && (
                <p className="mt-1 font-medium">
                  總比分 {name(tie.firstHomeId)} {tieRes.aggFirst} : {tieRes.aggSecond} {name(tie.firstAwayId)}
                  {tieRes.winnerId && (
                    <span className="text-primary">
                      {' '}
                      → {name(tieRes.winnerId)} {tieRes.byAwayGoals ? '以作客入球優勢晉級' : '晉級'}
                    </span>
                  )}
                  {needsDecider && <span className="text-destructive"> → 總比分及作客入球均相同，須加時/十二碼</span>}
                </p>
              )}
            </div>
          )}

          {needsDecider && tie && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-xs font-medium text-muted-foreground">加時/十二碼勝方</legend>
              <div className="grid grid-cols-2 gap-2">
                {[tie.firstHomeId, tie.firstAwayId].map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={winnerId === id}
                    onClick={() => setWinnerId(id)}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 text-sm font-medium',
                      winnerId === id ? 'border-primary bg-primary/15 text-primary' : 'bg-background',
                    )}
                  >
                    {name(id)}
                  </button>
                ))}
              </div>
              <Segmented
                label="決勝方式"
                value={method}
                onChange={setMethod}
                options={[
                  { value: 'et', label: '加時' },
                  { value: 'pens', label: '十二碼' },
                ]}
              />
            </fieldset>
          )}

          <Button size="lg" className="h-11" disabled={!valid || (needsDecider && !winnerId)} onClick={submit}>
            送出賽果
          </Button>
        </>
      )}
    </div>
  )
}

function GoalInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="truncate text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        max={30}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-14 w-full rounded-xl border bg-background text-center font-mono text-3xl font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      />
    </div>
  )
}
