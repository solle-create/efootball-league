'use client'

import { useState } from 'react'
import { clubFinance, valuation } from '@/lib/league/rules'
import { useLeague } from '@/lib/league/store'
import type { LogKind } from '@/lib/league/types'
import { cn } from '@/lib/utils'
import { Amount, Crest, Panel, Pill, Segmented } from './ui'

type Board = 'value' | 'salary' | 'manager' | 'history'

const LOG_LABEL: Record<LogKind, string> = {
  auction: '競價結標',
  'buy-now': '補購直購',
  negotiation: '斟介',
  force: '強制收購',
  list: '掛牌',
  release: '放棄',
  renew: '續約',
  settlement: '季度結算',
  import: '資料匯入',
}

export function Leaderboard() {
  const [board, setBoard] = useState<Board>('value')
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="排行榜類別"
        value={board}
        onChange={setBoard}
        options={[
          { value: 'value', label: '球隊總估值榜' },
          { value: 'salary', label: '球會高薪榜' },
          { value: 'manager', label: '領隊勝率榜' },
          { value: 'history', label: '歷史結算紀錄' },
        ]}
      />
      {board === 'value' && <ValueBoard />}
      {board === 'salary' && <SalaryBoard />}
      {board === 'manager' && <ManagerBoard />}
      {board === 'history' && <HistoryBoard />}
    </div>
  )
}

function RankedList({
  rows,
}: {
  rows: { id: string; title: string; subtitle: string; value: React.ReactNode; clubId?: string }[]
}) {
  const { state } = useLeague()
  return (
    <ol className="flex flex-col gap-2">
      {rows.map((r, i) => {
        const club = state.clubs.find((c) => c.id === r.clubId)
        const mine = r.clubId === state.myClubId
        return (
          <li key={r.id} className={cn('flex items-center gap-3 rounded-xl bg-secondary/60 p-3', mine && 'ring-1 ring-primary/50')}>
            <span className={cn('w-6 text-center font-mono text-lg font-black', i === 0 ? 'text-primary' : 'text-muted-foreground')}>
              {i + 1}
            </span>
            {club && <Crest club={club} mine={mine} size="sm" />}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{r.title}</span>
              <span className="truncate text-xs text-muted-foreground">{r.subtitle}</span>
            </span>
            <span className="shrink-0 text-right">{r.value}</span>
          </li>
        )
      })}
    </ol>
  )
}

function ValueBoard() {
  const { state } = useLeague()
  const rows = state.clubs
    .map((c) => ({ club: c, finance: clubFinance(state, c) }))
    .sort((a, b) => b.finance.squadValue - a.finance.squadValue)
    .map(({ club, finance }) => ({
      id: club.id,
      clubId: club.id,
      title: club.name,
      subtitle: `已列出 ${finance.roster.length} 名球員 · 註冊 ${finance.registered} 人`,
      value: <Amount value={finance.squadValue} className="font-bold" />,
    }))
  return (
    <Panel title="球隊總估值榜" description="總估值 = 已列出球員身價總和（身價 = 季薪 ÷ 0.03 ÷ 年齡）">
      <RankedList rows={rows} />
    </Panel>
  )
}

function SalaryBoard() {
  const { state } = useLeague()
  const players = state.players
    .filter((p) => p.status === 'club')
    .sort((a, b) => b.salary - a.salary)
    .slice(0, 10)
    .map((p) => ({
      id: p.id,
      clubId: p.clubId ?? undefined,
      title: p.name,
      subtitle: `${state.clubs.find((c) => c.id === p.clubId)?.name} · ${p.position} · ${p.age} 歲 · 身價 ${valuation(p)}`,
      value: <Amount value={p.salary} className="font-bold" />,
    }))
  return (
    <Panel title="球會高薪榜" description="季度薪金最高的 10 名友聯球員">
      <RankedList rows={players} />
    </Panel>
  )
}

function ManagerBoard() {
  const { state } = useLeague()
  const played = state.matches.filter((m) => m.homeGoals !== null && m.awayGoals !== null)
  const rows = state.clubs
    .map((club) => {
      const games = played.filter((m) => m.homeId === club.id || m.awayId === club.id)
      const wins = games.filter((m) =>
        m.homeId === club.id ? (m.homeGoals as number) > (m.awayGoals as number) : (m.awayGoals as number) > (m.homeGoals as number),
      ).length
      const rate = games.length ? wins / games.length : 0
      return { club, games: games.length, wins, rate }
    })
    .sort((a, b) => b.rate - a.rate || b.wins - a.wins)
    .map((r) => ({
      id: r.club.id,
      clubId: r.club.id,
      title: r.club.manager,
      subtitle: `${r.club.name} · ${r.games} 場 ${r.wins} 勝（聯賽 + 友聯盃）`,
      value: <span className="font-mono text-lg font-bold tabular-nums">{Math.round(r.rate * 100)}%</span>,
    }))
  return (
    <Panel title="領隊勝率成績榜" description="計算本季所有已完場賽事">
      <RankedList rows={rows} />
    </Panel>
  )
}

function HistoryBoard() {
  const { state, now } = useLeague()
  return (
    <Panel title="歷史結算紀錄" description="所有轉會、合約與結算動態">
      <ol className="flex flex-col">
        {state.log.map((l) => (
          <li key={l.id} className="flex items-start gap-3 border-b py-3 last:border-b-0">
            <Pill tone={l.kind === 'force' ? 'red' : l.kind === 'auction' || l.kind === 'buy-now' ? 'gold' : 'muted'} className="mt-0.5">
              {LOG_LABEL[l.kind]}
            </Pill>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-sm leading-relaxed">{l.text}</span>
              <span className="text-[11px] text-muted-foreground">{now !== null ? relativeTime(now - l.at) : ''}</span>
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

function relativeTime(ms: number) {
  const m = Math.floor(ms / 60000)
  if (m < 1) return '剛剛'
  if (m < 60) return `${m} 分鐘前`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} 小時前`
  return `${Math.floor(h / 24)} 日前`
}
