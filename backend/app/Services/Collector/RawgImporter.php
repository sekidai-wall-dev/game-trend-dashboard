<?php

namespace App\Services\Collector;

use App\Models\Game;
use App\Models\Genre;
use Illuminate\Support\Facades\DB;

/**
 * RAWG の一覧の1件を、games の行に入れる（発売予定と機種別の高評価で共通）。
 *
 * 名寄せ：Steam でも売るゲームは、RAWG のストア一覧にある Steam の URL から appid を取り出し、
 * Steam の人気上位から入った同じゲームの行にまとめる（名前の一致では判断しない。表記ゆれで誤るため）
 */
class RawgImporter
{
    public function __construct(private RawgClient $rawg) {}

    /**
     * @param  array<string, mixed>  $item  RAWG の /games の results の1件
     * @param  bool  $trackSteam  新しく見つけたゲームが Steam でも売っていたとき、人数を集める対象にするか
     */
    public function import(array $item, string $today, bool $trackSteam): Game
    {
        $game = Game::where('rawg_id', $item['id'])->first();

        if ($game === null) {
            // 初めて見るゲーム。Steam でも売るなら appid を調べて、既存の行を探す（ストア一覧の取得は初回の1回だけ）
            $storeSlugs = array_column(array_column($item['stores'] ?? [], 'store'), 'slug');
            $steamAppid = in_array('steam', $storeSlugs, true) ? $this->rawg->steamAppid((int) $item['id']) : null;
            $game = ($steamAppid !== null ? Game::where('steam_appid', $steamAppid)->first() : null)
                ?? new Game(['steam_appid' => $steamAppid, 'tracked' => $trackSteam && $steamAppid !== null]);
        }

        $released = $item['released'] ?? null;

        DB::transaction(function () use ($game, $item, $released, $today) {
            $game->fill([
                'rawg_id' => $item['id'],
                'rawg_slug' => $item['slug'] ?? null,
                // Steam から取った名前・画像があればそちらを使う（日本語のストアの表記のため）
                'name' => $game->name ?? $item['name'],
                'image_url' => $game->image_url ?? ($item['background_image'] ?? null),
                'release_date' => $released ?? $game->release_date,
                'coming_soon' => $released !== null && $released > $today,
                // 評価の件数が0のときの 0.0 は「評価なし」
                'rawg_rating' => ($item['ratings_count'] ?? 0) > 0 ? $item['rating'] : null,
                'metacritic' => $game->metacritic ?? ($item['metacritic'] ?? null),
                'platforms' => array_values(array_map(fn (array $p) => $p['platform']['name'], $item['platforms'] ?? [])),
            ])->save();

            $keys = collect($item['genres'] ?? [])
                ->map(fn (array $g) => config('genres.rawg')[$g['slug']] ?? null)
                ->filter()->values()->all();
            $game->genres()->syncWithoutDetaching(Genre::idsForKeys($keys));
        });

        return $game;
    }
}
