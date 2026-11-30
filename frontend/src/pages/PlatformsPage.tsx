import { Link, useSearchParams } from 'react-router'
import { GameThumb, GenreChips } from '../components/GameParts'
import { formatCompact, formatReleaseDate } from '../lib/dashboard'
import { isPlatformKey, otherPlatforms, PLATFORMS, tiedRanks, usePlatform } from '../lib/platforms'

/**
 * 機種別の高評価ゲーム：Switch・PS5・Xbox Series X|S。選んでいる機種は URL に入れる（そのまま共有できるように）。
 * これらの機種は遊んでいる人数を公開していないため、評価（Metacritic）の順に並べる
 */
export function PlatformsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const param = searchParams.get('platform')
  const key = isPlatformKey(param) ? param : PLATFORMS[0].key
  const platform = PLATFORMS.find((p) => p.key === key) ?? PLATFORMS[0]
  const { data, isPending, isError } = usePlatform(key)
  const ranks = tiedRanks(data?.top.map((g) => g.metacritic) ?? [])

  return (
    <>
      <h1>機種別の高評価ゲーム</h1>
      <p className="lead">
        Switch・PS5・Xbox Series X|S のゲームを、評価（Metacritic）の高い順に並べています。これらの機種は遊んでいる人数を公開していないため、人数ではなく評価で比べます。
      </p>
      <p className="sub">
        ※ Nintendo Switch 2 は、データの取得元（RAWG）にまだ機種として登録されていないため、対象外です。登録されしだい加えます。
      </p>
      <div className="segmented platform-switch" role="group" aria-label="機種">
        {PLATFORMS.map((p) => (
          <button key={p.key} type="button" aria-pressed={p.key === key} onClick={() => setSearchParams({ platform: p.key })}>
            {p.label}
          </button>
        ))}
      </div>

      {isPending && <p className="status">読み込み中…</p>}
      {isError && <p role="alert">機種別のデータを取得できませんでした。</p>}
      {data && (
        <>
          <section className="panel" aria-labelledby="top-title">
            <h2 id="top-title">{platform.label} の評価ランキング</h2>
            <p className="sub">
              {platform.label} の発売より後に出たゲームの上位{data.top.length}本。点数は Metacritic（100点満点）。Steam でも売っているゲームは、参考に Steam で今遊んでいる人数を出します
            </p>
            {data.top.length === 0 ? (
              <p className="sub">まだデータがありません。1日1回の取得が終わると表示されます。</p>
            ) : (
              <ol className="ranking">
                {data.top.map((game, i) => {
                  const others = otherPlatforms(game.platforms, platform.rawgName)
                  const rank = ranks[i]
                  return (
                    <li key={game.id} className="ranking-row platform-row">
                      <span className={`rank rank-${rank}`}>{rank}位</span>
                      <GameThumb src={game.image_url} name={game.name} />
                      <span className="ranking-name">
                        <Link to={`/games/${game.id}`}>{game.name ?? '（名前を取得中）'}</Link>
                        <GenreChips genres={game.genres} />
                        <span className="sub">
                          {game.release_date && `${game.release_date.slice(0, 4)}年`}
                          {others && `　ほかの機種：${others}`}
                        </span>
                      </span>
                      <span className="score" title="Metacritic（100点満点）">
                        <strong>{game.metacritic}</strong>点
                      </span>
                      <span className="steam-players">
                        {game.steam_players !== null ? (
                          <>
                            Steam
                            <br />
                            {formatCompact(game.steam_players)}人
                          </>
                        ) : (
                          <span className="sub">{game.on_steam ? 'Steam あり' : 'Steam なし'}</span>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>

          <section className="panel" aria-labelledby="platform-upcoming-title">
            <div className="panel-head">
              <h2 id="platform-upcoming-title">{platform.label} の発売予定</h2>
              <Link to={`/releases?platform=${key}`}>発売カレンダーで見る →</Link>
            </div>
            <p className="sub">1年先までに発売されるゲーム（RAWG に登録のあるもの）</p>
            {data.upcoming.length === 0 ? (
              <p className="sub">発売予定のゲームは、まだ見つかっていません。</p>
            ) : (
              <ul className="upcoming-list">
                {data.upcoming.map((game) => (
                  <li key={game.id}>
                    <GameThumb src={game.image_url} name={game.name} />
                    <span className="upcoming-text">
                      <span className="release-date">
                        {game.release_date.slice(0, 4)}年{formatReleaseDate(game.release_date)}
                      </span>
                      <Link to={`/games/${game.id}`}>{game.name}</Link>
                      <span className="sub">{game.platforms.join('・')}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  )
}
