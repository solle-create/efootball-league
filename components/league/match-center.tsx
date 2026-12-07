'use client'

import { Clock, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { computeStandings, resolveTie, tieLegs } from '@/lib/league/rules'
import { useLeague } from '@/lib/league/store'
import type { Phase } from '@/lib/league/types'
import { cn } from '@/lib/utils'
import { ResultDialog } from './result-dialog'
import { Crest, Panel, Pill, Segmented } from './ui'

const WINDOWS: Record<Phase, { label: string; range: string; start: string; end: string }> = {
  league: { label: '聯賽比賽時段', range: '11/22 – 12/26', start: '2026-11-22T00:00:00+08:00', end: '2026-12-26T23:59:00+08:00' },
  buy: { label: '轉會第一階段：收購市', range: '12/28 – 12/29（Day 3 20:59 停止新增強制收購/掛牌）', start: '2026-12-28T12:00:00+08:00', end: '2026-12-29T23:59:00+08:00' },
  supplement: { label: '轉會第二階段：補購市', range: '12/31 – 1/1（先到先得）', start: '2026-12-31T12:00:00+08:00', end: '2027-01-01T23:59:00+08:00' },
}

function splitDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  }
}

export function MatchCenter() {
  const { state, now } = useLeague()
  const [view, setView] = useState<'table' | 'cup'>('table')
  const [dialogOpen, setDialogOpen] = useState(false)
  const name = (id: string) => state.clubs.find((c) => c.id === id)?.name ?? id
  const slot = WINDOWS[state.phase]
  const start = Date.parse(slot.start)
  const end = Date.parse(slot.end)
  const before = now !== null && now < start
  const remaining = now === null ? null : splitDuration((before ? start : end) - now)

  const myFixtures = state.matches.filter(
    (m) => m.homeGoals === null && (m.homeId === state.myClubId || m.awayId === state.myClubId),
  )

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-3.5" />
            {slot.label} · {slot.range}
          </span>
          <p className="text-sm font-medium">{before ? '距離開放還有' : '距離本時段結束'}</p>
          <div className="flex items-baseline gap-3 font-mono tabular-nums" aria-live="off">
            {(['d', 'h', 'm', 's'] as const).map((k) => (
              <span key={k} className="flex items-baseline gap-0.5">
                <span className="text-3xl font-bold text-primary">
                  {remaining ? String(remaining[k]).padStart(2, '0') : '--'}
                </span>
                <span className="font-sans text-xs text-muted-foreground">{{ d: '日', h: '時', m: '分', s: '秒' }[k]}</span>
              </span>
            ))}
          </div>
        </div>
        <Button size="lg" className="h-12 px-5 text-base font-bold" onClick={() => setDialogOpen(true)}>
          <Plus data-icon="inline-start" />
          輸入比賽成績
        </Button>
      </section>

      <Panel title="我的待賽" description="主隊須將比分截圖上傳至群組並輸入系統">
        {myFixtures.length === 0 ? (
          <p className="text-sm text-muted-foreground">本階段已無待賽場次。</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {myFixtures.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 px-3 py-2.5">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] text-muted-foreground">
                    {m.competition === 'league' ? `甲組 ${m.round}` : `友聯盃 ${m.round}`}
                  </span>
                  <span className="text-sm font-medium">
                    {name(m.homeId)} <span className="text-muted-foreground">vs</span> {name(m.awayId)}
                  </span>
                </div>
                <Pill tone={m.homeId === state.myClubId ? 'gold' : 'muted'}>{m.homeId === state.myClubId ? '主場' : '作客'}</Pill>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title={view === 'table' ? '甲組聯賽積分榜' : '友聯盃對陣表'}
        description={view === 'table' ? '排序：積分 > 得失球 > 得球 > 對賽成績' : '兩回合主客制，總比分平手以作客入球決勝，再平手加時/十二碼'}
        action={
          <Segmented
            label="切換積分榜或盃賽"
            value={view}
            onChange={setView}
            options={[
              { value: 'table', label: '聯賽' },
              { value: 'cup', label: '友聯盃' },
            ]}
          />
        }
      >
        {view === 'table' ? <StandingsTable /> : <CupBracket />}
      </Panel>

      <ResultDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  )
}

function StandingsTable() {
  const { state } = useLeague()
  const rows = computeStandings(state.clubs, state.matches)
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className="w-full min-w-[480px] text-sm">
        <caption className="sr-only">甲組聯賽積分榜</caption>
        <thead>
          <tr className="text-left text-[11px] text-muted-foreground">
            <th scope="col" className="py-2 pr-2 font-medium">#</th>
            <th scope="col" className="py-2 font-medium">球隊</th>
            {['賽', '勝', '平', '負', '得', '失', '得失球'].map((h) => (
              <th key={h} scope="col" className="px-1.5 py-2 text-center font-medium">
                {h}
              </th>
            ))}
            <th scope="col" className="py-2 pl-1.5 text-center font-medium">積分</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const mine = r.club.id === state.myClubId
            return (
              <tr key={r.club.id} className={cn('border-t', mine && 'bg-primary/5')}>
                <td className="py-2.5 pr-2 font-mono text-muted-foreground">{i + 1}</td>
                <td className="py-2.5">
                  <span className="flex items-center gap-2">
                    <Crest club={r.club} mine={mine} size="sm" />
                    <span className={cn('font-medium', mine && 'text-primary')}>{r.club.name}</span>
                  </span>
                </td>
                {[r.played, r.won, r.drawn, r.lost, r.gf, r.ga].map((v, j) => (
                  <td key={j} className="px-1.5 py-2.5 text-center font-mono tabular-nums">
                    {v}
                  </td>
                ))}
                <td className="px-1.5 py-2.5 text-center font-mono tabular-nums">{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                <td className="py-2.5 pl-1.5 text-center font-mono text-base font-bold tabular-nums">{r.pts}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function CupBracket() {
  const { state } = useLeague()
  const club = (id: string) => state.clubs.find((c) => c.id === id)
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {state.cupTies.map((tie) => {
        const { leg1, leg2 } = tieLegs(tie, state.matches)
        const done = leg1?.homeGoals != null && leg2?.homeGoals != null
        const res =
          done && leg1 && leg2
            ? resolveTie(
                tie,
                { home: leg1.homeGoals as number, away: leg1.awayGoals as number },
                { home: leg2.homeGoals as number, away: leg2.awayGoals as number },
              )
            : null
        const winnerId = res?.winnerId ?? leg2?.decider?.winnerId ?? null
        const aggFirst = (leg1?.homeGoals ?? 0) + (leg2?.awayGoals ?? 0)
        const aggSecond = (leg1?.awayGoals ?? 0) + (leg2?.homeGoals ?? 0)
        const sides = [
          { id: tie.firstHomeId, agg: aggFirst },
          { id: tie.firstAwayId, agg: aggSecond },
        ]
        return (
          <li key={tie.id} className="flex flex-col gap-3 rounded-xl bg-secondary/60 p-3">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{tie.stage}</span>
              {winnerId ? <Pill tone="gold">已晉級：{club(winnerId)?.name}</Pill> : <Pill>次回合待賽</Pill>}
            </div>
            {sides.map((side) => (
              <div key={side.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Crest club={club(side.id)} mine={side.id === state.myClubId} size="sm" />
                  <span className={cn('text-sm font-medium', winnerId && winnerId !== side.id && 'text-muted-foreground')}>
                    {club(side.id)?.name}
                  </span>
                </span>
                <span className="font-mono text-lg font-bold tabular-nums">{side.agg}</span>
              </div>
            ))}
            <div className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-2 font-mono text-[11px] text-muted-foreground">
              <span>
                首回合 {leg1?.homeGoals ?? '-'}:{leg1?.awayGoals ?? '-'}
              </span>
              <span>
                次回合 {leg2?.homeGoals ?? '-'}:{leg2?.awayGoals ?? '-'}
              </span>
              {res?.byAwayGoals && <span className="text-primary">作客入球優勝</span>}
              {leg2?.decider && <span className="text-primary">{leg2.decider.method === 'et' ? '加時勝出' : '十二碼勝出'}</span>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
