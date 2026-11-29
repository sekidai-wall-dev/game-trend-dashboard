<?php

namespace App\Http\Controllers;

use App\Models\Game;
use App\Services\Dashboard\PlayerStats;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * 機種別：Switch・PS5・Xbox Series X|S の、評価の高いゲームと発売予定。ログインなしで見られる。
 * これらの機種は遊んでいる人数を公開していないため、評価（Metacritic）の順に並べる。
 * Steam でも売っていて人数を集めているゲームだけ、参考に Steam の人数を付ける
 */
class PlatformController extends Controller
{
    private const TOP_LIMIT = 30;

    private const UPCOMING_LIMIT = 24;

    public function __invoke(Request $request, PlayerStats $stats): JsonResponse
    {
        $key = $request->validate(['platform' => ['nullable', Rule::in(array_keys(config('platforms')))]])['platform']
            ?? array_key_first(config('platforms'));
        $platform = config("platforms.{$key}");

        $data = $stats->remember("platforms:{$key}", function (?CarbonImmutable $latest) use ($key, $platform, $stats) {
            $today = now()->timezone('Asia/Tokyo')->toDateString();
            $base = fn () => Game::onPlatform($key)->whereNull('excluded_at');

            $top = $base()
                ->whereNotNull('metacritic')
                // その機種の発売日より前に出たゲーム（昔のゲームの再配信など）は除く
                ->whereBetween('release_date', [$platform['since'], $today])
                ->orderByDesc('metacritic')
                ->orderBy('name')
                ->limit(self::TOP_LIMIT)
                ->get(['id', 'name', 'image_url', 'release_date', 'metacritic', 'rawg_rating', 'steam_appid', 'platforms']);

            $upcoming = $base()
                ->where('release_date', '>', $today)
                ->orderBy('release_date')
                ->orderBy('name')
                ->limit(self::UPCOMING_LIMIT)
                ->get(['id', 'name', 'image_url', 'release_date', 'platforms']);

            $ids = [...$top->pluck('id'), ...$upcoming->pluck('id')];
            $genres = $stats->genreNames($ids);
            // Steam で人数を集めているゲームの、最新の人数（1回の SQL）
            $players = $latest === null ? collect() : DB::table('player_snapshots')
                ->where('captured_at', $latest)
                ->whereIn('game_id', $top->pluck('id'))
                ->pluck('players', 'game_id');

            return [
                'platforms' => collect(config('platforms'))->map(fn (array $p, string $k) => ['key' => $k, 'label' => $p['label']])->values()->all(),
                'platform' => $key,
                'top' => $top->map(fn (Game $g) => [
                    'id' => $g->id,
                    'name' => $g->name,
                    'image_url' => $g->image_url,
                    'release_date' => $g->release_date?->toDateString(),
                    'metacritic' => $g->metacritic,
                    'rawg_rating' => $g->rawg_rating,
                    'on_steam' => $g->steam_appid !== null,
                    'steam_players' => $players[$g->id] ?? null,
                    'platforms' => $g->platforms ?? [],
                    'genres' => $genres->get($g->id, []),
                ])->all(),
                'upcoming' => $upcoming->map(fn (Game $g) => [
                    'id' => $g->id,
                    'name' => $g->name,
                    'image_url' => $g->image_url,
                    'release_date' => $g->release_date?->toDateString(),
                    'platforms' => $g->platforms ?? [],
                    'genres' => $genres->get($g->id, []),
                ])->all(),
            ];
        });

        return response()->json($data);
    }
}
