<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Steam が誤って0人と返した記録を消す（2026-11-28 21時（日本時間）に、人気上位のゲームで発生）。
 * 取得処理は、0人を「取れなかった」として残さないように直した（SteamClient::currentPlayers）。
 * 1日ごとの集計は、毎時の集計が昨日と今日の分を作り直すため、そこで正しい値になる
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('player_snapshots')->where('players', 0)->delete();
    }

    public function down(): void
    {
        // 誤った記録なので、戻さない
    }
};
