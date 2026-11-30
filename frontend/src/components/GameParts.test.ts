import { describe, expect, it } from 'vitest'
import { sparklinePoints } from './GameParts'

describe('sparklinePoints', () => {
  it('横は 0〜100 に等間隔、縦は最小を下・最大を上にする', () => {
    expect(sparklinePoints([10, 20, 30])).toBe('0,30 50,16 100,2')
  })

  it('値のない日はとばして前後をつなぐ', () => {
    expect(sparklinePoints([10, null, 30])).toBe('0,30 100,2')
  })

  it('値がすべて同じなら真ん中に横線。値が2つ未満なら描かない', () => {
    expect(sparklinePoints([5, 5])).toBe('0,16 100,16')
    expect(sparklinePoints([null, 5, null])).toBeNull()
  })
})
