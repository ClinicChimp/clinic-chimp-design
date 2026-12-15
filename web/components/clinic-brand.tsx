import styles from './clinic-brand.module.css'

export function ChimpMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 246 191" width="34" height="34" aria-hidden="true" focusable="false" data-chimp-mark>
      <image href="/brand/chimp-ink-accent-v1.webp" width="246" height="191" />
    </svg>
  )
}

export function ClinicBrand({ name }: { name?: string | null }) {
  const clinic = name?.trim() || 'Clinic Chimp'
  return (
    <span className={styles.brand}>
      <ChimpMark />
      <span className={styles.name} title={clinic}>{clinic}</span>
    </span>
  )
}
