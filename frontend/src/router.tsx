import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { RequireAuth } from './components/RequireAuth'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage, RouteErrorPage } from './pages/NotFoundPage'

/**
 * ページを、開いたときに初めて読み込む（ページごとに別のファイルに分ける）。
 * グラフのライブラリ（Recharts）が大きいため、最初に開かれるホームと、ログイン・見つからないページだけは
 * 最初のファイルに入れ、ほかのページは使うときに読む
 */
function lazyPage<M>(load: () => Promise<M>, pick: (module: M) => ComponentType) {
  return async () => ({ Component: pick(await load()) })
}

// handle.title：ブラウザのタブに出すページ名（lib/pageTitle.ts）
export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage />, handle: { title: 'ログイン' } },
  {
    element: <AppLayout />,
    // 表示中のエラーは、ライブラリの英語の画面ではなく日本語の案内を出す
    errorElement: <RouteErrorPage />,
    // 最初に開いたページのファイルを読み込んでいるあいだ
    hydrateFallbackElement: <p className="status">読み込み中…</p>,
    children: [
      // ダッシュボードはログインなしで見られる（URL を開いた人がすぐ中身を見られるように）
      { index: true, element: <HomePage />, handle: { title: 'ホーム' } },
      { path: 'ranking', lazy: lazyPage(() => import('./pages/RankingPage'), (m) => m.RankingPage), handle: { title: 'ランキング' } },
      { path: 'genres', lazy: lazyPage(() => import('./pages/GenresPage'), (m) => m.GenresPage), handle: { title: 'ジャンルの比較' } },
      { path: 'ratings', lazy: lazyPage(() => import('./pages/RatingsPage'), (m) => m.RatingsPage), handle: { title: '評価と人気' } },
      {
        path: 'platforms',
        lazy: lazyPage(() => import('./pages/PlatformsPage'), (m) => m.PlatformsPage),
        handle: { title: '機種別の高評価ゲーム' },
      },
      { path: 'releases', lazy: lazyPage(() => import('./pages/ReleasesPage'), (m) => m.ReleasesPage), handle: { title: '発売カレンダー' } },
      { path: 'games/:id', lazy: lazyPage(() => import('./pages/GamePage'), (m) => m.GamePage), handle: { title: 'ゲームの詳細' } },
      {
        // ここから下のページはログインが必要
        element: <RequireAuth />,
        children: [
          { path: 'watchlist', lazy: lazyPage(() => import('./pages/WatchlistPage'), (m) => m.WatchlistPage), handle: { title: 'ウォッチリスト' } },
          {
            path: 'admin/collection',
            lazy: lazyPage(() => import('./pages/AdminCollectionPage'), (m) => m.AdminCollectionPage),
            handle: { title: '取得の状況' },
          },
          { path: 'admin/games', lazy: lazyPage(() => import('./pages/AdminGamesPage'), (m) => m.AdminGamesPage), handle: { title: 'ゲームの管理' } },
          { path: 'audit-logs', lazy: lazyPage(() => import('./pages/AuditLogsPage'), (m) => m.AuditLogsPage), handle: { title: '操作履歴' } },
          { path: 'admin/users', lazy: lazyPage(() => import('./pages/AdminUsersPage'), (m) => m.AdminUsersPage), handle: { title: 'ユーザー管理' } },
          {
            path: 'account/password',
            lazy: lazyPage(() => import('./pages/PasswordPage'), (m) => m.PasswordPage),
            handle: { title: 'パスワードの変更' },
          },
        ],
      },
      // どのページにも当てはまらない URL
      { path: '*', element: <NotFoundPage />, handle: { title: 'ページが見つかりません' } },
    ],
  },
])
