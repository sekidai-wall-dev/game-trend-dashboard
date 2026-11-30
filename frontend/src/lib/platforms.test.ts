import { describe, expect, it } from 'vitest'
import { isPlatformKey, isReleasePlatformKey, otherPlatforms, tiedRanks } from './platforms'

describe('otherPlatforms', () => {
  it('選んでいる機種を除き、ほかの機種を短い名前で重ならずに並べる', () => {
    expect(otherPlatforms(['Nintendo Switch', 'PlayStation 5', 'PlayStation 4', 'Xbox One', 'Xbox Series S/X', 'PC'], 'Nintendo Switch')).toBe('PS5・PS4・Xbox・PC')
    expect(otherPlatforms(['Xbox Series S/X', 'Xbox One'], 'Xbox Series S/X')).toBe('')
    expect(otherPlatforms(['PlayStation 5', 'iOS'], 'PlayStation 5')).toBe('')
  })
})

describe('機種のキー', () => {
  it('決まった機種だけを受け付ける（URL に変な値が入っても API に送らない）', () => {
    expect(isPlatformKey('switch')).toBe(true)
    expect(isPlatformKey('pc')).toBe(false)
    expect(isReleasePlatformKey('pc')).toBe(true)
    expect(isReleasePlatformKey('wii')).toBe(false)
    expect(isReleasePlatformKey(null)).toBe(false)
  })
})

describe('tiedRanks', () => {
  it('同じ点数は同じ順位にし、次の順位は人数分とばす', () => {
    expect(tiedRanks([97, 97, 96, 93, 93, 93, 92])).toEqual([1, 1, 3, 4, 4, 4, 7])
    expect(tiedRanks([90])).toEqual([1])
    expect(tiedRanks([])).toEqual([])
  })
})
