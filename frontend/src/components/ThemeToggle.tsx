import { THEMES, useTheme } from '../lib/theme'

/** 明るい表示と暗い表示の切り替え（ヘッダーに置く） */
export function ThemeToggle() {
  const [theme, setTheme] = useTheme()
  return (
    <div className="theme-toggle" role="group" aria-label="表示の色">
      {THEMES.map((t) => (
        <button key={t.key} type="button" aria-pressed={theme === t.key} onClick={() => setTheme(t.key)}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
