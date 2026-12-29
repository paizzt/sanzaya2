<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use App\Models\Attendance;
use App\Models\MarketingDailyReport;
use App\Models\UcRequest;
use App\Models\BhpRequest;
use App\Models\SyncPesananData;
use App\Models\SyncPiutangData;
use App\Models\SyncLogistikData;
use Carbon\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

class DashboardController extends Controller
{
    /**
     * Check whether a Marketing role user has already checked in today
     * and should be directed straight to the Marketing Rekapan page.
     */
    public static function shouldLandOnMarketingRekapan($user): bool
    {
        if (!$user || $user->isSuperAdminUser() || $user->isAdminUser()) {
            return false;
        }

        $isMarketingRole = $user->hasMarketingRole() || $user->hasRoleCaseInsensitive([
            'Manager Marketing',
            'Supervisor Marketing',
            'Head of Marketing',
            'Admin Marketing',
            'Marketing Manager',
        ]);

        if (!$isMarketingRole) {
            return false;
        }

        if (!Route::has('marketing.rekapan.index') || !\App\Models\FeatureToggle::userHasFeature($user, 'Rekapan Marketing')) {
            return false;
        }

        try {
            $today = Carbon::today()->format('Y-m-d');
            return Attendance::where('user_id', $user->id)
                ->whereDate('date', $today)
                ->whereNotNull('check_in_time')
                ->exists();
        } catch (\Throwable $e) {
            return false;
        }
    }

    /**
     * Resolve the default landing route for a user.
     * - Marketing role users who have already checked in today land directly on Rekapan Marketing.
     * - When the Dashboard toggle is disabled, send the user straight to the first enabled menu.
     */
    public static function resolveHomeRoute($user): string
    {
        if (self::shouldLandOnMarketingRekapan($user)) {
            return 'marketing.rekapan.index';
        }

        if (!$user || $user->isSuperAdminUser() || \App\Models\FeatureToggle::userHasFeature($user, 'Dashboard')) {
            return 'dashboard';
        }

        $candidates = [
            ['feature' => 'Ambil Absensi', 'route' => 'absensi.index', 'strict' => false],
            ['feature' => 'Izin / Sakit', 'route' => 'absensi.pengajuan', 'strict' => false],
            ['feature' => 'Rekap Absensi', 'route' => 'absensi.rekap', 'strict' => false],
            ['feature' => 'Form Marketing', 'route' => 'marketing.index', 'strict' => false],
            ['feature' => 'Rekapan Marketing', 'route' => 'marketing.rekapan.index', 'strict' => false],
            ['feature' => 'Laporan Logistik', 'route' => 'logistic-reports.index', 'strict' => false],
            ['feature' => 'Dashboard Laporan', 'route' => 'reports.index', 'strict' => false],
            ['feature' => 'Pengajuan Direksi', 'route' => 'direksi.pengajuan', 'strict' => true],
            ['feature' => 'Riwayat Pengajuan Direksi', 'route' => 'direksi.riwayat', 'strict' => true],
            ['feature' => 'Purchase Direksi', 'route' => 'direksi.purchase.index', 'strict' => true],
            ['feature' => 'Marketing Support Direksi', 'route' => 'direksi.marketing-support.index', 'strict' => true],
        ];

        foreach ($candidates as $candidate) {
            if (!Route::has($candidate['route'])) {
                continue;
            }
            $hasAccess = $candidate['strict']
                ? \App\Models\FeatureToggle::userHasFeatureStrict($user, $candidate['feature'])
                : \App\Models\FeatureToggle::userHasFeature($user, $candidate['feature']);
            if ($hasAccess) {
                return $candidate['route'];
            }
        }

        return 'profile.edit';
    }

    public function index()
    {
        $user = Auth::user();
        if ($user && !$user->isSuperAdminUser() && !\App\Models\FeatureToggle::userHasFeature($user, 'Dashboard')) {
            $targetRoute = self::resolveHomeRoute($user);
            if ($targetRoute !== 'dashboard') {
                $redirect = redirect()->route($targetRoute);
                if (session()->has('error')) {
                    $redirect->with('error', session('error'));
                }
                if (session()->has('success')) {
                    $redirect->with('success', session('success'));
                }
                return $redirect;
            }
        }

        $today = Carbon::today();
        
        $isAdmin = $user->isAdminUser();

        // Base Queries
        $attendanceQuery = Attendance::whereDate('date', $today);
        $marketingQuery = MarketingDailyReport::whereDate('visit_date', $today);
        $ucQuery = UcRequest::whereIn('status', ['Menunggu', 'Pending']);
        $bhpQuery = BhpRequest::whereIn('status', ['Menunggu', 'Pending']);
        
        if (!$isAdmin) {
            $marketingQuery->where('user_id', $user->id);
            $ucQuery->where('user_id', $user->id);
            $bhpQuery->where('user_id', $user->id);
            $attendanceQuery->where('user_id', $user->id);
        }

        $scopeTag = $isAdmin ? 'admin' : 'user';
        $cacheKey = "dashboard_stats_{$scopeTag}_{$user->id}_" . $today->format('Y_m_d');
        
        $stats = \Illuminate\Support\Facades\Cache::remember($cacheKey, 600, function () use ($attendanceQuery, $marketingQuery, $ucQuery, $bhpQuery, $isAdmin) {
            $attendanceList = $attendanceQuery->with('user:id,name')->get();
            $marketingList = $marketingQuery->with('user:id,name')->get();
            $ucList = $ucQuery->with(['user:id,name', 'items'])->get();
            $bhpList = $bhpQuery->with('user:id,name')->get();

            $data = [
                'attendance_today' => $attendanceList->count(),
                'marketing_visits_today' => $marketingList->count(),
                'uc_pending' => $ucList->count(),
                'bhp_pending' => $bhpList->count(),
                'attendance_list' => $attendanceList,
                'marketing_list' => $marketingList,
                'uc_list' => $ucList,
                'bhp_list' => $bhpList,
            ];

            if ($isAdmin) {
                $data['total_surat_pesanan'] = SyncPesananData::count();
                $data['total_piutang'] = SyncPiutangData::count();
                $data['total_logistik'] = SyncLogistikData::count();
                $data['total_hutang'] = \App\Models\SyncHutangData::count();
            } else {
                $data['total_surat_pesanan'] = 0;
                $data['total_piutang'] = 0;
                $data['total_logistik'] = 0;
                $data['total_hutang'] = 0;
            }
            
            return $data;
        });

        return Inertia::render('Dashboard', [
            'stats' => $stats,
            'isAdmin' => $isAdmin
        ]);
    }
}
