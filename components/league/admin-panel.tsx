'use client'

import { Download, TriangleAlert, Upload } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { SQUAD_MIN, clubFinance, formatAmount } from '@/lib/league/rules'
import { useLeague } from '@/lib/league/store'
import type { Player, PlayerStatus } from '@/lib/league/types'
import { cn } from '@/lib/utils'
import { Amount, Crest, Panel, Pill, Stat } from './ui'

const CSV_HEADERS = ['player_id', 'name', 'age', 'position', 'ovr', 'fee', 'salary', 'contract', 'lock_seasons', 'status', 'owner_club_id', 'real_club'] as const

function toCsv(players: Player[]) {
  const escape = (v: string | number) => {
    const s = String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const rows = players.map((p) =>
    [p.id, p.name, p.age, p.position, p.ovr, p.fee, p.salary, p.contract, p.lockSeasons, p.status, p.clubId ?? '', p.realClub].map(escape).join(','),
  )
  return [CSV_HEADERS.join(','), ...rows].join('\n')
}

function parseCsvLine(line: string) {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') quoted = false
      else cur += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out.map((s) => s.trim())
}

const STATUSES: PlayerStatus[] = ['club', 'overseas', 'free']

function parseCsv(text: string, clubIds: Set<string>): { players: Player[]; skipped: number } {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return { players: [], skipped: 0 }
  const header = parseCsvLine(lines[0])
  const idx = (k: string) => header.indexOf(k)
  const players: Player[] = []
  let skipped = 0
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line)
    const get = (k: string) => (idx(k) >= 0 ? (cells[idx(k)] ?? '') : '')
    const num = (k: string, fallback: number) => {
      const n = Number(get(k))
      return get(k) !== '' && Number.isInteger(n) && n >= 0 ? n : fallback
    }
    const id = get('player_id').slice(0, 40)
    const name = get('name').slice(0, 60)
    const age = num('age', 0)
    const fee = num('fee', 0)
    if (!id || !name || age < 15 || age > 50 || fee <= 0) {
      skipped++
      continue
    }
    const ownerId = get('owner_club_id')
    const owner = ownerId && clubIds.has(ownerId) ? ownerId : null
    const rawStatus = get('status') as PlayerStatus
    const status: PlayerStatus = owner ? 'club' : STATUSES.includes(rawStatus) && rawStatus !== 'club' ? rawStatus : 'free'
    players.push({
      id,
      name,
      age,
      position: (get('position') || 'CMF').toUpperCase().slice(0, 4),
      ovr: Math.min(99, num('ovr', 75)),
      fee,
      salary: num('salary', Math.ceil(fee * 0.03 * age)),
      contract: Math.min(4, num('contract', owner ? 3 : 0)),
      lockSeasons: Math.min(2, num('lock_seasons', 0)),
      status,
      clubId: owner,
      realClub: get('real_club').slice(0, 60) || get('club_real').slice(0, 60) || '—',
      released: false,
      lastNegotiatedFee: null,
    })
  }
  return { players, skipped }
}

export function AdminPanel() {
  const { state, dispatch } = useLeague()
  const fileRef = useRef<HTMLInputElement>(null)
  const overview = state.clubs.map((club) => ({ club, finance: clubFinance(state, club) }))
  const flagged = overview.filter((o) => o.finance.underSquad || o.finance.bankrupt)

  function exportCsv() {
    const blob = new Blob(['\uFEFF' + toCsv(state.players)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `youlian-players-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function importCsv(file: File) {
    if (file.size > 2_000_000) {
      dispatch({ type: 'NOTIFY', text: 'CSV 檔案過大（上限 2MB）', tone: 'error' })
      return
    }
    const text = await file.text()
    const { players, skipped } = parseCsv(text, new Set(state.clubs.map((c) => c.id)))
    if (players.length === 0) {
      dispatch({ type: 'NOTIFY', text: '找不到有效球員資料，請確認欄位標題（player_id, name, age, fee …）', tone: 'error' })
      return
    }
    dispatch({ type: 'IMPORT_PLAYERS', players, now: Date.now() })
    if (skipped) dispatch({ type: 'NOTIFY', text: `匯入完成，略過 ${skipped} 行無效資料`, tone: 'info' })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="參賽球會">{state.clubs.length}</Stat>
        <Stat label="資料庫球員">{state.players.length}</Stat>
        <Stat label="進行中競價">{state.auctions.filter((a) => a.endsAt !== null).length}</Stat>
        <Stat label="風險球會" tone={flagged.length ? 'red' : 'gold'}>
          {flagged.length}
        </Stat>
      </div>

      <Panel title="全聯賽風控總覽" description={`自動標記「註冊未滿 ${SQUAD_MIN} 人」及「資金不足支付本季薪金」的球隊`}>
        <div className="-mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[560px] text-sm">
            <caption className="sr-only">各球會風控狀況</caption>
            <thead>
              <tr className="text-left text-[11px] text-muted-foreground">
                <th scope="col" className="py-2 font-medium">球會</th>
                <th scope="col" className="py-2 text-right font-medium">流動資金</th>
                <th scope="col" className="py-2 text-right font-medium">本季薪金</th>
                <th scope="col" className="py-2 text-right font-medium">結算後</th>
                <th scope="col" className="py-2 text-center font-medium">註冊</th>
                <th scope="col" className="py-2 pl-3 font-medium">狀態</th>
              </tr>
            </thead>
            <tbody>
              {overview.map(({ club, finance }) => (
                <tr key={club.id} className="border-t">
                  <td className="py-2.5">
                    <span className="flex items-center gap-2">
                      <Crest club={club} mine={club.id === state.myClubId} size="sm" />
                      <span className="font-medium">{club.name}</span>
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <Amount value={club.funds} className="justify-end" />
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{formatAmount(finance.currentSalary)}</td>
                  <td className={cn('py-2.5 text-right font-mono font-bold tabular-nums', finance.bankrupt && 'text-destructive')}>
                    {formatAmount(finance.projected)}
                  </td>
                  <td className={cn('py-2.5 text-center font-mono tabular-nums', finance.underSquad && 'text-destructive')}>
                    {finance.registered}/{SQUAD_MIN}
                  </td>
                  <td className="py-2.5 pl-3">
                    <span className="flex flex-wrap gap-1">
                      {finance.underSquad && <Pill tone="red">未滿 {SQUAD_MIN} 人</Pill>}
                      {finance.bankrupt && <Pill tone="red">破產風險</Pill>}
                      {!finance.underSquad && !finance.bankrupt && <Pill tone="gold">正常</Pill>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {flagged.length > 0 && (
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-destructive">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            轉會窗關閉前請提醒：{flagged.map((f) => f.club.name).join('、')}
          </p>
        )}
      </Panel>

      <Panel title="資料備份與匯入" description="欄位：player_id, name, age, position, ovr, fee, salary, contract, lock_seasons, status, owner_club_id, real_club">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" size="lg" className="h-11 flex-1" onClick={exportCsv}>
            <Download data-icon="inline-start" />
            匯出 CSV 備份
          </Button>
          <Button variant="outline" size="lg" className="h-11 flex-1" onClick={() => fileRef.current?.click()}>
            <Upload data-icon="inline-start" />
            匯入 / 更新 CSV
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            aria-label="選擇 CSV 檔案"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) importCsv(file)
              e.target.value = ''
            }}
          />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          以 player_id 對應：已存在的球員會被更新，新 ID 會新增。owner_club_id 留空即為自由身／海外球員。此示範版資料只存於瀏覽器記憶體，重新整理會還原。
        </p>
      </Panel>
    </div>
  )
}
