<?php

namespace App\Services\Collector\Jobs;

use App\Services\Collector\CollectorJob;
use App\Services\Collector\JobResult;
use App\Services\Collector\RawgClient;
use App\Services\Collector\RawgImporter;
use Throwable;

/**
 * 機種別（Switch・PS5・Xbox Series X|S）の、評価の高いゲームと発売予定を RAWG から取る（1日1回）。
 *
 * ここから新しく入ったゲームは、Steam でも売っていても人数を集める対象にしない。
 * Steam のランキングは「Steam の人気上位」の顔ぶれのまま変えないため（docs/plan.md）
 */
class FetchPlatformGames implements CollectorJob
{
    public function __construct(private RawgClient $rawg, private RawgImporter $importer) {}

    public function name(): string
    {
        return 'platform_games';
    }

    public function intervalHours(): int
    {
        return 24;
    }

    public function run(): JobResult
    {
        $today = now()->timezone('Asia/Tokyo');
        $from = $today->toDateString();
        $until = $today->copy()->addDays((int) config('collector.platform_upcoming_days'))->toDateString();
        $total = 0;
        $succeeded = 0;
        $errors = [];

        foreach (config('platforms') as $key => $platform) {
            try {
                $items = [
                    ...$this->rawg->topRated($platform['rawg_id'], $platform['since'], $from, (int) config('collector.platform_top_count')),
                    ...$this->rawg->releasesBetween($from, $until, 1, $platform['rawg_id'])['results'],
                ];
            } catch (Throwable $e) {
                // 1つの機種が取れなくても、ほかの機種は続ける（取れなかった機種は1件の失敗として数える）
                $total++;
                $errors[] = "{$key}：{$e->getMessage()}";

                continue;
            }
            foreach ($items as $item) {
                $total++;
                try {
                    $this->importer->import($item, $from, trackSteam: false);
                    $succeeded++;
                } catch (Throwable) {
                    // 1本の失敗で全体を止めない
                }
            }
        }

        return new JobResult($total, $succeeded, $total - $succeeded, $errors === [] ? null : implode(' / ', $errors));
    }
}
