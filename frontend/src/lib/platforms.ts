import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api'

/** 機種別のページで選べる機種（backend/config/platforms.php と同じキー。rawgName は RAWG が返す機種の名前） */
export const PLATFORMS = [
  { key: 'switch', label: 'Switch', rawgName: 'Nintendo Switch' },
  { key: 'playstation', label: 'PS5', rawgName: 'PlayStation 5' },
  { key: 'xbox', label: 'Xbox Series X|S', rawgName: 'Xbox Series S/X' },
] as const

export type PlatformKey = (typeof PLATFORMS)[number]['key']

/** 発売カレンダーの機種の絞り込み。PC は Steam で売るゲームも含む */
export const RELEASE_PLATFORMS = [
  { key: null, label: 'すべて' },
  { key: 'switch', label: 'Switch' },
  { key: 'playstation', label: 'PS5' },
  { key: 'xbox', label: 'Xbox' },
  { key: 'pc', label: 'PC' },
] as const

export type ReleasePlatformKey = Exclude<(typeof RELEASE_PLATFORMS)[number]['key'], null>

export function isPlatformKey(value: string | null): value is PlatformKey {
  return PLATFORMS.some((p) => p.key === value)
}

export function isReleasePlatformKey(value: string | null): value is ReleasePlatformKey {
  return RELEASE_PLATFORMS.some((p) => p.key !== null && p.key === value)
}

export type PlatformGame = {
  id: number
  name: string | null
  image_url: string | null
  release_date: string | null
  metacritic: number
  rawg_rating: number | null
  /** Steam でも売っているか */
  on_steam: boolean
  /** Steam で今遊んでいる人数。人数を集めていないゲームは null */
  steam_players: number | null
  platforms: string[]
  genres: string[]
}

export type PlatformUpcoming = {
  id: number
  name: string | null
  image_url: string | null
  release_date: string
  platforms: string[]
  genres: string[]
}

export type PlatformReport = {
  platform: PlatformKey
  top: PlatformGame[]
  upcoming: PlatformUpcoming[]
}

export function usePlatform(key: PlatformKey) {
  return useQuery({
    queryKey: ['platforms', key],
    queryFn: () => apiFetch<PlatformReport>(`/api/platforms?platform=${key}`),
    // データは1日1回しか変わらないので、5分間は取り直さない
    staleTime: 5 * 60 * 1000,
    placeholderData: (previous) => previous,
  })
}

/**
 * 高い順に並んだ点数に順位を付ける。同じ点数は同じ順位にし、次は人数分とばす（97, 97, 96 → 1位, 1位, 3位）
 */
export function tiedRanks(sortedScores: number[]): number[] {
  let rank = 0
  return sortedScores.map((score, i) => {
    // 前と点数が違うときだけ順位を進める（同じ点数なら前と同じ順位のまま）
    if (i === 0 || score !== sortedScores[i - 1]) rank = i + 1
    return rank
  })
}

/**
 * ほかに出ている機種を短く並べる（選んでいる機種は除く）。
 * 例：「PlayStation 5」「Xbox Series S/X」「PC」→「PS5・Xbox・PC」
 */
export function otherPlatforms(platforms: string[], current: string): string {
  const short: Record<string, string> = {
    'Nintendo Switch': 'Switch',
    'PlayStation 5': 'PS5',
    'PlayStation 4': 'PS4',
    'Xbox Series S/X': 'Xbox',
    'Xbox One': 'Xbox',
    PC: 'PC',
  }
  const names = platforms.filter((p) => p !== current).map((p) => short[p])
  return [...new Set(names.filter((n): n is string => n !== undefined && n !== short[current]))].join('・')
}
