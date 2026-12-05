import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useMe } from '../lib/auth'
import { fileName, saveFile } from '../lib/download'

type Status = { kind: 'idle' } | { kind: 'loading' } | { kind: 'login' } | { kind: 'error'; message: string }

/**
 * CSV のダウンロードボタン。ボタンはログインしていなくても出し、押したときにログインを案内する
 * （ログインしないと、この機能があること自体が見えなくなるため）。
 * ダウンロードはサーバー側でもログインを確かめ、誰が持ち出したかを操作履歴に残す
 */
export function CsvDownload({ path, label = 'CSV でダウンロード' }: { path: string; label?: string }) {
  const { data: user } = useMe()
  const location = useLocation()
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  const download = async () => {
    if (!user) {
      setStatus({ kind: 'login' })
      return
    }
    setStatus({ kind: 'loading' })
    try {
      const res = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'text/csv' } })
      if (res.status === 401) {
        setStatus({ kind: 'login' })
        return
      }
      if (!res.ok) {
        setStatus({
          kind: 'error',
          message: res.status === 429 ? '続けてダウンロードできる回数を超えました。1分ほど待ってから、もう一度お試しください。' : 'ダウンロードできませんでした。',
        })
        return
      }
      saveFile(await res.blob(), fileName(res.headers.get('Content-Disposition')))
      setStatus({ kind: 'idle' })
    } catch {
      setStatus({ kind: 'error', message: 'ダウンロードできませんでした。' })
    }
  }

  return (
    <div className="csv-download">
      <button type="button" className="secondary" onClick={download} disabled={status.kind === 'loading'}>
        <span aria-hidden="true">⇩ </span>
        {status.kind === 'loading' ? '用意しています…' : label}
      </button>
      {/* 押した結果は、読み上げソフトにも伝える */}
      <p className="sub csv-message" role="status">
        {status.kind === 'login' && (
          <>
            ダウンロードには
            <Link to="/login" state={{ from: location.pathname + location.search }}>
              ログイン
            </Link>
            が必要です（デモ用のアカウントで試せます）。
          </>
        )}
        {status.kind === 'error' && status.message}
      </p>
    </div>
  )
}
