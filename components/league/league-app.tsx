'use client'

import { ArrowLeftRight, Medal, Settings2, Shield, Trophy, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LeagueProvider, useLeague } from '@/lib/league/store'
import { cn } from '@/lib/utils'
import { AdminPanel } from './admin-panel'
import { AppHeader } from './app-header'
import { Leaderboard } from './leaderboard'
import { MatchCenter } from './match-center'
import { MyClub } from './my-club'
import { TransferHall } from './transfer-hall'

type TabId = 'matches' | 'club' | 'transfer' | 'ranking' | 'admin'

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'matches', label: '賽事中心', icon: Trophy },
  { id: 'club', label: '我的球會', icon: Shield },
  { id: 'transfer', label: '轉會大廳', icon: ArrowLeftRight },
  { id: 'ranking', label: '排行榜', icon: Medal },
  { id: 'admin', label: '管理員後台', icon: Settings2 },
]

export function LeagueApp() {
  return (
    <LeagueProvider>
      <Shell />
    </LeagueProvider>
  )
}

function Shell() {
  const [tab, setTab] = useState<TabId>('matches')
  const { state } = useLeague()
  const incoming = state.negotiations.filter((n) => n.sellerClubId === state.myClubId).length
  const live = state.auctions.filter((a) => a.endsAt !== null).length

  const badge = (id: TabId) => (id === 'club' ? incoming : id === 'transfer' ? live : 0)

  return (
    <div className="min-h-dvh">
      <AppHeader />
      <div className="mx-auto flex max-w-6xl gap-6 px-4 pt-4 pb-28 lg:pb-10">
        <nav aria-label="主選單" className="sticky top-36 hidden h-fit w-52 shrink-0 flex-col gap-1 lg:flex">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                tab === t.id ? 'bg-card text-primary' : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
              )}
            >
              <t.icon className="size-5" />
              <span className="flex-1 text-left">{t.label}</span>
              {badge(t.id) > 0 && (
                <span className="rounded-full bg-destructive px-1.5 font-mono text-[10px] leading-4 text-foreground">
                  {badge(t.id)}
                </span>
              )}
            </button>
          ))}
        </nav>
        <main className="min-w-0 flex-1">
          {tab === 'matches' && <MatchCenter />}
          {tab === 'club' && <MyClub />}
          {tab === 'transfer' && <TransferHall />}
          {tab === 'ranking' && <Leaderboard />}
          {tab === 'admin' && <AdminPanel />}
        </main>
      </div>

      <nav
        aria-label="主選單"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => setTab(t.id)}
                className={cn(
                  'relative flex w-full flex-col items-center gap-1 py-2.5 text-[11px] font-medium',
                  tab === t.id ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                <t.icon className="size-5" />
                {t.label}
                {badge(t.id) > 0 && (
                  <span className="absolute top-1.5 left-1/2 ml-2 rounded-full bg-destructive px-1 font-mono text-[9px] leading-3.5 text-foreground">
                    {badge(t.id)}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <Toast />
    </div>
  )
}

function Toast() {
  const { state, dispatch } = useLeague()
  const notice = state.notice

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => dispatch({ type: 'DISMISS' }), 3800)
    return () => clearTimeout(t)
  }, [notice, dispatch])

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6">
      {notice && (
        <div
          key={notice.id}
          className={cn(
            'animate-in fade-in slide-in-from-bottom-2 pointer-events-auto max-w-md rounded-2xl border px-4 py-3 text-sm leading-relaxed shadow-lg',
            notice.tone === 'error' && 'border-destructive/50 bg-card text-destructive',
            notice.tone === 'success' && 'border-primary/50 bg-card text-foreground',
            notice.tone === 'info' && 'bg-card text-foreground',
          )}
        >
          {notice.text}
        </div>
      )}
    </div>
  )
}
