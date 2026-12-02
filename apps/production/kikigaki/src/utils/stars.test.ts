import { describe, expect, it } from 'vitest'
import { carryStars, collectStars, similarity, starSignature, stripStars } from './stars'

const base = () => ({
  decisions: [
    { content: '価格を据え置く', note: '' },
    { content: '新店舗は来年', note: '', starred: true },
  ],
  topics: [{ content: '阪中さんの提案', note: '仕入れ先を変える案', starred: true }],
  taskCandidates: [
    { assignee: '田中さん', task: '見積もりを出す', due: '', dueDate: '2026-12-05', starred: true },
    { assignee: '', task: '会場を押さえる', due: '', dueDate: '' },
  ],
})

describe('collectStars', () => {
  it('★の付いた項目だけを、決まったこと→やること→話し合ったことの順で返す', () => {
    const list = collectStars(base())
    expect(list.map((s) => `${s.section}:${s.index}`)).toEqual(['decisions:1', 'taskCandidates:0', 'topics:0'])
    expect(list[1]).toMatchObject({ text: '見積もりを出す', assignee: '田中さん', dueDate: '2026-12-05' })
  })

  it('署名で★の付き方の違いが分かる', () => {
    const m = base()
    const before = starSignature(m)
    m.taskCandidates[1]!.starred = true as any
    expect(starSignature(m)).not.toBe(before)
  })
})

describe('stripStars', () => {
  it('★を全部外し、元は変えない', () => {
    const m = base()
    const s = stripStars(m)
    expect(collectStars(s)).toEqual([])
    expect('starred' in s.topics[0]!).toBe(false)
    expect(collectStars(m)).toHaveLength(3)
  })
})

describe('similarity', () => {
  it('同じなら1、まったく違えば0', () => {
    expect(similarity('見積もり', '見積もり')).toBe(1)
    expect(similarity('見積もり', '会場予約')).toBe(0)
  })
})

describe('carryStars', () => {
  it('名前を直しただけの項目には★が付き直る', () => {
    const after = stripStars(base())
    after.topics[0]!.content = '坂中さんの提案'
    const { minutes, lost } = carryStars(base(), after)
    expect(lost).toBe(0)
    expect(collectStars(minutes).map((s) => `${s.section}:${s.index}`)).toEqual(['decisions:1', 'taskCandidates:0', 'topics:0'])
  })

  it('並びが変わっても、似た項目のほうに付く', () => {
    const after = stripStars(base())
    after.taskCandidates.reverse()
    const { minutes } = carryStars(base(), after)
    expect(minutes.taskCandidates[1]!.starred).toBe(true)
    expect(minutes.taskCandidates[0]!.starred).toBeUndefined()
  })

  it('消えた項目の★は外れ、その数を返す', () => {
    const after = stripStars(base())
    after.decisions = [{ content: '価格を据え置く', note: '' }]
    const { minutes, lost } = carryStars(base(), after)
    expect(lost).toBe(1)
    expect(minutes.decisions[0]!.starred).toBeUndefined()
  })

  it('AIが勝手に付けた★は残さない', () => {
    const after = stripStars(base())
    ;(after.decisions[0] as any).starred = true
    const { minutes } = carryStars(stripStars(base()), after)
    expect(collectStars(minutes)).toEqual([])
  })
})
