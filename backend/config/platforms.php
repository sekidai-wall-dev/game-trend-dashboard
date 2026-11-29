<?php

/**
 * 機種別のページで扱う機種。PlayStation・Switch・Xbox は遊んでいる人数を公開していないため、
 * RAWG の評価（Metacritic）と発売日で見せる。
 *
 * - rawg_id：RAWG の platforms の ID
 * - name：RAWG が返す機種の名前（games.platforms に入る値）。絞り込みはこの名前で行う
 * - since：その機種の発売日。これより前に出たゲーム（昔のゲームの再配信など）は評価の一覧に入れない
 *
 * Switch 2 は RAWG にまだないため入れていない
 */
return [
    'switch' => ['label' => 'Switch', 'rawg_id' => 7, 'name' => 'Nintendo Switch', 'since' => '2017-03-03'],
    'playstation' => ['label' => 'PS5', 'rawg_id' => 187, 'name' => 'PlayStation 5', 'since' => '2020-11-12'],
    'xbox' => ['label' => 'Xbox Series X|S', 'rawg_id' => 186, 'name' => 'Xbox Series S/X', 'since' => '2020-11-10'],
];
