import { Link, useSearchParams } from 'react-router'
import { CsvDownload } from '../components/CsvDownload'
import { ChangeBadge, GameThumb, GenreChips } from '../components/GameParts'
import { formatCompact, formatNumber, formatPrice } from '../lib/dashboard'
import { SORT_KEYS, useGenres, useRanking, type RankingQuery, type SortKey } from '../lib/insights'

const COLUMNS: { key: SortKey; label: string; firstOrder: 'asc' | 'desc' }[] = [
  { key: 'players', label: '今の人数', firstOrder: 'desc' },
  { key: 'change', label: '24時間の増減', firstOrder: 'desc' },
  { key: 'metacritic', label: '評価', firstOrder: 'desc' },
  { key: 'recommendations', label: 'レビュー数', firstOrder: 'desc' },
  { key: 'price', label: '価格', firstOrder: 'asc' },
  { key: 'release', label: '発売日', firstOrder: 'desc' },
]

/** スマホのカード表示には列の見出しがないため、並べ替えは選択肢で選ぶ。向きごとの呼び方 [降順, 昇順] */
const ORDER_LABELS: Record<SortKey, [string, string]> = {
  players: ['多い順', '少ない順'],
  change: ['増えた順', '減った順'],
  metacritic: ['高い順', '低い順'],
  recommendations: ['多い順', '少ない順'],
  price: ['高い順', '安い順'],
  release: ['新しい順', '古い順'],
}

const PRICES = [
  { key: 'free', label: '基本無料' },
  { key: 'paid', label: '有料' },
  { key: 'sale', label: 'セール中' },
] as const

/** CSV のダウンロードに渡す条件（ページ番号は渡さず、全件を出す） */
function exportParams(query: RankingQuery): string {
  const params = new URLSearchParams({ sort: query.sort, order: query.order })
  if (query.genre) params.set('genre', query.genre)
  if (query.price) params.set('price', query.price)
  return params.toString()
}

/** ランキング表：並べ替えと絞り込み。条件は URL に入れる（共有・戻る操作で同じ表が出るように） */
export function RankingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const sortParam = searchParams.get('sort') as SortKey | null
  const query: RankingQuery = {
    sort: sortParam && SORT_KEYS.includes(sortParam) ? sortParam : 'players',
    order: searchParams.get('order') === 'asc' ? 'asc' : 'desc',
    genre: searchParams.get('genre'),
    price: (PRICES.find((p) => p.key === searchParams.get('price'))?.key ?? null),
    page: Math.max(1, Number(searchParams.get('page')) || 1),
  }
  const ranking = useRanking(query)
  const genres = useGenres()
  const meta = ranking.data?.meta

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    // 条件を変えたら1ページ目へ戻す
    if (!('page' in changes)) next.delete('page')
    setSearchParams(next)
  }

  const sortBy = (col: (typeof COLUMNS)[number]) => {
    // 同じ列をもう一度押すと、昇順と降順が入れ替わる
    const order = query.sort === col.key ? (query.order === 'desc' ? 'asc' : 'desc') : col.firstOrder
    update({ sort: col.key, order })
  }

  const offset = (query.page - 1) * 50

  return (
    <>
      <h1>ランキング</h1>
      <p className="lead">
        今遊ばれているゲームを、人数・増減・評価・価格などで並べ替えられます。表の列の名前を押すと（スマホでは「並べ替え」から選ぶと）並べ替わります。
      </p>

      <div className="filters">
        <label className="filter-select">
          ジャンル
          <select value={query.genre ?? ''} onChange={(e) => update({ genre: e.target.value })}>
            <option value="">すべて</option>
            {genres.data?.genres.map((g) => (
              <option key={g.key} value={g.key}>
                {g.name}（{g.games}本）
              </option>
            ))}
          </select>
        </label>
        <label className="filter-select">
          価格
          <select value={query.price ?? ''} onChange={(e) => update({ price: e.target.value })}>
            <option value="">すべて</option>
            {PRICES.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        {/* スマホの幅だけ出す（パソコンでは表の列の名前を押して並べ替える） */}
        <label className="filter-select sort-select">
          並べ替え
          <select
            value={`${query.sort}:${query.order}`}
            onChange={(e) => {
              const [sort, order] = e.target.value.split(':')
              update({ sort, order })
            }}
          >
            {COLUMNS.flatMap((col) =>
              (['desc', 'asc'] as const).map((order) => (
                <option key={`${col.key}:${order}`} value={`${col.key}:${order}`}>
                  {col.label}（{ORDER_LABELS[col.key][order === 'desc' ? 0 : 1]}）
                </option>
              )),
            )}
          </select>
        </label>
        {meta && (
          <span className="sub" role="status">
            {meta.total} 本
          </span>
        )}
        {/* 今の並べ替え・絞り込みのまま、ページに分けずに全件を出す */}
        <CsvDownload path={`/api/export/ranking?${exportParams(query)}`} label="CSV でダウンロード（全件）" />
      </div>

      {ranking.isPending && <p className="status">読み込み中…</p>}
      {ranking.isError && <p role="alert">ランキングを取得できませんでした。</p>}
      {ranking.data && (
        <>
          <div className="table-scroll ranking-page-table">
            <table className="data-table ranking-table">
              <thead>
                <tr>
                  <th className="num">順位</th>
                  <th>ゲーム</th>
                  {COLUMNS.map((col) => (
                    <th
                      key={col.key}
                      className="num"
                      aria-sort={query.sort === col.key ? (query.order === 'asc' ? 'ascending' : 'descending') : undefined}
                    >
                      <button type="button" className="sort-button" onClick={() => sortBy(col)}>
                        {col.label}
                        <span aria-hidden="true">{query.sort === col.key ? (query.order === 'asc' ? ' ▲' : ' ▼') : ' ⇅'}</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ranking.data.data.map((g, i) => (
                  <tr key={g.id}>
                    <td className="num">{offset + i + 1}</td>
                    <td>
                      <span className="table-game">
                        <GameThumb src={g.image_url} name={g.name} />
                        <span>
                          <Link to={`/games/${g.id}`}>{g.name ?? '（名前を取得中）'}</Link>
                          <GenreChips genres={g.genres} />
                        </span>
                      </span>
                    </td>
                    <td className="num">{formatNumber(g.players)}</td>
                    <td className="num">
                      <ChangeBadge pct={g.change_pct} />
                    </td>
                    <td className="num">{g.metacritic ?? '—'}</td>
                    <td className="num">{g.recommendations === null ? '—' : formatCompact(g.recommendations)}</td>
                    <td className="num nowrap">
                      {formatPrice(g)}
                      {g.discount_percent > 0 && <span className="sale-badge">{g.discount_percent}%OFF</span>}
                    </td>
                    <td className="num nowrap">{g.release_date?.replaceAll('-', '/') ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* スマホの幅では、横に長い表の代わりに1本ずつのカードで見せる（どちらを出すかは CSS で切り替える） */}
          <ol className="ranking ranking-cards" start={offset + 1}>
            {ranking.data.data.map((g, i) => {
              const rank = offset + i + 1
              return (
                <li key={g.id} className="ranking-card">
                  <div className="ranking-row">
                    <span className={`rank rank-${rank}`}>{rank}位</span>
                    <GameThumb src={g.image_url} name={g.name} />
                    <span className="ranking-name">
                      <Link to={`/games/${g.id}`}>{g.name ?? '（名前を取得中）'}</Link>
                      <GenreChips genres={g.genres} />
                    </span>
                  </div>
                  <dl className="card-facts">
                    <div className="card-players">
                      <dt>今の人数</dt>
                      <dd>
                        <strong>{formatNumber(g.players)}</strong>人
                        <ChangeBadge pct={g.change_pct} />
                      </dd>
                    </div>
                    <div>
                      <dt>評価</dt>
                      <dd>{g.metacritic ?? '—'}</dd>
                    </div>
                    <div>
                      <dt>レビュー数</dt>
                      <dd>{g.recommendations === null ? '—' : formatCompact(g.recommendations)}</dd>
                    </div>
                    <div>
                      <dt>価格</dt>
                      <dd>
                        {formatPrice(g)}
                        {g.discount_percent > 0 && <span className="sale-badge">{g.discount_percent}%OFF</span>}
                      </dd>
                    </div>
                    <div>
                      <dt>発売日</dt>
                      <dd>{g.release_date?.replaceAll('-', '/') ?? '—'}</dd>
                    </div>
                  </dl>
                </li>
              )
            })}
          </ol>
          {ranking.data.data.length === 0 && <p className="sub">条件に合うゲームはありません。</p>}
          <p className="sub">評価は Metacritic（100点満点）。値のないゲームは、並べ替えると最後に並びます。</p>
          {meta && meta.last_page > 1 && (
            <nav className="pagination" aria-label="ページ送り">
              <button type="button" className="secondary" disabled={query.page <= 1} onClick={() => update({ page: String(query.page - 1) })}>
                前へ
              </button>
              <span>
                {meta.current_page} / {meta.last_page} ページ
              </span>
              <button
                type="button"
                className="secondary"
                disabled={query.page >= meta.last_page}
                onClick={() => update({ page: String(query.page + 1) })}
              >
                次へ
              </button>
            </nav>
          )}
        </>
      )}
    </>
  )
}
