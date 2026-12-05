import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { ROLE_LABELS, useLogout, useMe } from '../lib/auth'
import { useDocumentTitle } from '../lib/pageTitle'
import { ThemeToggle } from './ThemeToggle'

export function AppLayout() {
  const navigate = useNavigate()
  const { data: user } = useMe()
  const logout = useLogout()
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  // スマホの幅で、メニュー（☰）を開いているか。パソコンの幅ではメニューは常に出ていて、この値は見た目に関係しない
  const [menuOpen, setMenuOpen] = useState(false)
  // 前に表示していたページ。最初の表示ではフォーカスを動かさない（開発時の StrictMode で effect が2回動いても同じ）
  const previousPath = useRef(pathname)
  useDocumentTitle()

  // SPA ではページを移っても、フォーカスは押したリンクに残ったままになる。
  // キーボードや読み上げソフトの利用者が新しいページの先頭から読めるよう、本文にフォーカスを移す。
  // 絞り込み（? 以降）が変わるだけでは移さない（入力中のフォーカスを奪わないため）
  useEffect(() => {
    if (previousPath.current === pathname) {
      return
    }
    previousPath.current = pathname
    setMenuOpen(false)
    mainRef.current?.focus()
  }, [pathname])

  // 開いたメニューは Esc キーで閉じ、フォーカスを ☰ ボタンへ戻す（キーボードで操作する人が迷わないように）
  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    // 同じページのリンクを押してもページは移らず閉じないため、メニューの中のリンクが押されたら閉じる
    // （Enter キーで選んだときもクリックとして届く）
    const menu = menuRef.current
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('a')) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    menu?.addEventListener('click', onClick)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      menu?.removeEventListener('click', onClick)
    }
  }, [menuOpen])

  // 中くらいの幅ではメニューが横にスクロールする1列になるため、表示中のページのメニューを見える位置へ寄せる
  useEffect(() => {
    const center = () => {
      const nav = navRef.current
      const active = nav?.querySelector<HTMLElement>('a.active')
      if (nav && active && nav.scrollWidth > nav.clientWidth) {
        // offsetLeft はヘッダーからの位置なので、メニューの位置を引いてメニューの中での位置にする
        nav.scrollLeft = active.offsetLeft - nav.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2
      }
    }
    center()
    // ドット文字のフォントが後から読み込まれると文字の幅が変わるため、読み込み後にもう一度合わせる
    document.fonts?.ready.then(center)
  }, [pathname])

  const handleLogout = () => {
    logout.mutate(undefined, { onSuccess: () => navigate('/login', { replace: true }) })
  }

  return (
    <>
      {/* キーボードで、毎回ナビゲーションを通らずに本文へ移るためのリンク。フォーカスしたときだけ見える */}
      <a href="#main" className="skip-link">
        本文へ移動
      </a>
      <header className="app-header">
        <Link to="/" className="app-title">ゲーム人気ダッシュボード</Link>
        {/* スマホの幅だけ出すボタン。メニュー・表示の色・ログインを、押したときだけ開く */}
        <button
          type="button"
          className="menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="app-menu"
          ref={menuButtonRef}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> メニュー
        </button>
        {/* パソコンの幅では、この囲みはないものとして中身がヘッダーに並ぶ（display: contents） */}
        <div id="app-menu" className={menuOpen ? 'app-menu open' : 'app-menu'} ref={menuRef}>
          {/* NavLink は表示中のページのリンクに active クラスを付ける */}
          <nav className="app-nav" aria-label="メニュー" ref={navRef}>
            <NavLink to="/" end>
              ホーム
            </NavLink>
            <NavLink to="/ranking">ランキング</NavLink>
            <NavLink to="/genres">ジャンル</NavLink>
            <NavLink to="/ratings">評価と人気</NavLink>
            <NavLink to="/platforms">機種別</NavLink>
            <NavLink to="/releases">発売カレンダー</NavLink>
            {user && <NavLink to="/watchlist">ウォッチリスト</NavLink>}
            {user?.can.manage_games && <NavLink to="/admin/collection">取得の状況</NavLink>}
            {user?.can.manage_games && <NavLink to="/admin/games">ゲームの管理</NavLink>}
            {user?.can.view_audit_logs && <NavLink to="/audit-logs">操作履歴</NavLink>}
            {user?.can.manage_users && <NavLink to="/admin/users">ユーザー管理</NavLink>}
          </nav>
          <ThemeToggle />
          {user === null && (
            <div className="app-user">
              <Link to="/login">ログイン</Link>
            </div>
          )}
          {user && (
            <div className="app-user">
              {/* 名前から、自分のパスワードの変更へ */}
              <Link to="/account/password" title="パスワードの変更">
                {user.name}（{ROLE_LABELS[user.role]}）
              </Link>
              <button type="button" onClick={handleLogout} disabled={logout.isPending}>
                ログアウト
              </button>
            </div>
          )}
        </div>
      </header>
      {/* tabIndex={-1}：Tab キーでは止まらないが、プログラムからはフォーカスできる */}
      <main id="main" className="app-main" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="app-footer">
        データ提供：<a href="https://store.steampowered.com/">Steam</a>、<a href="https://rawg.io/">RAWG</a>。ゲームの名称・画像の権利は各権利者に帰属します。
      </footer>
    </>
  )
}
