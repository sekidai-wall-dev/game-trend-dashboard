<?php

namespace Tests\Feature;

use App\Enums\AuditAction;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Game;
use App\Models\Genre;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * CSV のダウンロード（ログインした人だけ。操作履歴に残す）
 */
class ExportTest extends TestCase
{
    use RefreshDatabase;

    private const LATEST = '2026-11-24 08:00:00';

    private User $member;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-11-24 08:30:00');
        $this->seed();
        $this->member = User::where('role', UserRole::Member)->firstOrFail();
    }

    /**
     * @param  list<string>  $genres
     */
    private function game(string $name, int $players, ?int $players24hAgo = null, array $attributes = [], array $genres = []): Game
    {
        $game = Game::create(['steam_appid' => random_int(1, 9_999_999), 'name' => $name, ...$attributes]);
        DB::table('player_snapshots')->insert(['game_id' => $game->id, 'captured_at' => self::LATEST, 'players' => $players]);
        if ($players24hAgo !== null) {
            DB::table('player_snapshots')->insert(['game_id' => $game->id, 'captured_at' => '2026-11-23 08:00:00', 'players' => $players24hAgo]);
        }
        $game->genres()->attach(Genre::idsForKeys($genres));

        return $game;
    }

    /**
     * @return list<list<string>>
     */
    private function rows(string $csv): array
    {
        // Excel で文字化けしないよう、先頭に BOM が付いている
        $this->assertStringStartsWith("\u{FEFF}", $csv);
        $lines = preg_split('/\r?\n/', trim(substr($csv, 3)));

        return array_map(fn (string $line) => str_getcsv($line, escape: ''), $lines);
    }

    public function test_ログインしていないとダウンロードできない(): void
    {
        $game = $this->game('A', 100);

        $this->getJson('/api/export/ranking')->assertUnauthorized();
        $this->getJson('/api/export/genres')->assertUnauthorized();
        $this->getJson("/api/export/games/{$game->id}/players")->assertUnauthorized();
        $this->assertSame(0, AuditLog::where('action', AuditAction::DataExported)->count());
    }

    public function test_ランキングは画面と同じ条件で、ページに分けずに全件を出し、操作履歴に残す(): void
    {
        $this->game('セール中のRPG', 2000, 1000, ['price_jpy' => 1000, 'discount_percent' => 50, 'metacritic' => 80], ['rpg', 'action']);
        $this->game('人気のRPG', 9000, null, ['is_free' => true], ['rpg']);
        $this->game('アクション', 5000, null, [], ['action']);

        $response = $this->actingAs($this->member)->get('/api/export/ranking?genre=rpg&sort=players&order=desc')->assertOk();
        $this->assertStringStartsWith('text/csv', $response->headers->get('Content-Type'));
        $this->assertMatchesRegularExpression('/attachment; filename=ranking_20261124_1730\.csv/', $response->headers->get('Content-Disposition'));

        $rows = $this->rows($response->streamedContent());
        $this->assertSame(['順位', 'ゲーム', 'ジャンル', '今遊んでいる人数'], array_slice($rows[0], 0, 4));
        $this->assertCount(3, $rows);
        $this->assertSame(['1', '人気のRPG', 'RPG', '9000'], array_slice($rows[1], 0, 4));
        $this->assertSame(['2', 'セール中のRPG', 'RPG・アクション', '2000', '100', '80'], array_slice($rows[2], 0, 6));

        $log = AuditLog::where('action', AuditAction::DataExported)->sole();
        $this->assertSame($this->member->id, $log->user_id);
        $this->assertSame(['kind' => 'ranking', 'rows' => 2, 'filters' => ['genre' => 'rpg', 'order' => 'desc', 'sort' => 'players']], $log->detail);
    }

    public function test_表計算ソフトで数式として動く名前は、文字として出す(): void
    {
        $this->game('=HYPERLINK("http://example.com")', 100);

        $rows = $this->rows($this->actingAs($this->member)->get('/api/export/ranking')->streamedContent());
        $this->assertSame('\'=HYPERLINK("http://example.com")', $rows[1][1]);
    }

    public function test_ジャンルごとの数字と、ゲームの日ごとの人数を出す(): void
    {
        $game = $this->game('A', 3000, 2000, ['metacritic' => 90], ['rpg']);
        DB::table('daily_stats')->insert([
            ['game_id' => $game->id, 'date' => '2026-11-22', 'peak_players' => 900, 'avg_players' => 700, 'price_jpy' => 2000, 'discount_percent' => 0],
            ['game_id' => $game->id, 'date' => '2026-11-23', 'peak_players' => 1200, 'avg_players' => 800, 'price_jpy' => 1000, 'discount_percent' => 50],
        ]);

        $genres = $this->rows($this->actingAs($this->member)->get('/api/export/genres')->assertOk()->streamedContent());
        $this->assertSame(['RPG', '1', '3000', '3000', '50'], array_slice($genres[1], 0, 5));

        $response = $this->actingAs($this->member)->get("/api/export/games/{$game->id}/players")->assertOk();
        $this->assertSame([
            ['ゲーム', '日付', 'その日の最大人数', 'その日の平均人数', '価格（円）', '割引率（%）'],
            ['A', '2026-11-22', '900', '700', '2000', '0'],
            ['A', '2026-11-23', '1200', '800', '1000', '50'],
        ], $this->rows($response->streamedContent()));
        $this->assertStringContainsString('filename=players_A_20261124_1730.csv', $response->headers->get('Content-Disposition'));

        // ゲームの人数は、そのゲームを対象として残す（操作履歴の画面からゲームへ移れるように）
        $log = AuditLog::where('action', AuditAction::DataExported)->latest('id')->first();
        $this->assertSame(['game', $game->id], [$log->target_type, $log->target_id]);
    }

    public function test_1時間ごとの人数は日本時間で出し、ファイル名にゲームの名前を入れる(): void
    {
        $game = $this->game('モンスター: ハンター/ワールド', 3000, 2000);

        $this->getJson("/api/export/games/{$game->id}/players/hourly")->assertUnauthorized();

        $response = $this->actingAs($this->member)->get("/api/export/games/{$game->id}/players/hourly")->assertOk();
        $this->assertSame([
            ['ゲーム', '日時（日本時間）', '遊んでいる人数'],
            ['モンスター: ハンター/ワールド', '2026-11-23 17:00', '2000'],
            ['モンスター: ハンター/ワールド', '2026-11-24 17:00', '3000'],
        ], $this->rows($response->streamedContent()));

        // 日本語の名前は filename* に入れ、ファイル名に使えない記号は _ にする
        $disposition = $response->headers->get('Content-Disposition');
        $this->assertStringContainsString("filename*=utf-8''".rawurlencode('players_hourly_モンスター_ ハンター_ワールド_20261124_1730.csv'), $disposition);

        $log = AuditLog::where('action', AuditAction::DataExported)->sole();
        $this->assertSame(['kind' => 'players_hourly', 'rows' => 2], $log->detail);
    }
}
