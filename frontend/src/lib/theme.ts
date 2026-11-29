import { useState } from 'react'

/** 表示の色。初期は明るい表示。選んだものはブラウザーに覚えさせる */
export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'theme'

export const THEMES: { key: Theme; label: string }[] = [
  { key: 'light', label: '明るい' },
  { key: 'dark', label: '暗い' },
]

/** 今の表示の色。画面を描く前に index.html の小さなスクリプトが html 要素の data-theme に入れている */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // プライベートモードなどで保存できなくても、今の表示は切り替える
  }
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(currentTheme)
  return [
    theme,
    (next: Theme) => {
      applyTheme(next)
      setTheme(next)
    },
  ]
}
