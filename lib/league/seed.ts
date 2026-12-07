import { BASE_PRICE, seasonSalary } from './rules'
import type { Auction, Club, CupTie, LeagueState, Match, Player } from './types'

type PlayerSeed = Omit<Player, 'salary' | 'released' | 'lastNegotiatedFee' | 'lockSeasons'> &
  Partial<Pick<Player, 'lockSeasons' | 'lastNegotiatedFee'>>

function player(seed: PlayerSeed): Player {
  return {
    lockSeasons: 0,
    lastNegotiatedFee: null,
    released: false,
    ...seed,
    salary: seasonSalary(seed.fee, seed.age),
  }
}

const clubs: Club[] = [
  { id: 'ars', name: 'Arsenal', short: 'ARS', manager: '阿Ken', funds: 2950, otherCount: 16, otherSalary: 1900 },
  { id: 'rma', name: 'Real Madrid', short: 'RMA', manager: '細輝', funds: 3600, otherCount: 19, otherSalary: 1700 },
  { id: 'acm', name: 'AC Milan', short: 'ACM', manager: 'Leo仔', funds: 2400, otherCount: 17, otherSalary: 1500 },
  { id: 'int', name: 'Inter Milan', short: 'INT', manager: '肥仔明', funds: 2300, otherCount: 20, otherSalary: 1800 },
]

const players: Player[] = [
  player({ id: 'p01', name: 'Bukayo Saka', age: 24, position: 'RWF', ovr: 85, fee: 380, contract: 3, status: 'club', clubId: 'ars', realClub: 'Arsenal' }),
  player({ id: 'p02', name: 'William Saliba', age: 25, position: 'CB', ovr: 85, fee: 340, contract: 2, status: 'club', clubId: 'ars', realClub: 'Arsenal' }),
  player({ id: 'p03', name: 'Martin Ødegaard', age: 27, position: 'AMF', ovr: 85, fee: 300, contract: 1, status: 'club', clubId: 'ars', realClub: 'Arsenal' }),
  player({ id: 'p04', name: 'Declan Rice', age: 27, position: 'DMF', ovr: 85, fee: 320, contract: 4, lockSeasons: 2, status: 'club', clubId: 'ars', realClub: 'Arsenal' }),
  player({ id: 'p05', name: 'Lautaro Martínez', age: 29, position: 'CF', ovr: 85, fee: 260, contract: 2, status: 'club', clubId: 'ars', realClub: 'Inter Milan' }),
  player({ id: 'p06', name: 'Kylian Mbappé', age: 27, position: 'CF', ovr: 88, fee: 520, contract: 3, status: 'club', clubId: 'rma', realClub: 'Real Madrid' }),
  player({ id: 'p07', name: 'Jude Bellingham', age: 23, position: 'AMF', ovr: 87, fee: 480, contract: 4, lockSeasons: 1, status: 'club', clubId: 'rma', realClub: 'Real Madrid' }),
  player({ id: 'p08', name: 'Vinícius Júnior', age: 26, position: 'LWF', ovr: 87, fee: 450, contract: 2, status: 'club', clubId: 'rma', realClub: 'Real Madrid' }),
  player({ id: 'p09', name: 'Thibaut Courtois', age: 34, position: 'GK', ovr: 86, fee: 160, contract: 1, status: 'club', clubId: 'rma', realClub: 'Real Madrid' }),
  player({ id: 'p10', name: 'Rafael Leão', age: 27, position: 'LWF', ovr: 84, fee: 280, contract: 3, status: 'club', clubId: 'acm', realClub: 'AC Milan' }),
  player({ id: 'p11', name: 'Mike Maignan', age: 31, position: 'GK', ovr: 85, fee: 200, contract: 2, status: 'club', clubId: 'acm', realClub: 'AC Milan' }),
  player({ id: 'p12', name: 'Theo Hernández', age: 29, position: 'LB', ovr: 84, fee: 230, contract: 2, lastNegotiatedFee: 230, status: 'club', clubId: 'acm', realClub: 'Al Hilal' }),
  player({ id: 'p13', name: 'Nicolò Barella', age: 29, position: 'CMF', ovr: 85, fee: 260, contract: 3, status: 'club', clubId: 'int', realClub: 'Inter Milan' }),
  player({ id: 'p14', name: 'Alessandro Bastoni', age: 27, position: 'CB', ovr: 85, fee: 270, contract: 2, status: 'club', clubId: 'int', realClub: 'Inter Milan' }),
  player({ id: 'p15', name: 'Hakan Çalhanoğlu', age: 32, position: 'DMF', ovr: 84, fee: 170, contract: 1, status: 'club', clubId: 'int', realClub: 'Inter Milan' }),
  player({ id: 'p16', name: 'Erling Haaland', age: 26, position: 'CF', ovr: 88, fee: BASE_PRICE, contract: 0, status: 'overseas', clubId: null, realClub: 'Manchester City' }),
  player({ id: 'p17', name: 'Rodri', age: 30, position: 'DMF', ovr: 87, fee: BASE_PRICE, contract: 0, status: 'overseas', clubId: null, realClub: 'Manchester City' }),
  player({ id: 'p18', name: 'Kevin De Bruyne', age: 35, position: 'AMF', ovr: 85, fee: BASE_PRICE, contract: 0, status: 'overseas', clubId: null, realClub: 'Napoli' }),
  player({ id: 'p19', name: 'Mohamed Salah', age: 34, position: 'RWF', ovr: 86, fee: BASE_PRICE, contract: 0, status: 'overseas', clubId: null, realClub: 'Liverpool' }),
  player({ id: 'p20', name: 'Virgil van Dijk', age: 35, position: 'CB', ovr: 85, fee: BASE_PRICE, contract: 0, status: 'free', clubId: null, realClub: '自由身' }),
  player({ id: 'p21', name: 'Alisson Becker', age: 34, position: 'GK', ovr: 85, fee: BASE_PRICE, contract: 0, status: 'free', clubId: null, realClub: '自由身' }),
]

/** endsAt values are offsets in ms; INIT converts them to absolute timestamps on the client. */
const auctions: Auction[] = [
  { id: 'a1', playerId: 'p16', kind: 'overseas', sellerClubId: null, floor: BASE_PRICE, bid: 180, leaderClubId: 'rma', endsAt: 52_000 },
  { id: 'a2', playerId: 'p20', kind: 'free', sellerClubId: null, floor: BASE_PRICE, bid: 120, leaderClubId: 'int', endsAt: 38_000 },
  { id: 'a3', playerId: 'p17', kind: 'overseas', sellerClubId: null, floor: BASE_PRICE, bid: BASE_PRICE, leaderClubId: null, endsAt: null },
  { id: 'a4', playerId: 'p18', kind: 'overseas', sellerClubId: null, floor: BASE_PRICE, bid: BASE_PRICE, leaderClubId: null, endsAt: null },
  { id: 'a5', playerId: 'p19', kind: 'overseas', sellerClubId: null, floor: BASE_PRICE, bid: BASE_PRICE, leaderClubId: null, endsAt: null },
  { id: 'a6', playerId: 'p21', kind: 'free', sellerClubId: null, floor: BASE_PRICE, bid: BASE_PRICE, leaderClubId: null, endsAt: null },
  { id: 'a7', playerId: 'p11', kind: 'listed', sellerClubId: 'acm', floor: 150, bid: 150, leaderClubId: null, endsAt: null },
]

const matches: Match[] = [
  { id: 'm01', competition: 'league', round: 'R1', homeId: 'ars', awayId: 'rma', homeGoals: 2, awayGoals: 1 },
  { id: 'm02', competition: 'league', round: 'R1', homeId: 'acm', awayId: 'int', homeGoals: 1, awayGoals: 1 },
  { id: 'm03', competition: 'league', round: 'R2', homeId: 'int', awayId: 'ars', homeGoals: 0, awayGoals: 2 },
  { id: 'm04', competition: 'league', round: 'R2', homeId: 'rma', awayId: 'acm', homeGoals: 3, awayGoals: 1 },
  { id: 'm05', competition: 'league', round: 'R3', homeId: 'ars', awayId: 'acm', homeGoals: 1, awayGoals: 1 },
  { id: 'm06', competition: 'league', round: 'R3', homeId: 'rma', awayId: 'int', homeGoals: 2, awayGoals: 2 },
  { id: 'm07', competition: 'league', round: 'R4', homeId: 'rma', awayId: 'ars', homeGoals: 1, awayGoals: 0 },
  { id: 'm08', competition: 'league', round: 'R4', homeId: 'int', awayId: 'acm', homeGoals: 2, awayGoals: 1 },
  { id: 'm09', competition: 'league', round: 'R5', homeId: 'acm', awayId: 'ars', homeGoals: null, awayGoals: null },
  { id: 'm10', competition: 'league', round: 'R5', homeId: 'int', awayId: 'rma', homeGoals: null, awayGoals: null },
  { id: 'm11', competition: 'league', round: 'R6', homeId: 'ars', awayId: 'int', homeGoals: null, awayGoals: null },
  { id: 'm12', competition: 'league', round: 'R6', homeId: 'acm', awayId: 'rma', homeGoals: null, awayGoals: null },
  { id: 'c1a', competition: 'cup', round: '準決賽 首回合', tieId: 't1', leg: 1, homeId: 'ars', awayId: 'int', homeGoals: 1, awayGoals: 0 },
  { id: 'c1b', competition: 'cup', round: '準決賽 次回合', tieId: 't1', leg: 2, homeId: 'int', awayId: 'ars', homeGoals: null, awayGoals: null },
  { id: 'c2a', competition: 'cup', round: '準決賽 首回合', tieId: 't2', leg: 1, homeId: 'rma', awayId: 'acm', homeGoals: 2, awayGoals: 2 },
  { id: 'c2b', competition: 'cup', round: '準決賽 次回合', tieId: 't2', leg: 2, homeId: 'acm', awayId: 'rma', homeGoals: null, awayGoals: null },
]

const cupTies: CupTie[] = [
  { id: 't1', stage: '準決賽', firstHomeId: 'ars', firstAwayId: 'int' },
  { id: 't2', stage: '準決賽', firstHomeId: 'rma', firstAwayId: 'acm' },
]

export function createInitialState(): LeagueState {
  return {
    ready: false,
    phase: 'buy',
    myClubId: 'ars',
    clubs,
    players,
    auctions,
    negotiations: [{ id: 'n1', playerId: 'p05', buyerClubId: 'acm', sellerClubId: 'ars', amount: 240, createdAt: 0 }],
    negotiationCounts: { 'acm->ars': 1 },
    matches,
    cupTies,
    log: [
      { id: 'seed-4', at: 0, kind: 'settlement', text: '2026 夏季窗結算完成：Inter Milan 註冊 23 人，Arsenal 21 人（待補購）' },
      { id: 'seed-3', at: 0, kind: 'force', text: 'Arsenal 以 640 友金強制收購 Declan Rice（簽約 4 季，首 2 季禁售）' },
      { id: 'seed-2', at: 0, kind: 'negotiation', text: 'AC Milan 與 Al Hilal 斟介完成：Theo Hernández 230 友金' },
      { id: 'seed-1', at: 0, kind: 'force', text: 'Real Madrid 以 960 友金強制收購 Jude Bellingham' },
    ],
    notice: null,
    seq: 0,
  }
}
