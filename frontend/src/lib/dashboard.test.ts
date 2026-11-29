import { describe, expect, it } from 'vitest'
import { axisTicks, changeDirection, describeSeries, formatChange, formatCompact, formatPointLabel, formatPrice, formatReleaseDate, saleRanges } from './dashboard'

describe('数の表示', () => {
  it('1万以上は「万」で短くする', () => {
    expect(formatCompact(9800)).toBe('9,800')
    expect(formatCompact(3481257)).toBe('348.1万')
  })

  it('増減率は符号を付け、比べる値がなければ「—」', () => {
    expect(formatChange(12.5)).toBe('+12.5%')
    expect(formatChange(-3)).toBe('-3%')
    expect(formatChange(null)).toBe('—')
    expect(changeDirection(null)).toBe('flat')
    expect(changeDirection(-0.1)).toBe('down')
  })

  it('価格は無料・不明・円を分ける', () => {
    expect(formatPrice({ is_free: true, price_jpy: 0 })).toBe('基本無料')
    expect(formatPrice({ is_free: false, price_jpy: null })).toBe('—')
    expect(formatPrice({ is_free: false, price_jpy: 4510 })).toBe('¥4,510')
  })
})

describe('日付の表示', () => {
  it('グラフの横軸は日本時間で出す', () => {
    expect(formatPointLabel('2026-11-24T08:00:00+00:00', 'hour')).toBe('11/24 17時')
    expect(formatPointLabel('2026-11-03', 'day')).toBe('11/3')
  })

  it('発売日に曜日を付ける', () => {
    expect(formatReleaseDate('2026-12-01')).toBe('12/1（火）')
  })
})

describe('saleRanges', () => {
  it('割引の続いた日をひとつの期間にまとめる', () => {
    const points = [
      { t: '2026-11-01', players: 1, discount_percent: 0 },
      { t: '2026-11-02', players: 1, discount_percent: 50 },
      { t: '2026-11-03', players: 1, discount_percent: 50 },
      { t: '2026-11-04', players: 1, discount_percent: 0 },
      { t: '2026-11-05', players: 1, discount_percent: 30 },
    ]
    expect(saleRanges(points)).toEqual([
      { from: '2026-11-02', to: '2026-11-03', percent: 50 },
      { from: '2026-11-05', to: '2026-11-05', percent: 30 },
    ])
  })
})

describe('describeSeries', () => {
  it('グラフの最大・最小・最新を文にする', () => {
    const points = [
      { t: '2026-11-22', players: 800 },
      { t: '2026-11-23', players: 1200 },
      { t: '2026-11-24', players: 1000 },
      { t: '2026-11-25', players: null },
    ]
    expect(describeSeries(points, 'day')).toBe('最大 1,200人（11/23）、最小 800人（11/22）、最新 1,000人')
    expect(describeSeries([], 'day')).toBe('データはまだありません')
  })
})

describe('グラフの横軸の目盛り', () => {
  // 日本時間 11/28 22時 から 11/29 4時 まで（UTC では 13時から19時）。15時台は取得が抜けている
  const hours = ['2026-11-28T13:00:00+00:00', '2026-11-28T14:00:00+00:00', '2026-11-28T16:00:00+00:00', '2026-11-28T17:00:00+00:00', '2026-11-28T18:00:00+00:00', '2026-11-28T19:00:00+00:00']

  it('24時間は3時間ごと。0時は日付を出し、抜けた時刻には付けない', () => {
    const { ticks, format } = axisTicks(hours, '24h')
    // 日本時間 0時（UTC 15時）は抜けているので、3時（UTC 18時）だけ
    expect(ticks).toEqual(['2026-11-28T18:00:00+00:00'])
    expect(format('2026-11-28T18:00:00+00:00')).toBe('3時')
    expect(format('2026-11-28T15:00:00+00:00')).toBe('11/29')
  })

  it('7日は毎日0時', () => {
    const { ticks, format } = axisTicks([...hours, '2026-11-29T15:00:00+00:00'], '7d')
    expect(ticks).toEqual(['2026-11-29T15:00:00+00:00'])
    expect(format(ticks[0])).toBe('11/30')
  })

  it('30日は毎週月曜日、90日は毎月1日と16日', () => {
    const days = ['2026-11-15', '2026-11-16', '2026-11-22', '2026-11-23', '2026-11-30', '2026-12-01']
    expect(axisTicks(days, '30d').ticks).toEqual(['2026-11-16', '2026-11-23', '2026-11-30'])
    expect(axisTicks(days, '90d').ticks).toEqual(['2026-11-16', '2026-12-01'])
  })

  it('決まった位置の目盛りが2つ未満のときは、点ごとに付ける（データが数日分しかないとき）', () => {
    const days = ['2026-11-26', '2026-11-27', '2026-11-28']
    expect(axisTicks(days, '30d').ticks).toEqual(days)
  })
})
