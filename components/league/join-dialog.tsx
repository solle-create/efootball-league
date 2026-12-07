'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { START_FUNDS } from '@/lib/league/rules'
import { useLeague } from '@/lib/league/store'
import { Amount, Modal } from './ui'

const inputClass =
  'h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50'

export function JoinDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { dispatch } = useLeague()
  const [manager, setManager] = useState('')
  const [club, setClub] = useState('')
  const [contact, setContact] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!manager.trim() || !club.trim()) return
    dispatch({ type: 'NOTIFY', text: `已收到 ${manager.trim()}（${club.trim()}）的加入申請，管理員將於 WhatsApp 群組聯絡你`, tone: 'success' })
    setManager('')
    setClub('')
    setContact('')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="我要加入友聯"
      description={
        <span className="inline-flex flex-wrap items-center gap-1">
          新球會起始預算 <Amount value={START_FUNDS} className="text-foreground" />，須於轉會窗內註冊最少 23 名普卡。
        </span>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
          領隊名稱
          <input required maxLength={20} value={manager} onChange={(e) => setManager(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
          心儀球會
          <input required maxLength={30} value={club} onChange={(e) => setClub(e.target.value)} className={inputClass} placeholder="例如：Chelsea" />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
          WhatsApp 聯絡（選填）
          <input type="tel" maxLength={20} value={contact} onChange={(e) => setContact(e.target.value)} className={inputClass} />
        </label>
        <Button type="submit" size="lg" className="mt-1 h-11">
          提交申請
        </Button>
      </form>
    </Modal>
  )
}
