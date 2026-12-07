'use client'

import { createContext, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import {
  AUCTION_MS,
  BASE_PRICE,
  BID_STEP,
  NEGOTIATION_LIMIT,
  availableFunds,
  earlyListingMinimum,
  forceMinimum,
  formatAmount,
  isInteger,
  negotiationKey,
  negotiationRange,
  renewalSalary,
  seasonSalary,
} from './rules'
import { createInitialState } from './seed'
import type { Auction, LeagueState, LogKind, Match, Notice, Phase, Player } from './types'

export type LeagueAction =
  | { type: 'INIT'; now: number }
  | { type: 'TICK'; now: number }
  | { type: 'SET_PHASE'; phase: Phase; now: number }
  | { type: 'BID'; auctionId: string; clubId: string; amount: number; now: number }
  | { type: 'BUY_NOW'; auctionId: string; now: number }
  | { type: 'LIST'; playerId: string; floor: number; early: boolean; now: number }
  | { type: 'RENEW'; playerId: string; now: number }
  | { type: 'RELEASE'; playerId: string; now: number }
  | { type: 'NEGOTIATE'; playerId: string; amount: number; now: number }
  | { type: 'ACCEPT_NEGOTIATION'; id: string; now: number }
  | { type: 'REJECT_NEGOTIATION'; id: string }
  | { type: 'FORCE'; playerId: string; amount: number; now: number }
  | { type: 'SUBMIT_RESULT'; matchId: string; homeGoals: number; awayGoals: number; decider?: Match['decider'] }
  | { type: 'IMPORT_PLAYERS'; players: Player[]; now: number }
  | { type: 'NOTIFY'; text: string; tone: Notice['tone'] }
  | { type: 'DISMISS' }

const clubName = (s: LeagueState, id: string | null) => s.clubs.find((c) => c.id === id)?.name ?? '海外球會'
const findPlayer = (s: LeagueState, id: string) => s.players.find((p) => p.id === id)

function notify(s: LeagueState, text: string, tone: Notice['tone'] = 'info'): LeagueState {
  return { ...s, notice: { id: s.seq + 1, text, tone }, seq: s.seq + 1 }
}

function addLog(s: LeagueState, kind: LogKind, text: string, now: number): LeagueState {
  return { ...s, log: [{ id: `log-${s.seq + 1}`, at: now, kind, text }, ...s.log], seq: s.seq + 1 }
}

function patchPlayer(s: LeagueState, id: string, patch: Partial<Player>): LeagueState {
  return { ...s, players: s.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) }
}

function adjustFunds(s: LeagueState, clubId: string | null, delta: number): LeagueState {
  if (!clubId) return s
  return { ...s, clubs: s.clubs.map((c) => (c.id === clubId ? { ...c, funds: c.funds + delta } : c)) }
}

function signFromAuction(s: LeagueState, auction: Auction, buyerId: string, price: number, now: number, kind: LogKind) {
  const p = findPlayer(s, auction.playerId)
  if (!p) return s
  let next: LeagueState = { ...s, auctions: s.auctions.filter((a) => a.id !== auction.id) }
  next = patchPlayer(next, p.id, {
    status: 'club',
    clubId: buyerId,
    fee: price,
    salary: seasonSalary(price, p.age),
    contract: 3,
    lockSeasons: 0,
    released: false,
    lastNegotiatedFee: null,
  })
  next = adjustFunds(adjustFunds(next, buyerId, -price), auction.sellerClubId, price)
  next = {
    ...next,
    negotiations: next.negotiations.filter((n) => n.playerId !== p.id),
  }
  const verb = kind === 'buy-now' ? '直購' : '競得'
  return addLog(next, kind, `${clubName(next, buyerId)} 以 ${formatAmount(price)} 友金${verb} ${p.name}`, now)
}

function settleLeadingAuctions(s: LeagueState, now: number, onlyExpired: boolean) {
  const due = s.auctions.filter(
    (a) => a.leaderClubId && a.endsAt !== null && (!onlyExpired || a.endsAt <= now),
  )
  if (due.length === 0) return { state: s, mine: [] as string[] }
  let next = s
  const mine: string[] = []
  for (const a of due) {
    const p = findPlayer(next, a.playerId)
    if (a.leaderClubId === s.myClubId && p) mine.push(`你以 ${formatAmount(a.bid)} 友金競得 ${p.name}`)
    if (a.sellerClubId === s.myClubId && p) mine.push(`${p.name} 已售出，進帳 ${formatAmount(a.bid)} 友金`)
    next = signFromAuction(next, a, a.leaderClubId as string, a.bid, now, 'auction')
  }
  return { state: next, mine }
}

function reducer(s: LeagueState, action: LeagueAction): LeagueState {
  switch (action.type) {
    case 'INIT': {
      if (s.ready) return s
      return {
        ...s,
        ready: true,
        auctions: s.auctions.map((a) => (a.endsAt === null ? a : { ...a, endsAt: action.now + a.endsAt })),
        negotiations: s.negotiations.map((n) => ({ ...n, createdAt: action.now - 120_000 })),
        log: s.log.map((l, i) => ({ ...l, at: action.now - (i + 1) * 3_600_000 })),
      }
    }

    case 'TICK': {
      const { state, mine } = settleLeadingAuctions(s, action.now, true)
      if (state === s) return s
      return mine.length ? notify(state, mine.join('；'), 'success') : state
    }

    case 'SET_PHASE': {
      if (s.phase === action.phase) return s
      let next = s
      if (s.phase === 'buy') {
        const settled = settleLeadingAuctions(s, action.now, false)
        next = settled.state
        next = {
          ...next,
          auctions: next.auctions
            .filter((a) => a.kind !== 'listed')
            .map((a) => ({ ...a, bid: a.floor, endsAt: null, leaderClubId: null })),
          negotiations: [],
          negotiationCounts: {},
        }
      }
      const labels: Record<Phase, string> = {
        league: '聯賽進行期',
        buy: '轉會第一階段：收購市',
        supplement: '轉會第二階段：補購市',
      }
      next = { ...next, phase: action.phase }
      return notify(next, `已切換至「${labels[action.phase]}」`, 'info')
    }

    case 'BID': {
      if (s.phase !== 'buy') return notify(s, '競價只在第一階段收購市開放', 'error')
      const a = s.auctions.find((x) => x.id === action.auctionId)
      if (!a) return notify(s, '此競價單已結標', 'error')
      if (a.sellerClubId === action.clubId) return notify(s, '不可對自己掛牌的球員出價', 'error')
      if (a.leaderClubId === action.clubId) return notify(s, '你已是最高出價者', 'info')
      const minimum = a.leaderClubId ? a.bid + BID_STEP : a.floor
      if (!isInteger(action.amount) || action.amount < minimum)
        return notify(s, `出價須為整數且不少於 ${formatAmount(minimum)} 友金`, 'error')
      if (action.amount > availableFunds(s, action.clubId, a.id))
        return notify(s, '出價高於流動資金（已扣除其他領先中的出價）', 'error')
      const next: LeagueState = {
        ...s,
        auctions: s.auctions.map((x) =>
          x.id === a.id ? { ...x, bid: action.amount, leaderClubId: action.clubId, endsAt: action.now + AUCTION_MS } : x,
        ),
      }
      const p = findPlayer(s, a.playerId)
      if (action.clubId === s.myClubId) return notify(next, `已出價 ${formatAmount(action.amount)} 友金：${p?.name}，倒數重置 60 秒`, 'success')
      if (a.leaderClubId === s.myClubId)
        return notify(next, `${clubName(s, action.clubId)} 加價至 ${formatAmount(action.amount)}，你在 ${p?.name} 的出價被超越！`, 'error')
      return next
    }

    case 'BUY_NOW': {
      if (s.phase !== 'supplement') return notify(s, '先到先得直購只在第二階段補購市開放', 'error')
      const a = s.auctions.find((x) => x.id === action.auctionId)
      if (!a || a.kind === 'listed') return notify(s, '此球員已被購入', 'error')
      if (a.floor > availableFunds(s, s.myClubId)) return notify(s, '流動資金不足', 'error')
      const p = findPlayer(s, a.playerId)
      return notify(signFromAuction(s, a, s.myClubId, a.floor, action.now, 'buy-now'), `成功直購 ${p?.name}！`, 'success')
    }

    case 'LIST': {
      if (s.phase !== 'buy') return notify(s, '掛牌只在第一階段收購市開放', 'error')
      const p = findPlayer(s, action.playerId)
      if (!p || p.clubId !== s.myClubId) return notify(s, '只可掛牌自己球會的球員', 'error')
      if (p.contract < 2) return notify(s, '合約剩 1 季的球員不可出售', 'error')
      if (p.lockSeasons > 0) return notify(s, '強制收購禁售期內不可出售', 'error')
      if (p.released) return notify(s, '已放棄的球員不可掛牌', 'error')
      if (s.auctions.some((a) => a.playerId === p.id)) return notify(s, '此球員已在掛牌中', 'error')
      const minimum = action.early ? earlyListingMinimum(p) : BASE_PRICE
      if (!isInteger(action.floor) || action.floor < minimum)
        return notify(s, `底價須為整數且不少於 ${formatAmount(minimum)} 友金`, 'error')
      let next: LeagueState = {
        ...s,
        auctions: [
          ...s.auctions,
          {
            id: `a-${s.seq + 1}`,
            playerId: p.id,
            kind: 'listed',
            sellerClubId: s.myClubId,
            floor: action.floor,
            bid: action.floor,
            leaderClubId: null,
            endsAt: null,
          },
        ],
        seq: s.seq + 1,
      }
      next = addLog(next, 'list', `${clubName(s, s.myClubId)} 掛牌出售 ${p.name}（底價 ${formatAmount(action.floor)}）`, action.now)
      return notify(next, `${p.name} 已掛牌，等待首次出價`, 'success')
    }

    case 'RENEW': {
      if (s.phase !== 'league') return notify(s, '續約只在聯賽期續約時段開放', 'error')
      const p = findPlayer(s, action.playerId)
      if (!p || p.clubId !== s.myClubId || p.released) return notify(s, '此球員不可續約', 'error')
      const salary = renewalSalary(p.salary)
      let next = patchPlayer(s, p.id, { salary, contract: 3 })
      next = addLog(next, 'renew', `${p.name} 續約 3 季，季薪 ${p.salary} → ${salary}`, action.now)
      return notify(next, `${p.name} 已續約至下季起計 3 季，新季薪 ${salary}`, 'success')
    }

    case 'RELEASE': {
      const p = findPlayer(s, action.playerId)
      if (!p || p.clubId !== s.myClubId) return notify(s, '此球員不屬於你的球會', 'error')
      if (p.lockSeasons > 0) return notify(s, '強制收購禁售期內不可放棄', 'error')
      if (p.released) return s
      let next = patchPlayer(s, p.id, { released: true })
      next = {
        ...next,
        auctions: next.auctions.filter((a) => a.playerId !== p.id),
        negotiations: next.negotiations.filter((n) => n.playerId !== p.id),
      }
      next = addLog(next, 'release', `${clubName(s, s.myClubId)} 放棄 ${p.name}（季末成為自由身）`, action.now)
      return notify(next, `已放棄 ${p.name}，本季薪金照付，季末成為自由身`, 'info')
    }

    case 'NEGOTIATE': {
      if (s.phase !== 'buy') return notify(s, '斟介只在第一階段收購市開放', 'error')
      const p = findPlayer(s, action.playerId)
      if (!p || p.status !== 'club' || !p.clubId || p.clubId === s.myClubId) return notify(s, '只可向友聯其他球會斟介', 'error')
      if (p.contract < 2) return notify(s, '合約剩 1 季的球員不可出售', 'error')
      if (p.lockSeasons > 0) return notify(s, '該球員處於強制收購禁售期', 'error')
      const { min, max } = negotiationRange(p)
      if (!isInteger(action.amount) || action.amount < min || action.amount > max)
        return notify(s, `斟介金額須為 ${min} 至 ${max} 之間的整數`, 'error')
      if (action.amount > availableFunds(s, s.myClubId)) return notify(s, '出價高於流動資金', 'error')
      if (s.negotiations.some((n) => n.playerId === p.id && n.buyerClubId === s.myClubId))
        return notify(s, '你已對此球員發出斟介，請等待對方確認', 'error')
      const key = negotiationKey(s.myClubId, p.clubId)
      const used = s.negotiationCounts[key] ?? 0
      if (used >= NEGOTIATION_LIMIT) return notify(s, `同隊每窗限 ${NEGOTIATION_LIMIT} 單，已達上限`, 'error')
      const next: LeagueState = {
        ...s,
        negotiations: [
          ...s.negotiations,
          { id: `n-${s.seq + 1}`, playerId: p.id, buyerClubId: s.myClubId, sellerClubId: p.clubId, amount: action.amount, createdAt: action.now },
        ],
        negotiationCounts: { ...s.negotiationCounts, [key]: used + 1 },
        seq: s.seq + 1,
      }
      return notify(next, `已向 ${clubName(s, p.clubId)} 發出 ${p.name} 斟介（${action.amount} 友金），等待對方確認`, 'success')
    }

    case 'ACCEPT_NEGOTIATION': {
      const n = s.negotiations.find((x) => x.id === action.id)
      if (!n) return notify(s, '此斟介已失效', 'error')
      const p = findPlayer(s, n.playerId)
      if (!p || p.clubId !== n.sellerClubId) return notify(s, '此斟介已失效', 'error')
      if (n.amount > availableFunds(s, n.buyerClubId)) return notify(s, `${clubName(s, n.buyerClubId)} 資金不足，斟介失敗`, 'error')
      let next = patchPlayer(s, p.id, {
        clubId: n.buyerClubId,
        fee: n.amount,
        salary: seasonSalary(n.amount, p.age),
        lastNegotiatedFee: n.amount,
      })
      next = adjustFunds(adjustFunds(next, n.buyerClubId, -n.amount), n.sellerClubId, n.amount)
      next = {
        ...next,
        negotiations: next.negotiations.filter((x) => x.playerId !== p.id),
        auctions: next.auctions.filter((a) => a.playerId !== p.id),
      }
      next = addLog(
        next,
        'negotiation',
        `${clubName(s, n.sellerClubId)} → ${clubName(s, n.buyerClubId)} 斟介成交：${p.name} ${formatAmount(n.amount)} 友金`,
        action.now,
      )
      return notify(next, `斟介成交：${p.name} 以 ${formatAmount(n.amount)} 友金轉會`, 'success')
    }

    case 'REJECT_NEGOTIATION': {
      const n = s.negotiations.find((x) => x.id === action.id)
      if (!n) return s
      const p = findPlayer(s, n.playerId)
      return notify({ ...s, negotiations: s.negotiations.filter((x) => x.id !== n.id) }, `已拒絕 ${p?.name} 的斟介`, 'info')
    }

    case 'FORCE': {
      if (s.phase !== 'buy') return notify(s, '強制收購只在第一階段收購市開放', 'error')
      const p = findPlayer(s, action.playerId)
      if (!p || p.status !== 'club' || !p.clubId || p.clubId === s.myClubId) return notify(s, '只可強制收購友聯其他球會球員', 'error')
      if (p.lockSeasons > 0) return notify(s, '該球員處於強制收購禁售期', 'error')
      const minimum = forceMinimum(p)
      if (!isInteger(action.amount) || action.amount < minimum)
        return notify(s, `強制收購須為整數且不少於 ${formatAmount(minimum)} 友金`, 'error')
      if (action.amount > availableFunds(s, s.myClubId)) return notify(s, '出價高於流動資金', 'error')
      const cancelled = s.negotiations.filter((n) => n.playerId === p.id).length
      const sellerId = p.clubId
      let next = patchPlayer(s, p.id, {
        clubId: s.myClubId,
        fee: action.amount,
        salary: seasonSalary(action.amount, p.age),
        contract: 4,
        lockSeasons: 2,
        lastNegotiatedFee: null,
        released: false,
      })
      next = adjustFunds(adjustFunds(next, s.myClubId, -action.amount), sellerId, action.amount)
      next = {
        ...next,
        negotiations: next.negotiations.filter((n) => n.playerId !== p.id),
        auctions: next.auctions.filter((a) => a.playerId !== p.id),
      }
      next = addLog(
        next,
        'force',
        `${clubName(s, s.myClubId)} 以 ${formatAmount(action.amount)} 友金強制收購 ${clubName(s, sellerId)} 的 ${p.name}`,
        action.now,
      )
      const suffix = cancelled ? `，已自動取消 ${cancelled} 單未完成斟介` : ''
      return notify(next, `強制收購成功：${p.name} 簽約 4 季（首 2 季禁售）${suffix}`, 'success')
    }

    case 'SUBMIT_RESULT': {
      const m = s.matches.find((x) => x.id === action.matchId)
      if (!m) return s
      if (!isInteger(action.homeGoals) || !isInteger(action.awayGoals) || action.homeGoals < 0 || action.awayGoals < 0)
        return notify(s, '進球數須為 0 或以上的整數', 'error')
      const next: LeagueState = {
        ...s,
        matches: s.matches.map((x) =>
          x.id === m.id ? { ...x, homeGoals: action.homeGoals, awayGoals: action.awayGoals, decider: action.decider } : x,
        ),
      }
      return notify(next, `賽果已提交：${clubName(s, m.homeId)} ${action.homeGoals} : ${action.awayGoals} ${clubName(s, m.awayId)}`, 'success')
    }

    case 'IMPORT_PLAYERS': {
      const byId = new Map(s.players.map((p) => [p.id, p]))
      let added = 0
      for (const p of action.players) {
        if (!byId.has(p.id)) added++
        byId.set(p.id, { ...byId.get(p.id), ...p })
      }
      let next: LeagueState = { ...s, players: [...byId.values()] }
      next = addLog(next, 'import', `管理員匯入 CSV：更新 ${action.players.length - added} 人、新增 ${added} 人`, action.now)
      return notify(next, `CSV 匯入完成：更新 ${action.players.length - added} 人，新增 ${added} 人`, 'success')
    }

    case 'NOTIFY':
      return notify(s, action.text, action.tone)

    case 'DISMISS':
      return { ...s, notice: null }
  }
}

interface LeagueContextValue {
  state: LeagueState
  dispatch: React.Dispatch<LeagueAction>
  now: number | null
}

const LeagueContext = createContext<LeagueContextValue | null>(null)

export function LeagueProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState)
  const [now, setNow] = useState<number | null>(null)
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    const start = Date.now()
    dispatch({ type: 'INIT', now: start })
    setNow(start)
    const tick = setInterval(() => {
      const t = Date.now()
      setNow(t)
      dispatch({ type: 'TICK', now: t })
    }, 500)
    return () => clearInterval(tick)
  }, [])

  // Simulated rival managers so the live auction board feels competitive in the demo.
  useEffect(() => {
    const rival = setInterval(() => {
      const s = stateRef.current
      if (!s.ready || s.phase !== 'buy' || Math.random() > 0.35) return
      const t = Date.now()
      const targets = s.auctions.filter(
        (a) =>
          (a.leaderClubId === s.myClubId && a.endsAt !== null && a.endsAt - t > 8_000) ||
          (a.sellerClubId === s.myClubId && !a.leaderClubId),
      )
      const target = targets[Math.floor(Math.random() * targets.length)]
      if (!target) return
      const amount = target.leaderClubId ? target.bid + BID_STEP : target.floor
      const rivals = s.clubs.filter(
        (c) => c.id !== s.myClubId && c.id !== target.sellerClubId && availableFunds(s, c.id, target.id) >= amount,
      )
      const bidder = rivals[Math.floor(Math.random() * rivals.length)]
      if (!bidder) return
      dispatch({ type: 'BID', auctionId: target.id, clubId: bidder.id, amount, now: t })
    }, 6_000)
    return () => clearInterval(rival)
  }, [])

  return <LeagueContext.Provider value={{ state, dispatch, now }}>{children}</LeagueContext.Provider>
}

export function useLeague() {
  const ctx = useContext(LeagueContext)
  if (!ctx) throw new Error('useLeague must be used within LeagueProvider')
  return ctx
}
