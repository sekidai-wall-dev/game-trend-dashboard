import { changeDirection, formatChange } from '../lib/dashboard'

/** 24時間前からの増減。色だけに頼らず、矢印と符号でも分かるようにする */
export function ChangeBadge({ pct }: { pct: number | null }) {
  const direction = changeDirection(pct)
  const arrow = { up: '▲', down: '▼', flat: '' }[direction]
  return (
    <span className={`change change-${direction}`} title="24時間前との比較">
      {arrow && <span aria-hidden="true">{arrow} </span>}
      {formatChange(pct)}
    </span>
  )
}

/** ゲームの画像。画像がないゲームは名前の頭文字で代える */
export function GameThumb({ src, name, size = 'small' }: { src: string | null; name: string | null; size?: 'small' | 'large' }) {
  if (!src) {
    return (
      <span className={`thumb thumb-${size} thumb-empty`} aria-hidden="true">
        {(name ?? '?').slice(0, 1)}
      </span>
    )
  }
  // 画像は装飾（名前は隣に文字で出す）なので alt は空にする
  return <img className={`thumb thumb-${size}`} src={src} alt="" loading="lazy" />
}

/**
 * 直近7日の小さなグラフ。軸や目盛りは出さず、増えているか減っているかだけを見せる。
 * 最初に開かれるホームでグラフのライブラリ（Recharts）を読まずに済むよう、SVG の折れ線で描く
 */
export function Sparkline({ values }: { values: (number | null)[] }) {
  const points = sparklinePoints(values)
  if (points === null) {
    return <span className="sparkline sparkline-empty">集計中</span>
  }
  const present = values.filter((v): v is number => v !== null)
  const rising = present[present.length - 1] >= present[0]
  return (
    <span className="sparkline" aria-hidden="true">
      <svg viewBox="0 0 100 32" width="100%" height="32" preserveAspectRatio="none">
        <polyline
          points={points}
          fill="none"
          stroke={rising ? 'var(--up)' : 'var(--down)'}
          strokeWidth={2}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  )
}

/**
 * 折れ線の点（SVG の points）。横は 0〜100、縦は最小〜最大を 30〜2 に広げる（上下に線の太さ分の余白）。
 * 値のない日はとばして前後をつなぐ。値が2つ未満なら null
 */
export function sparklinePoints(values: (number | null)[]): string | null {
  const present = values.flatMap((v, i) => (v === null ? [] : [{ i, v }]))
  if (present.length < 2) return null
  const min = Math.min(...present.map((p) => p.v))
  const max = Math.max(...present.map((p) => p.v))
  const step = 100 / (values.length - 1)
  return present
    .map(({ i, v }) => {
      const y = max === min ? 16 : 30 - ((v - min) / (max - min)) * 28
      return `${+(i * step).toFixed(2)},${+y.toFixed(2)}`
    })
    .join(' ')
}

export function GenreChips({ genres }: { genres: string[] }) {
  if (genres.length === 0) return null
  return (
    <ul className="chips" aria-label="ジャンル">
      {genres.map((g) => (
        <li key={g}>{g}</li>
      ))}
    </ul>
  )
}
