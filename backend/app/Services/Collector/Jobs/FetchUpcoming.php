<?php

namespace App\Services\Collector\Jobs;

use App\Services\Collector\CollectorJob;
use App\Services\Collector\JobResult;
use App\Services\Collector\RawgClient;
use App\Services\Collector\RawgImporter;
use Throwable;

/**
 * RAWG から、今日から90日先までに発売されるゲームを取る（1日1回）。
 * Steam でも売るゲームは、発売後に人数を集める対象にする（名寄せは RawgImporter）
 */
class FetchUpcoming implements CollectorJob
{
    public function __construct(private RawgClient $rawg, private RawgImporter $importer) {}

    public function name(): string
    {
        return 'upcoming';
    }

    public function intervalHours(): int
    {
        return 24;
    }

    public function run(): JobResult
    {
        $today = now()->timezone('Asia/Tokyo');
        $from = $today->toDateString();
        $to = $today->copy()->addDays((int) config('collector.upcoming_days'))->toDateString();
        $total = 0;
        $succeeded = 0;

        for ($page = 1; $page <= (int) config('collector.upcoming_pages'); $page++) {
            $body = $this->rawg->releasesBetween($from, $to, $page);
            foreach ($body['results'] as $item) {
                $total++;
                try {
                    $this->importer->import($item, $from, trackSteam: true);
                    $succeeded++;
                } catch (Throwable) {
                    // 1本の失敗で全体を止めない
                }
            }
            if (! $body['has_next']) {
                break;
            }
        }

        return new JobResult($total, $succeeded, $total - $succeeded);
    }
}
