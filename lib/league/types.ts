export type Phase = 'league' | 'buy' | 'supplement'
export type PlayerStatus = 'club' | 'overseas' | 'free'
export type PositionGroup = 'FW' | 'MF' | 'DF' | 'GK'

export interface Club {
  id: string
  name: string
  short: string
  manager: string
  funds: number
  /** Registered players not itemised in this demo roster, summarised as a count and salary total. */
  otherCount: number
  otherSalary: number
}

export interface Player {
  id: string
  name: string
  age: number
  position: string
  ovr: number
  fee: number
  salary: number
  contract: number
  lockSeasons: number
  status: PlayerStatus
  clubId: string | null
  realClub: string
  released: boolean
  lastNegotiatedFee: number | null
}

export type AuctionKind = 'overseas' | 'free' | 'listed'

export interface Auction {
  id: string
  playerId: string
  kind: AuctionKind
  sellerClubId: string | null
  floor: number
  bid: number
  leaderClubId: string | null
  endsAt: number | null
}

export interface Negotiation {
  id: string
  playerId: string
  buyerClubId: string
  sellerClubId: string
  amount: number
  createdAt: number
}

export interface Match {
  id: string
  competition: 'league' | 'cup'
  round: string
  homeId: string
  awayId: string
  homeGoals: number | null
  awayGoals: number | null
  tieId?: string
  leg?: 1 | 2
  decider?: { winnerId: string; method: 'et' | 'pens' }
}

export interface CupTie {
  id: string
  stage: string
  firstHomeId: string
  firstAwayId: string
}

export type LogKind =
  | 'auction'
  | 'buy-now'
  | 'negotiation'
  | 'force'
  | 'list'
  | 'release'
  | 'renew'
  | 'settlement'
  | 'import'

export interface LogEntry {
  id: string
  at: number
  kind: LogKind
  text: string
}

export interface Notice {
  id: number
  text: string
  tone: 'info' | 'success' | 'error'
}

export interface LeagueState {
  ready: boolean
  phase: Phase
  myClubId: string
  clubs: Club[]
  players: Player[]
  auctions: Auction[]
  negotiations: Negotiation[]
  negotiationCounts: Record<string, number>
  matches: Match[]
  cupTies: CupTie[]
  log: LogEntry[]
  notice: Notice | null
  seq: number
}
