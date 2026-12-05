<?php

namespace App\Http\Controllers;

use App\Enums\AuditAction;
use App\Models\Game;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\Dashboard\PlayerStats;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * CSV のダウンロード（ログインした人だけ）。画面と同じ数字を、Excel などで扱える形で渡す。
 * 誰が・いつ・何を持ち出したかを、操作履歴に残す
 */
class ExportController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    /** ランキング：画面と同じ並べ替え・絞り込みで、ページに分けずに全件 */
    public function ranking(Request $request, PlayerStats $stats): StreamedResponse
    {
        $params = RankingController::validated($request);
        $latest = $stats->latestCapturedAt();
        $rows = $latest === null ? collect() : RankingController::query($stats, $latest, $params)->get();
        $genres = $stats->genreNames($rows->pluck('id')->all());

        $lines = $rows->values()->map(fn (object $r, int $i) => [
            $i + 1,
            $r->name,
            implode('・', $genres->get($r->id, [])),
            $r->players,
            PlayerStats::changePct($r->players, $r->players_24h_ago),
            $r->metacritic,
            $r->recommendations,
            $r->is_free ? 0 : $r->price_jpy,
            $r->discount_percent,
            $r->release_date,
            url("/games/{$r->id}"),
        ]);

        $this->record($request->user(), $request->user(), ['kind' => 'ranking', 'rows' => $lines->count(), 'filters' => array_filter($params)]);

        return $this->csv(
            'ranking',
            ['順位', 'ゲーム', 'ジャンル', '今遊んでいる人数', '24時間の増減（%）', '評価（Metacritic）', 'レビュー数', '価格（円）', '割引率（%）', '発売日', '詳細ページ'],
            $lines->all(),
        );
    }

    /** ジャンルごとの数字（ジャンルの比較の表と同じ） */
    public function genres(Request $request, PlayerStats $stats, GenreController $genres): StreamedResponse
    {
        $lines = collect($genres->data($stats)['genres'])->map(fn (array $g) => [
            $g['name'],
            $g['games'],
            $g['total_players'],
            $g['avg_players'],
            $g['change_pct'],
            $g['avg_metacritic'],
            $g['avg_price_jpy'],
            round($g['free_ratio'] * 100, 1),
            $g['upcoming_games'],
        ]);

        $this->record($request->user(), $request->user(), ['kind' => 'genres', 'rows' => $lines->count()]);

        return $this->csv(
            'genres',
            ['ジャンル', '本数', '今遊んでいる人数の合計', '1本あたりの人数', '24時間の増減（%）', '平均の評価（Metacritic）', '平均の価格（円）', '基本無料の割合（%）', '発売予定の本数'],
            $lines->all(),
        );
    }

    /**
     * 1本のゲームの、日ごとの人数（集め始めてからの全期間）。
     * 開いたあとや、複数のゲームを1つにまとめたあとでも何のゲームか分かるよう、ファイル名と各行にゲームの名前を入れる
     */
    public function players(Request $request, Game $game): StreamedResponse
    {
        $lines = DB::table('daily_stats')
            ->where('game_id', $game->id)
            ->orderBy('date')
            ->get(['date', 'peak_players', 'avg_players', 'price_jpy', 'discount_percent'])
            ->map(fn (object $r) => [$game->name, $r->date, $r->peak_players, $r->avg_players, $r->price_jpy, $r->discount_percent]);

        $this->record($request->user(), $game, ['kind' => 'players', 'rows' => $lines->count()]);

        return $this->csv(
            'players_'.self::safeName($game->name),
            ['ゲーム', '日付', 'その日の最大人数', 'その日の平均人数', '価格（円）', '割引率（%）'],
            $lines->all(),
        );
    }

    /** 1本のゲームの、1時間ごとの人数（毎時の記録は90日で消すため、直近90日まで） */
    public function hourlyPlayers(Request $request, Game $game): StreamedResponse
    {
        $lines = DB::table('player_snapshots')
            ->where('game_id', $game->id)
            ->orderBy('captured_at')
            ->get(['captured_at', 'players'])
            ->map(fn (object $r) => [
                $game->name,
                CarbonImmutable::parse($r->captured_at, 'UTC')->timezone('Asia/Tokyo')->format('Y-m-d H:i'),
                $r->players,
            ]);

        $this->record($request->user(), $game, ['kind' => 'players_hourly', 'rows' => $lines->count()]);

        return $this->csv(
            'players_hourly_'.self::safeName($game->name),
            ['ゲーム', '日時（日本時間）', '遊んでいる人数'],
            $lines->all(),
        );
    }

    /** ファイル名に使えない文字（Windows で使えない記号・制御文字）を _ にし、長すぎる名前を切る */
    private static function safeName(string $name): string
    {
        $safe = trim(preg_replace('/[\\\\\/:*?"<>|\x00-\x1F\x7F]+/u', '_', $name) ?? '', ' ._');

        return $safe === '' ? 'game' : mb_substr($safe, 0, 60);
    }

    /**
     * @param  array<string, mixed>  $detail
     */
    private function record(User $user, User|Game $target, array $detail): void
    {
        $this->audit->record($user, AuditAction::DataExported, $target, $detail);
    }

    /**
     * @param  list<string>  $header
     * @param  list<list<mixed>>  $rows
     */
    private function csv(string $name, array $header, array $rows): StreamedResponse
    {
        $filename = $name.'_'.now()->timezone('Asia/Tokyo')->format('Ymd_Hi').'.csv';

        return response()->streamDownload(function () use ($header, $rows) {
            $out = fopen('php://output', 'w');
            // Excel で開いても文字化けしないよう、先頭に BOM を付ける（UTF-8 だと分かるように）
            fwrite($out, "\u{FEFF}");
            fputcsv($out, $header, escape: '');
            foreach ($rows as $row) {
                fputcsv($out, array_map(self::cell(...), $row), escape: '');
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * = + - @ で始まる文字は、Excel が数式として動かしてしまう（CSV インジェクション）。
     * ゲームの名前は外部（Steam・RAWG）から来るため、先頭に ' を付けて文字として扱わせる
     */
    private static function cell(mixed $value): mixed
    {
        if (is_string($value) && $value !== '' && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$value;
        }

        return $value;
    }
}
