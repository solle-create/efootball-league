'use client'

import { Check, Copy, Lock, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  SQUAD_MIN,
  availableFunds,
  clubFinance,
  comparePosition,
  formatAmount,
  renewalSalary,
  valuation,
} from '@/lib/league/rules'
import { useLeague } from '@/lib/league/store'
import type { Player } from '@/lib/league/types'
import { cn } from '@/lib/utils'
import { ListDialog } from './list-dialog'
import { Amount, Crest, Modal, Panel, Pill, Stat } from './ui'

type PendingAction = { kind: 'renew' | 'release'; player: Player } | null

export function MyClub() {
  const { state, dispatch } = useLeague()
  const club = state.clubs.find((c) => c.id === state.myClubId)!
  const finance = clubFinance(state, club)
  const available = availableFunds(state, club.id)
  const [pending, setPending] = useState<PendingAction>(null)
  const [listing, setListing] = useState<Player | null>(null)
  const [copied, setCopied] = useState(false)
  const roster = [...finance.roster].sort((a, b) => comparePosition(a.position, b.position))
  const listedIds = new Set(state.auctions.filter((a) => a.sellerClubId === club.id).map((a) => a.playerId))
  const incoming = state.negotiations.filter((n) => n.sellerClubId === club.id)
  const outgoing = state.negotiations.filter((n) => n.buyerClubId === club.id)
  const playerById = (id: string) => state.players.find((p) => p.id === id)
  const clubName = (id: string) => state.clubs.find((c) => c.id === id)?.name ?? id
  const progress = Math.min(100, (finance.registered / SQUAD_MIN) * 100)

  async function copyRoster() {
    const lines = roster
      .filter((p) => !p.released)
      .map((p, i) => `${String(i + 1).padStart(2, '0')}. ${p.position.padEnd(3)} ${p.name}（${p.ovr}）`)
    const text = [
      `【${club.name} 註冊名單】${finance.registered}/${SQUAD_MIN} 人`,
      ...lines,
      `另有 ${club.otherCount} 名已註冊普卡（見完整名單）`,
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      dispatch({ type: 'NOTIFY', text: '瀏覽器不允許複製', tone: 'error' })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Crest club={club} mine />
            <div className="flex flex-col">
              <h2 className="text-lg font-black">{club.name}</h2>
              <p className="text-xs text-muted-foreground">領隊：{club.manager}</p>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[11px] text-muted-foreground">流動資金</span>
            <Amount value={club.funds} className="text-2xl font-bold text-primary" coinClassName="size-5 text-[11px]" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Stat label="可動用（扣除領先出價）">
            <Amount value={available} />
          </Stat>
          <Stat label="本季總薪金">
            <Amount value={finance.currentSalary} />
          </Stat>
          <Stat label="預估下季總薪金">
            <Amount value={finance.nextSalary} />
          </Stat>
          <Stat label="結算後預計餘額" tone={finance.bankrupt ? 'red' : 'gold'}>
            <Amount value={finance.projected} />
          </Stat>
        </div>

        {finance.bankrupt && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-destructive/15 p-3 text-sm leading-relaxed text-destructive">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            破產預警：結算本季薪金後資金將為 {formatAmount(finance.projected)} 友金。請考慮掛牌或放棄球員。
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">已註冊人數</span>
            <span className={cn('font-bold', finance.underSquad ? 'text-destructive' : 'text-primary')}>
              <span className="font-mono tabular-nums">
                {finance.registered} / {SQUAD_MIN}
              </span>{' '}
              人{finance.underSquad && `（尚欠 ${SQUAD_MIN - finance.registered} 人）`}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="已註冊人數"
            aria-valuemin={0}
            aria-valuemax={SQUAD_MIN}
            aria-valuenow={finance.registered}
            className="h-2 overflow-hidden rounded-full bg-secondary"
          >
            <div
              className={cn('h-full rounded-full transition-all', finance.underSquad ? 'bg-destructive' : 'bg-primary')}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          <Pill tone={state.phase === 'league' ? 'gold' : 'muted'}>續約時段：聯賽期 12/20 – 12/26</Pill>
          <Pill tone={state.phase === 'buy' ? 'gold' : 'muted'}>掛牌時段：收購市 Day 2-3</Pill>
          <Pill>放棄球員：隨時（禁售期除外）</Pill>
        </div>
      </section>

      {(incoming.length > 0 || outgoing.length > 0) && (
        <Panel title="斟介處理" description="雙方出價一致即時成交，同隊每窗限 10 單">
          <ul className="flex flex-col gap-2">
            {incoming.map((n) => {
              const p = playerById(n.playerId)
              return (
                <li key={n.id} className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col gap-0.5 text-sm">
                    <span className="text-[11px] text-primary">收到斟介</span>
                    <span>
                      <b>{clubName(n.buyerClubId)}</b> 出價 <Amount value={n.amount} className="font-bold" /> 收購{' '}
                      <b>{p?.name}</b>
                    </span>
                    {p && <span className="text-xs text-muted-foreground">現時身價 {formatAmount(valuation(p))}</span>}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" disabled={state.phase !== 'buy'} onClick={() => dispatch({ type: 'ACCEPT_NEGOTIATION', id: n.id, now: Date.now() })}>
                      確認同意
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => dispatch({ type: 'REJECT_NEGOTIATION', id: n.id })}>
                      拒絕
                    </Button>
                  </div>
                </li>
              )
            })}
            {outgoing.map((n) => {
              const p = playerById(n.playerId)
              return (
                <li key={n.id} className="flex flex-col gap-3 rounded-xl bg-secondary/60 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col gap-0.5 text-sm">
                    <span className="text-[11px] text-muted-foreground">等待對方確認</span>
                    <span>
                      向 <b>{clubName(n.sellerClubId)}</b> 出價 <Amount value={n.amount} className="font-bold" /> 收購 <b>{p?.name}</b>
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={state.phase !== 'buy'}
                    onClick={() => dispatch({ type: 'ACCEPT_NEGOTIATION', id: n.id, now: Date.now() })}
                  >
                    模擬對方確認
                  </Button>
                </li>
              )
            })}
          </ul>
        </Panel>
      )}

      <Panel
        title="球員名單與合約"
        description="季度薪金 = 轉會費 × 0.03 × 年齡"
        action={
          <Button size="sm" variant="outline" onClick={copyRoster}>
            {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
            {copied ? '已複製' : '複製註冊名單'}
          </Button>
        }
      >
        <ul className="flex flex-col gap-2">
          {roster.map((p) => (
            <RosterRow
              key={p.id}
              player={p}
              listed={listedIds.has(p.id)}
              phase={state.phase}
              onRenew={() => setPending({ kind: 'renew', player: p })}
              onRelease={() => setPending({ kind: 'release', player: p })}
              onList={() => setListing(p)}
            />
          ))}
          <li className="flex items-center justify-between gap-3 rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
            <span>其餘 {club.otherCount} 名已註冊普卡（示範彙總）</span>
            <span className="flex items-center gap-1.5 text-xs">
              季薪合計 <Amount value={club.otherSalary} className="text-foreground" />
            </span>
          </li>
        </ul>
      </Panel>

      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title={pending?.kind === 'renew' ? `續約 ${pending.player.name}` : `放棄 ${pending?.player.name ?? ''}`}
      >
        {pending?.kind === 'renew' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-2">
              <Stat label="現時季薪">
                <Amount value={pending.player.salary} />
              </Stat>
              <Stat label="續約後季薪（+10%）" tone="gold">
                <Amount value={renewalSalary(pending.player.salary)} />
              </Stat>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              合約將延長至下季起計 3 季。續約後身價按新季薪重新計算為{' '}
              {formatAmount(valuation({ salary: renewalSalary(pending.player.salary), age: pending.player.age }))}。
            </p>
            <Button
              size="lg"
              className="h-11"
              onClick={() => {
                dispatch({ type: 'RENEW', playerId: pending.player.id, now: Date.now() })
                setPending(null)
              }}
            >
              確認續約
            </Button>
          </div>
        )}
        {pending?.kind === 'release' && (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              放棄後需照常支付本季薪金 <Amount value={pending.player.salary} className="text-foreground" />，球員將於季末成為自由身，並從下季註冊名單中移除。
            </p>
            <Button
              size="lg"
              variant="destructive"
              className="h-11"
              onClick={() => {
                dispatch({ type: 'RELEASE', playerId: pending.player.id, now: Date.now() })
                setPending(null)
              }}
            >
              確認放棄
            </Button>
          </div>
        )}
      </Modal>

      <ListDialog player={listing} onClose={() => setListing(null)} />
    </div>
  )
}

function RosterRow({
  player: p,
  listed,
  phase,
  onRenew,
  onRelease,
  onList,
}: {
  player: Player
  listed: boolean
  phase: string
  onRenew: () => void
  onRelease: () => void
  onList: () => void
}) {
  const locked = p.lockSeasons > 0
  const listReason = p.released
    ? '已放棄'
    : locked
      ? `強制禁售中：剩餘 ${p.lockSeasons} 季`
      : p.contract < 2
        ? '合約剩 1 季不可出售'
        : listed
          ? '掛牌中'
          : phase !== 'buy'
            ? '僅限收購市'
            : null
  const renewReason = p.released ? '已放棄' : phase !== 'league' ? '僅限續約時段' : null
  const releaseReason = p.released ? '季末自由身' : locked ? '禁售期不可放棄' : null

  return (
    <li className={cn('flex flex-col gap-3 rounded-xl bg-secondary/60 p-3 md:flex-row md:items-center', p.released && 'opacity-60')}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-background">
          <span className="text-[10px] font-medium text-muted-foreground">{p.position}</span>
          <span className="font-mono text-sm font-bold">{p.ovr}</span>
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="truncate font-medium">{p.name}</span>
            {locked && (
              <Pill tone="red">
                <Lock className="size-3" />
                禁售 {p.lockSeasons} 季
              </Pill>
            )}
            {listed && <Pill tone="gold">掛牌中</Pill>}
            {p.released && <Pill>已放棄</Pill>}
          </span>
          <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            <span>{p.age} 歲</span>
            <span className="inline-flex items-center gap-1">
              身價 <span className="font-mono text-foreground">{formatAmount(valuation(p))}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              季薪 <span className="font-mono text-foreground">{formatAmount(p.salary)}</span>
            </span>
            <span className={cn(p.contract <= 1 && 'text-destructive')}>合約剩 {p.contract} 季</span>
          </span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 md:flex md:w-auto">
        <ActionButton label="續約" reason={renewReason} onClick={onRenew} />
        <ActionButton label="掛牌" reason={listReason} onClick={onList} />
        <ActionButton label="放棄" reason={releaseReason} onClick={onRelease} destructive />
      </div>
    </li>
  )
}

function ActionButton({
  label,
  reason,
  onClick,
  destructive,
}: {
  label: string
  reason: string | null
  onClick: () => void
  destructive?: boolean
}) {
  return (
    <Button
      size="sm"
      variant={destructive ? 'destructive' : 'outline'}
      disabled={reason !== null}
      onClick={onClick}
      title={reason ?? undefined}
      className="h-auto min-h-8 flex-col gap-0 py-1 md:min-w-20"
    >
      <span className="flex items-center gap-1">
        {reason && <Lock className="size-3" />}
        {label}
      </span>
      {reason && <span className="text-[10px] leading-tight font-normal">{reason}</span>}
    </Button>
  )
}
