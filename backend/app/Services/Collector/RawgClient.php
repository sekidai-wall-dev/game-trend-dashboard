<?php

namespace App\Services\Collector;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * RAWG（ゲームデータベース）の API を呼ぶ。キーは .env の RAWG_API_KEY
 */
class RawgClient
{
    /**
     * 期間内に発売されるゲーム（注目度の高い順）。1ページ40件
     *
     * @return array{results: list<array<string, mixed>>, has_next: bool}
     *
     * @throws RequestException
     */
    public function releasesBetween(string $from, string $to, int $page, ?int $platformId = null): array
    {
        $query = ['dates' => "{$from},{$to}", 'ordering' => '-added', 'page_size' => 40, 'page' => $page];
        if ($platformId !== null) {
            $query['platforms'] = $platformId;
        }
        $body = $this->request()->get('/games', $query)->throw()->json();

        return ['results' => $body['results'] ?? [], 'has_next' => ! empty($body['next'])];
    }

    /**
     * 機種ごとの、評価（Metacritic）の高い順。期間内に発売されたゲームで、評価のあるものだけ
     *
     * @return list<array<string, mixed>>
     *
     * @throws RequestException
     */
    public function topRated(int $platformId, string $from, string $to, int $count): array
    {
        return $this->request()
            ->get('/games', [
                'platforms' => $platformId,
                'dates' => "{$from},{$to}",
                'metacritic' => '1,100',
                'ordering' => '-metacritic',
                'page_size' => $count,
            ])
            ->throw()
            ->json('results', []);
    }

    /**
     * ゲームの Steam の appid。ストアの一覧から Steam のストア URL を探す。Steam で売っていなければ null
     *
     * @throws RequestException
     */
    public function steamAppid(int $rawgId): ?int
    {
        $stores = $this->request()->get("/games/{$rawgId}/stores")->throw()->json('results', []);
        foreach ($stores as $store) {
            if (preg_match('#store\.steampowered\.com/app/(\d+)#', (string) ($store['url'] ?? ''), $m)) {
                return (int) $m[1];
            }
        }

        return null;
    }

    private function request(): PendingRequest
    {
        $key = config('services.rawg.key');
        if (empty($key)) {
            throw new RuntimeException('RAWG_API_KEY が設定されていません。');
        }

        return Http::baseUrl(config('services.rawg.base_url'))
            ->timeout(config('collector.http_timeout'))
            ->retry(2, 1000)
            ->withQueryParameters(['key' => $key]);
    }
}
