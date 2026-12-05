/**
 * サーバーが付けたファイル名（Content-Disposition）。なければ決まった名前にする。
 * 日本語のゲーム名は filename*（UTF-8）に入り、filename には英数字に置き換えた名前が入るため、filename* を優先する
 */
export function fileName(disposition: string | null): string {
  const encoded = disposition?.match(/filename\*=UTF-8''([^;]+)/i)
  if (encoded) return decodeURIComponent(encoded[1].trim())
  const plain = disposition?.match(/filename="?([^";]+)"?/i)
  return plain ? plain[1] : 'download.csv'
}

/** 受け取ったデータを、ファイルとして保存させる */
export function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
