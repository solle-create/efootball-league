'use client'

import { Gavel, Lock, Search, Timer, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  BID_STEP,
  availableFunds,
  formatAmount,
  formatCountdown,
  positionGroup,
  seasonSalary,
  valuation,
} from '@/lib/league/rules'
import { useLeague } from '@/lib/league/store'
import type { Auction, Player, PlayerStatus, PositionGroup } from '@/lib/league/types'
import { cn } from '@/lib/utils'
import { TradeDialog } from './trade-dialog'
import { Amount, Panel, Pill, Segmented } from './ui'

const KIND_LABEL: Record<Auction['kind'], string> = {
  overseas: '海外球員',
  free: '自由身',
  listed: '掛牌',
}

export function TransferHall() {
  const { state } = useLeague()
  const [tradePlayer, setTradePlayer] = useState<Player | null>(null)
  const [highlight, setHighlight] = useState<string | null>(null)
  const available = availableFunds(state, state.myClubId)

  const phaseNote =
    state.phase === 'buy'
      ? '收購市開放中：斟介、強制收購、掛牌及海外/自由身 1 分鐘競價'
      : state.phase === 'supplement'
        ? '補購市開放中：海外及自由身球員先到先得，一鍵直購'
        : '聯賽進行期：轉會市場關閉，只可瀏覽球員資料庫'

  function focusAuction(playerId: string) {
    const auction = state.auctions.find((a) => a.playerId === playerId)
    if (!auction) return
    setHighlight(auction.id)
    document.getElementById(`auction-${auction.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => setHighlight(null), 2000)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className={cn('flex items-center gap-2 text-sm font-medium', state.phase === 'league' && 'text-muted-foreground')}>
          {state.phase === 'league' ? <Lock className="size-4" /> : <span className="size-2 animate-pulse rounded-full bg-destructive" aria-hidden="true" />}
          {phaseNote}
        </p>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          可動用資金 <Amount value={available} className="text-base font-bold text-primary" />
        </span>
      </div>

      <AuctionBoard highlight={highlight} />
      <PlayerDatabase onTrade={setTradePlayer} onFocusAuction={focusAuction} />
      <TradeDialog player={tradePlayer} onClose={() => setTradePlayer(null)} />
    </div>
  )
}

function AuctionBoard({ highlight }: { highlight: string | null }) {
  const { state, now, dispatch } = useLeague()
  const sorted = [...state.auctions].sort((a, b) => {
    if (a.endsAt !== null && b.endsAt !== null) return a.endsAt - b.endsAt
    if (a.endsAt !== null) return -1
    if (b.endsAt !== null) return 1
    return 0
  })

  return (
    <Panel
      title="實時交易大廳"
      description={
        state.phase === 'supplement'
          ? '補購市：海外/自由身球員先到先得，以底價直購'
          : '出價後 1 分鐘內無人加價即結標，每次加價最少 10 友金並重置倒數'
      }
      action={<Pill tone="red">{state.auctions.filter((a) => a.endsAt !== null).length} 單競價中</Pill>}
    >
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">暫無競價單。</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {sorted.map((a) => {
            const p = state.players.find((x) => x.id === a.playerId)
            if (!p) return null
            return (
              <AuctionCard
                key={a.id}
                auction={a}
                player={p}
                now={now}
                highlighted={highlight === a.id}
                onBid={(amount) => dispatch({ type: 'BID', auctionId: a.id, clubId: state.myClubId, amount, now: Date.now() })}
                onBuyNow={() => dispatch({ type: 'BUY_NOW', auctionId: a.id, now: Date.now() })}
              />
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

function AuctionCard({
  auction: a,
  player: p,
  now,
  highlighted,
  onBid,
  onBuyNow,
}: {
  auction: Auction
  player: Player
  now: number | null
  highlighted: boolean
  onBid: (amount: number) => void
  onBuyNow: () => void
}) {
  const { state } = useLeague()
  const mine = state.myClubId
  const leader = state.clubs.find((c) => c.id === a.leaderClubId)
  const seller = state.clubs.find((c) => c.id === a.sellerClubId)
  const remaining = a.endsAt !== null && now !== null ? a.endsAt - now : null
  const urgent = remaining !== null && remaining <= 10_000
  const nextBid = a.leaderClubId ? a.bid + BID_STEP : a.floor
  const available = availableFunds(state, mine, a.id)
  const supplement = state.phase === 'supplement'
  const iLead = a.leaderClubId === mine
  const iSell = a.sellerClubId === mine

  let action: React.ReactNode
  if (supplement && a.kind !== 'listed') {
    action = (
      <Button className="h-11 w-full text-sm font-bold" disabled={a.floor > available} onClick={onBuyNow}>
        <Zap data-icon="inline-start" />
        一鍵直購 {formatAmount(a.floor)}
      </Button>
    )
  } else if (state.phase !== 'buy') {
    action = (
      <Button variant="outline" className="h-11 w-full" disabled>
        <Lock data-icon="inline-start" />
        轉會窗已關閉
      </Button>
    )
  } else if (iSell) {
    action = (
      <Button variant="outline" className="h-11 w-full" disabled>
        你的掛牌球員
      </Button>
    )
  } else if (iLead) {
    action = (
      <Button variant="outline" className="h-11 w-full border-primary text-primary" disabled>
        你是最高出價者
      </Button>
    )
  } else {
    action = (
      <Button className="h-11 w-full text-sm font-bold" disabled={nextBid > available} onClick={() => onBid(nextBid)}>
        <Gavel data-icon="inline-start" />
        {a.leaderClubId ? `+${BID_STEP} 友金加價（${formatAmount(nextBid)}）` : `出價 ${formatAmount(nextBid)} 開始競價`}
      </Button>
    )
  }

  return (
    <li
      id={`auction-${a.id}`}
      className={cn(
        'flex flex-col gap-3 rounded-xl border bg-secondary/60 p-3 transition-shadow',
        iLead && 'border-primary/60',
        highlighted && 'ring-2 ring-primary',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <Pill tone={a.kind === 'listed' ? 'gold' : 'outline'}>{KIND_LABEL[a.kind]}</Pill>
            <span className="text-[11px] text-muted-foreground">
              {a.kind === 'listed' ? `賣方 ${seller?.name}` : p.realClub}
            </span>
          </span>
          <span className="truncate text-base font-bold">{p.name}</span>
          <span className="text-xs text-muted-foreground">
            {p.position} · {p.ovr} · {p.age} 歲
          </span>
        </div>
        <div
          className={cn(
            'flex shrink-0 flex-col items-center rounded-lg bg-background px-3 py-1.5',
            urgent && 'bg-destructive/15',
          )}
        >
          <Timer className={cn('size-3.5', urgent ? 'text-destructive' : 'text-muted-foreground')} aria-hidden="true" />
          <span
            className={cn('font-mono text-xl font-bold tabular-nums', urgent ? 'text-destructive' : 'text-foreground')}
            aria-label={remaining !== null ? `剩餘 ${formatCountdown(remaining)}` : '等待首次出價'}
          >
            {remaining !== null ? formatCountdown(remaining) : a.endsAt !== null ? '--:--' : '01:00'}
          </span>
          <span className="text-[10px] text-muted-foreground">{remaining !== null ? '結標倒數' : '待出價'}</span>
        </div>
      </div>
      <div className="flex items-end justify-between gap-3 border-t pt-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-muted-foreground">{a.leaderClubId ? '現時最高出價' : '底價'}</span>
          <Amount value={a.bid} className="text-xl font-bold text-primary" />
        </div>
        <div className="flex flex-col items-end gap-0.5 text-right text-xs">
          <span className={cn('font-medium', iLead && 'text-primary')}>{leader ? (iLead ? '你領先中' : `${leader.name} 領先`) : '尚無出價'}</span>
          <span className="text-muted-foreground">成交預估季薪 {formatAmount(seasonSalary(supplement ? a.floor : nextBid, p.age))}</span>
        </div>
      </div>
      {action}
    </li>
  )
}

const GROUPS: { value: 'all' | PositionGroup; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'FW', label: '前鋒' },
  { value: 'MF', label: '中場' },
  { value: 'DF', label: '後衛' },
  { value: 'GK', label: '門將' },
]

const STATUSES: { value: 'all' | PlayerStatus; label: string }[] = [
  { value: 'all', label: '全部狀態' },
  { value: 'club', label: '友聯所屬' },
  { value: 'overseas', label: '海外球會' },
  { value: 'free', label: '自由身' },
]

function PlayerDatabase({
  onTrade,
  onFocusAuction,
}: {
  onTrade: (p: Player) => void
  onFocusAuction: (playerId: string) => void
}) {
  const { state } = useLeague()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<'all' | PositionGroup>('all')
  const [status, setStatus] = useState<'all' | PlayerStatus>('all')

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.players
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.position.toLowerCase() === q)
      .filter((p) => group === 'all' || positionGroup(p.position) === group)
      .filter((p) => status === 'all' || p.status === status)
      .sort((a, b) => b.ovr - a.ovr)
  }, [state.players, query, group, status])

  return (
    <Panel title="球員資料庫" description={`共 ${state.players.length} 名普卡 · 點擊友聯其他球會球員可發出斟介或強制收購`}>
      <div className="flex flex-col gap-3">
        <label className="flex items-center gap-2 rounded-xl border bg-background px-3 focus-within:ring-2 focus-within:ring-ring/50">
          <Search className="size-4 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">搜尋球員姓名或位置</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋姓名或位置（如 CF、Saka）"
            className="h-11 w-full bg-transparent text-sm outline-none"
          />
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Segmented label="位置篩選" options={GROUPS} value={group} onChange={setGroup} />
          <Segmented label="狀態篩選" options={STATUSES} value={status} onChange={setStatus} />
        </div>

        {results.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">找不到符合條件的球員。</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {results.map((p) => {
              const owner = state.clubs.find((c) => c.id === p.clubId)
              const mine = p.clubId === state.myClubId
              const tradable = p.status === 'club' && !mine
              const inAuction = state.auctions.some((a) => a.playerId === p.id)
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={mine}
                    onClick={() => (tradable ? onTrade(p) : onFocusAuction(p.id))}
                    className="flex w-full items-center gap-3 rounded-xl bg-secondary/60 p-3 text-left transition-colors enabled:hover:bg-secondary disabled:cursor-default"
                  >
                    <span className="flex h-11 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-background">
                      <span className="text-[10px] font-medium text-muted-foreground">{p.position}</span>
                      <span className="font-mono text-base font-bold">{p.ovr}</span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-sm font-medium">{p.name}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {p.age} 歲 ·{' '}
                        {p.status === 'club' ? (mine ? '我的球員' : owner?.name) : p.status === 'overseas' ? `海外 · ${p.realClub}` : '自由身'}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      {p.status === 'club' ? (
                        <span className="text-xs">
                          身價 <span className="font-mono">{formatAmount(valuation(p))}</span>
                        </span>
                      ) : (
                        <span className="text-xs">
                          底價 <span className="font-mono">100</span>
                        </span>
                      )}
                      {p.lockSeasons > 0 ? (
                        <Pill tone="red">禁售</Pill>
                      ) : tradable ? (
                        <Pill tone="gold">斟介/強收</Pill>
                      ) : inAuction ? (
                        <Pill tone="outline">前往競價</Pill>
                      ) : null}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Panel>
  )
}
