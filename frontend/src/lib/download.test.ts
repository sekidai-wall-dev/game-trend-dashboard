import { describe, expect, it } from 'vitest'
import { fileName } from './download'

describe('fileName', () => {
  it('サーバーが付けたファイル名を使う', () => {
    expect(fileName('attachment; filename=ranking_20261205_1000.csv')).toBe('ranking_20261205_1000.csv')
    expect(fileName('attachment; filename="genres_20261205_1000.csv"')).toBe('genres_20261205_1000.csv')
  })

  it('日本語の名前は filename*（UTF-8）のほうを使う', () => {
    const disposition = `attachment; filename=players_hourly_.csv; filename*=utf-8''${encodeURIComponent('players_hourly_モンスターハンター_20261205_1000.csv')}`
    expect(fileName(disposition)).toBe('players_hourly_モンスターハンター_20261205_1000.csv')
  })

  it('名前がなければ、決まった名前にする', () => {
    expect(fileName(null)).toBe('download.csv')
    expect(fileName('attachment')).toBe('download.csv')
  })
})
