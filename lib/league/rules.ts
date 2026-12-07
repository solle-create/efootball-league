import type { Auction, Club, CupTie, LeagueState, Match, Player, PositionGroup } from './types'

export const SQUAD_MIN = 23
export const START_FUNDS = 4000
export const BID_STEP = 10
export const AUCTION_MS = 60_000
export const BASE_PRICE = 100
export const NEGOTIATION_LIMIT = 10

/** 季度薪金 = 轉會費 × 0.03 × 年齡（向上取整） */
export function seasonSalary(fee: number, age: number) {
  return Math.ceil(fee * 0.03 * age)
}

/** 身價 = 季度薪金 ÷ 0.03 ÷ 年齡 */
export function valuation(player: Pick<Player, 'salary' | 'age'>) {
  return Math.round(player.salary / 0.03 / player.age)
}

export function negotiationRange(player: Player) {
  const value = valuation(player)
  return {
    min: Math.max(BASE_PRICE, Math.ceil(value * 0.7)),
    max: Math.max(BASE_PRICE, Math.floor(value * 1.99)),
  }
}

export function forceMinimum(player: Player) {
  const base = player.lastNegotiatedFee ?? valuation(player)
  return Math.max(BASE_PRICE, Math.ceil(base * 2))
}

export function earlyListingMinimum(player: Player) {
  return Math.max(BASE_PRICE, Math.ceil(valuation(player) * 0.7))
}

export function renewalSalary(salary: number) {
  return Math.ceil(salary * 1.1)
}

export function positionGroup(position: string): PositionGroup {
  if (position === 'GK') return 'GK'
  if (['CB', 'LB', 'RB'].includes(position)) return 'DF'
  if (['DMF', 'CMF', 'AMF', 'LMF', 'RMF'].includes(position)) return 'MF'
  return 'FW'
}

const POSITION_ORDER = ['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'LMF', 'RMF', 'AMF', 'LWF', 'RWF', 'SS', 'CF']

export function comparePosition(a: string, b: string) {
  return POSITION_ORDER.indexOf(a) - POSITION_ORDER.indexOf(b)
}

export function isInteger(value: number) {
  return Number.isInteger(value) && Number.isFinite(value)
}

export function committedFunds(auctions: Auction[], clubId: string, excludeAuctionId?: string) {
  return auctions
    .filter((a) => a.leaderClubId === clubId && a.id !== excludeAuctionId)
    .reduce((sum, a) => sum + a.bid, 0)
}

export function availableFunds(state: LeagueState, clubId: string, excludeAuctionId?: string) {
  const club = state.clubs.find((c) => c.id === clubId)
  if (!club) return 0
  return club.funds - committedFunds(state.auctions, clubId, excludeAuctionId)
}

export function clubRoster(players: Player[], clubId: string) {
  return players.filter((p) => p.status === 'club' && p.clubId === clubId)
}

export function clubFinance(state: LeagueState, club: Club) {
  const roster = clubRoster(state.players, club.id)
  const currentSalary = roster.reduce((sum, p) => sum + p.salary, 0) + club.otherSalary
  const nextSalary =
    roster.filter((p) => !p.released && p.contract > 1).reduce((sum, p) => sum + p.salary, 0) + club.otherSalary
  const registered = roster.filter((p) => !p.released).length + club.otherCount
  const projected = club.funds - currentSalary
  const squadValue = roster.reduce((sum, p) => sum + valuation(p), 0)
  return {
    roster,
    currentSalary,
    nextSalary,
    registered,
    projected,
    squadValue,
    bankrupt: projected < 0,
    underSquad: registered < SQUAD_MIN,
  }
}

export interface StandingRow {
  club: Club
  played: number
  won: number
  drawn: number
  lost: number
  gf: number
  ga: number
  gd: number
  pts: number
}

function isPlayed(m: Match): m is Match & { homeGoals: number; awayGoals: number } {
  return m.homeGoals !== null && m.awayGoals !== null
}

/** 排序：積分 > 得失球 > 得球 > 對賽成績 */
export function computeStandings(clubs: Club[], matches: Match[]): StandingRow[] {
  const league = matches.filter((m) => m.competition === 'league').filter(isPlayed)
  const rows = new Map<string, StandingRow>(
    clubs.map((club) => [club.id, { club, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, pts: 0 }]),
  )

  for (const m of league) {
    const home = rows.get(m.homeId)
    const away = rows.get(m.awayId)
    if (!home || !away) continue
    home.played++
    away.played++
    home.gf += m.homeGoals
    home.ga += m.awayGoals
    away.gf += m.awayGoals
    away.ga += m.homeGoals
    if (m.homeGoals > m.awayGoals) {
      home.won++
      home.pts += 3
      away.lost++
    } else if (m.homeGoals < m.awayGoals) {
      away.won++
      away.pts += 3
      home.lost++
    } else {
      home.drawn++
      away.drawn++
      home.pts++
      away.pts++
    }
  }

  const headToHead = (a: string, b: string) =>
    league
      .filter((m) => (m.homeId === a && m.awayId === b) || (m.homeId === b && m.awayId === a))
      .reduce((pts, m) => {
        const mine = m.homeId === a ? m.homeGoals : m.awayGoals
        const theirs = m.homeId === a ? m.awayGoals : m.homeGoals
        return pts + (mine > theirs ? 3 : mine === theirs ? 1 : 0)
      }, 0)

  return [...rows.values()]
    .map((r) => ({ ...r, gd: r.gf - r.ga }))
    .sort(
      (x, y) =>
        y.pts - x.pts ||
        y.gd - x.gd ||
        y.gf - x.gf ||
        headToHead(y.club.id, x.club.id) - headToHead(x.club.id, y.club.id),
    )
}

export interface TieResolution {
  aggFirst: number
  aggSecond: number
  awayFirst: number
  awaySecond: number
  winnerId: string | null
  byAwayGoals: boolean
}

/** 兩回合總比分；總分平手時以作客入球決勝，仍平手則需加時/十二碼 */
export function resolveTie(
  tie: CupTie,
  leg1: { home: number; away: number },
  leg2: { home: number; away: number },
): TieResolution {
  const aggFirst = leg1.home + leg2.away
  const aggSecond = leg1.away + leg2.home
  const awayFirst = leg2.away
  const awaySecond = leg1.away
  if (aggFirst !== aggSecond) {
    return {
      aggFirst,
      aggSecond,
      awayFirst,
      awaySecond,
      winnerId: aggFirst > aggSecond ? tie.firstHomeId : tie.firstAwayId,
      byAwayGoals: false,
    }
  }
  if (awayFirst !== awaySecond) {
    return {
      aggFirst,
      aggSecond,
      awayFirst,
      awaySecond,
      winnerId: awayFirst > awaySecond ? tie.firstHomeId : tie.firstAwayId,
      byAwayGoals: true,
    }
  }
  return { aggFirst, aggSecond, awayFirst, awaySecond, winnerId: null, byAwayGoals: false }
}

export function tieLegs(tie: CupTie, matches: Match[]) {
  const leg1 = matches.find((m) => m.tieId === tie.id && m.leg === 1)
  const leg2 = matches.find((m) => m.tieId === tie.id && m.leg === 2)
  return { leg1, leg2 }
}

export function formatCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatAmount(value: number) {
  return value.toLocaleString('en-US')
}

export function negotiationKey(buyerId: string, sellerId: string) {
  return `${buyerId}->${sellerId}`
}
