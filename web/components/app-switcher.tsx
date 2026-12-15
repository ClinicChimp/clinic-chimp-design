'use client'

import { useEffect, useId, useRef, useState } from 'react'
import styles from './app-switcher.module.css'

export type SuiteApp = { id: string; label: string; href: string | null; current: boolean }

const art: Record<string, string> = {
  analytics: 'analytics', prepay: 'finance', tasks: 'tasks',
  'patient-comms': 'messages', 'clinical-support': 'clinical', inventory: 'inventory',
  roster: 'roster', bookings: 'appointments', referrals: 'referral',
  notes: 'clinical-note', learning: 'training', documents: 'folder',
}

function AppIcon({ id }: { id: string }) {
  const file = art[id]
  return (
    <svg className={styles.icon} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {file ? <image href={`/brand/${file}-ink-accent-v1.webp`} width="24" height="24" preserveAspectRatio="xMidYMid meet" /> :
        <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" fill="none" stroke="currentColor" strokeWidth="1.6" />}
    </svg>
  )
}

type Props = {
  current: Pick<SuiteApp, 'id' | 'label'>
  apps: SuiteApp[]
  onNavigate?: () => void
}

export function AppSwitcher({ apps, current, onNavigate }: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const choices = apps.filter(a => !a.current && a.id !== current.id && a.href)
  const search = choices.length >= 7
  const all = [{ ...current, current: true, href: null }, ...choices].map(app =>
    app.id === 'clinical-support' ? { ...app, label: 'Clinical Assistant' } : app
  )
  const shown = all.filter(a => a.label.toLowerCase().includes(query.trim().toLowerCase()))

  // Use the browser's top layer so overflow on the scrolling rail cannot clip the menu.
  useEffect(() => {
    const element = panel.current
    const button = trigger.current
    if (!element || !button) return
    function place() {
      if (!element || !button) return
      const rect = button.getBoundingClientRect()
      const width = Math.min(Math.max(rect.width, 228), window.innerWidth - 16)
      const above = rect.top >= window.innerHeight - rect.bottom
      element.style.width = width + 'px'
      element.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)) + 'px'
      element.style.bottom = above ? window.innerHeight - rect.top + 6 + 'px' : 'auto'
      element.style.top = above ? 'auto' : rect.bottom + 6 + 'px'
      element.style.maxHeight = Math.min(428, Math.max(rect.top, window.innerHeight - rect.bottom) - 16) + 'px'
    }
    function toggle() {
      const visible = element?.matches(':popover-open') ?? false
      setOpen(visible)
      if (!visible) setQuery('')
    }
    element.addEventListener('beforetoggle', place)
    element.addEventListener('toggle', toggle)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place)
    return () => {
      element.removeEventListener('beforetoggle', place)
      element.removeEventListener('toggle', toggle)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place)
    }
  }, [choices.length])

  const row = <><AppIcon id={current.id} /><span className={styles.label}>{current.label}</span></>
  if (!choices.length) {
    return <div className={styles.root}><div className={styles.trigger}>{row}</div></div>
  }
  return (
    <div className={styles.root}>
      <button type="button" className={styles.trigger} ref={trigger} popoverTarget={id}
        aria-expanded={open} aria-label={`Switch app, current app ${current.label}`}>
        {row}
        <svg className={styles.chevrons} width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="m5 6 3-3 3 3M5 10l3 3 3-3" />
        </svg>
      </button>
      <div className={styles.panel} id={id} ref={panel} popover="auto">
        {search && (
          <div className={styles.filter}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
            </svg>
            <input type="search" className={styles.search} value={query} placeholder="Find an app"
              aria-label="Find an app" onChange={e => setQuery(e.target.value)} />
          </div>
        )}
        <nav className={styles.list} aria-label="Switch app">
          {shown.map(app => {
            const item = <><AppIcon id={app.id} /><span className={styles.label}>{app.label}</span></>
            return app.current || !app.href ? (
              <span key={app.id} className={styles.entry} aria-current="page">
                {item}
                <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="m4 10 4 4 8-9" />
                </svg>
              </span>
            ) : (
              <a key={app.id} className={styles.entry} href={app.href}
                onClick={() => { panel.current?.hidePopover(); onNavigate?.() }}>{item}</a>
            )
          })}
          {!shown.length && <span className={styles.empty} role="status">No matching apps</span>}
        </nav>
      </div>
    </div>
  )
}
