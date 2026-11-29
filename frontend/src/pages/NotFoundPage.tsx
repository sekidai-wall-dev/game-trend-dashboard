import { Link, useRouteError } from 'react-router'

/** 存在しない URL を開いたとき */
export function NotFoundPage() {
  return (
    <section className="panel not-found">
      <h1>ページが見つかりません</h1>
      <p>URL が間違っているか、ページが移動した可能性があります。</p>
      <p>
        <Link to="/">ホームへ戻る</Link>
      </p>
    </section>
  )
}

/**
 * 画面の表示中に思わぬエラーが起きたとき（ライブラリの英語のエラー画面の代わり）。
 * ヘッダーの外で表示されることもあるため、ページだけで完結させる
 */
export function RouteErrorPage() {
  const error = useRouteError()
  // 開発中に原因を追えるよう、ブラウザのコンソールには残す
  console.error(error)
  return (
    <main className="app-main">
      <section className="panel not-found" role="alert">
        <h1>表示中に問題が起きました</h1>
        <p>時間をおいて、ページを開き直してください。</p>
        <p>
          <a href="/">ホームへ戻る</a>
        </p>
      </section>
    </main>
  )
}
