'use client'

import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useLeague } from '@/lib/league/store'
import type { Phase } from '@/lib/league/types'
import { JoinDialog } from './join-dialog'
import { Segmented } from './ui'

const PHASES: { value: Phase; label: string }[] = [
  { value: 'league', label: '聯賽進行期' },
  { value: 'buy', label: '第一階段：收購市 Day 2-3' },
  { value: 'supplement', label: '第二階段：補購市 Day 5-6' },
]

export function AppHeader() {
  const { state, dispatch } = useLeague()
  const [joinOpen, setJoinOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-3 pb-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 items-center justify-center rounded-xl bg-primary text-lg font-black text-primary-foreground"
            >
              友
            </span>
            <div className="flex flex-col">
              <h1 className="text-base leading-tight font-black tracking-tight">友聯 eFootball League</h1>
              <p className="text-[11px] text-muted-foreground">甲組 · 2026/27 賽季 · 規章 2026年8月版</p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setJoinOpen(true)}>
            <UserPlus data-icon="inline-start" />
            我要加入
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Segmented
            label="賽季階段（測試用切換）"
            options={PHASES}
            value={state.phase}
            onChange={(phase) => dispatch({ type: 'SET_PHASE', phase, now: Date.now() })}
            className="min-w-0 flex-1"
          />
          <Button variant="outline" size="sm" className="hidden lg:inline-flex" onClick={() => setJoinOpen(true)}>
            <UserPlus data-icon="inline-start" />
            我要加入
          </Button>
        </div>
      </div>
      <ResultTicker />
      <JoinDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
    </header>
  )
}

function ResultTicker() {
  const { state } = useLeague()
  const name = (id: string) => state.clubs.find((c) => c.id === id)?.name ?? id
  const played = state.matches.filter((m) => m.homeGoals !== null).slice(-8).reverse()
  const items = played.map((m) => ({
    id: m.id,
    label: m.competition === 'league' ? `甲組 ${m.round}` : `友聯盃 ${m.round}`,
    text: `${name(m.homeId)} ${m.homeGoals}:${m.awayGoals} ${name(m.awayId)}`,
  }))

  return (
    <div className="flex items-center gap-3 overflow-hidden border-t bg-card/60 py-1.5">
      <span className="ml-4 flex shrink-0 items-center gap-1.5 text-[11px] font-bold text-destructive">
        <span className="size-1.5 animate-pulse rounded-full bg-destructive" aria-hidden="true" />
        最新賽果
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden" aria-label="最新賽果">
        <ul className="animate-marquee flex w-max gap-8 pr-8">
          {[...items, ...items].map((item, i) => (
            <li key={`${item.id}-${i}`} aria-hidden={i >= items.length || undefined} className="flex shrink-0 items-center gap-2 text-xs">
              <span className="text-muted-foreground">{item.label}</span>
              <span className="font-mono font-medium">{item.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
