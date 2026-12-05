<?php

use App\Http\Controllers\AdminCollectionController;
use App\Http\Controllers\AdminGameController;
use App\Http\Controllers\AdminUserController;
use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ExportController;
use App\Http\Controllers\GameController;
use App\Http\Controllers\GenreController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\PlatformController;
use App\Http\Controllers\RankingController;
use App\Http\Controllers\RatingController;
use App\Http\Controllers\ReleaseController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\WatchlistController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

// 閲覧はログインなしでできる（URL を開いた人がすぐ中身を見られるように）。データは毎時しか変わらないのでキャッシュする
Route::get('/dashboard', DashboardController::class);
Route::get('/ranking', RankingController::class);
Route::get('/genres', GenreController::class);
Route::get('/ratings', RatingController::class);
Route::get('/releases', ReleaseController::class);
Route::get('/platforms', PlatformController::class);
Route::get('/games/{game}', [GameController::class, 'show']);
Route::get('/games/{game}/players', [GameController::class, 'players']);

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');

// active：ログイン中に無効化されたユーザーを締め出す（app/Http/Middleware/EnsureUserIsActive.php）
Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::put('/me/password', [AuthController::class, 'updatePassword']);

    Route::get('/me/watchlist', [WatchlistController::class, 'index']);
    Route::put('/me/watchlist/{game}', [WatchlistController::class, 'store']);
    Route::delete('/me/watchlist/{game}', [WatchlistController::class, 'destroy']);

    Route::get('/admin/collection', [AdminCollectionController::class, 'index']);
    Route::get('/admin/games', [AdminGameController::class, 'index']);
    Route::patch('/admin/games/{game}', [AdminGameController::class, 'update']);

    Route::get('/admin/users', [AdminUserController::class, 'index']);
    Route::post('/admin/users', [AdminUserController::class, 'store']);
    Route::patch('/admin/users/{user}', [AdminUserController::class, 'update']);

    // CSV のダウンロード。画面の閲覧より重いため、1人あたり1分に10回まで
    Route::middleware('throttle:10,1')->prefix('export')->group(function () {
        Route::get('/ranking', [ExportController::class, 'ranking']);
        Route::get('/genres', [ExportController::class, 'genres']);
        Route::get('/games/{game}/players', [ExportController::class, 'players']);
        Route::get('/games/{game}/players/hourly', [ExportController::class, 'hourlyPlayers']);
    });

    Route::get('/audit-logs', [AuditLogController::class, 'index']);
    Route::get('/users', [UserController::class, 'index']);
});
