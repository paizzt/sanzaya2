import React, { useEffect, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import CustomSelect from '@/Components/CustomSelect';
import TextInput from '@/Components/TextInput';
import Pagination from '@/Components/Pagination';
import ExportDropdown from '@/Components/ExportDropdown';
import {
    computeDireksiRecordMetrics,
    formatRupiah,
    getDireksiSectionCounts,
    getDireksiStatusMeta,
} from '@/Utils/direksiFormat';
import { promptDeleteDireksi } from '@/Utils/direksiActions';
import {
    Calendar,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    Edit,
    Eye,
    FileText,
    Filter,
    Landmark,
    Layers,
    ListChecks,
    Plus,
    SlidersHorizontal,
    Trash2,
    X,
} from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

export default function Index({
    auth,
    requests,
    summary,
    companies = [],
    viewMode = 'pengajuan',
    filters = {},
}) {
    const currentAuth = auth || usePage().props.auth;
    const isRiwayat = viewMode === 'riwayat';
    const listRouteName = isRiwayat ? 'direksi.riwayat' : 'direksi.pengajuan';
    const detailRouteName = isRiwayat ? 'direksi.riwayat.show' : 'direksi.show';

    const canDownloadPdf =
        currentAuth?.can_download_pdf !== undefined
            ? Boolean(currentAuth.can_download_pdf)
            : currentAuth?.active_feature_names
              ? currentAuth.active_feature_names.some(
                    (n) => typeof n === 'string' && n.toLowerCase().trim() === 'unduh pdf'
                )
              : true;

    const [activeTab, setActiveTab] = useState(filters.tab || 'all');
    const [search, setSearch] = useState(filters.search || '');
    const [company, setCompany] = useState(filters.company || '');
    const [month, setMonth] = useState(filters.month || '');
    const [showMobileFilter, setShowMobileFilter] = useState(false);
    const [busyId, setBusyId] = useState(null);

    useEffect(() => {
        setActiveTab(filters.tab || 'all');
        setSearch(filters.search || '');
        setCompany(filters.company || '');
        setMonth(filters.month || '');
        setShowMobileFilter(false);
    }, [viewMode, filters.tab, filters.search, filters.company, filters.month]);

    const rows = requests?.data || [];
    const activeFilterCount = [company, month].filter(Boolean).length;
    const hasActiveFilters = Boolean(search || company || month);

    const companyOptions = [
        { value: '', label: 'Semua PT' },
        ...companies.map((name) => ({ value: name, label: name })),
    ];

    const navigateWithFilters = (overrides = {}) => {
        const next = {
            tab: overrides.tab !== undefined ? overrides.tab : activeTab,
            search: overrides.search !== undefined ? overrides.search : search,
            company: overrides.company !== undefined ? overrides.company : company,
            month: overrides.month !== undefined ? overrides.month : month,
        };
        router.get(route(listRouteName), next, { preserveState: true, replace: true });
    };

    const handleTabChange = (tabKey) => {
        setActiveTab(tabKey);
        navigateWithFilters({ tab: tabKey });
    };

    const handleFilterSubmit = (e) => {
        e.preventDefault();
        navigateWithFilters();
    };

    const handleResetFilters = () => {
        setSearch('');
        setCompany('');
        setMonth('');
        navigateWithFilters({ search: '', company: '', month: '' });
    };

    const kpiCards = isRiwayat
        ? [
              {
                  key: 'pending',
                  label: 'Belum Disetujui',
                  value: summary?.pending || 0,
                  sub: formatRupiah(summary?.pending_amount || 0),
                  icon: Clock,
              },
              {
                  key: 'partial',
                  label: 'Sebagian ACC',
                  value: summary?.partial || 0,
                  sub: 'Sebagian item ON',
                  icon: ListChecks,
              },
              {
                  key: 'approved',
                  label: 'Disetujui Semua',
                  value: summary?.approved || 0,
                  sub: `ACC ${formatRupiah(summary?.approved_amount || 0)}`,
                  icon: CheckCircle2,
              },
              {
                  key: 'all',
                  label: 'Total Pengajuan',
                  value: summary?.total || 0,
                  sub: `Diajukan ${formatRupiah(summary?.submitted_amount || 0)}`,
                  icon: Layers,
              },
          ]
        : [
              {
                  key: 'all',
                  label: 'Total Pengajuan',
                  value: summary?.total || 0,
                  sub: `Diajukan ${formatRupiah(summary?.submitted_amount || 0)}`,
                  icon: Layers,
              },
              {
                  key: 'pending',
                  label: 'Belum Disetujui',
                  value: summary?.pending || 0,
                  sub: formatRupiah(summary?.pending_amount || 0),
                  icon: Clock,
              },
              {
                  key: 'partial',
                  label: 'Sebagian ACC',
                  value: summary?.partial || 0,
                  sub: 'Sebagian item ON',
                  icon: ListChecks,
              },
              {
                  key: 'approved',
                  label: 'Disetujui Semua',
                  value: summary?.approved || 0,
                  sub: `ACC ${formatRupiah(summary?.approved_amount || 0)}`,
                  icon: CheckCircle2,
              },
          ];

    const tabs = [
        { key: 'all', label: `Semua (${summary?.total || 0})` },
        { key: 'pending', label: `Belum (${summary?.pending || 0})` },
        { key: 'partial', label: `Sebagian ACC (${summary?.partial || 0})` },
        { key: 'approved', label: `Disetujui Semua (${summary?.approved || 0})` },
    ];

    const pageTitle = isRiwayat ? 'Riwayat Pengajuan' : 'Pengajuan + Histori';

    const getInitials = (name = '') => {
        const parts = String(name || '')
            .trim()
            .split(/\s+/)
            .filter(Boolean);
        if (parts.length === 0) return '?';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    };

    const deleteCallbacks = {
        onStart: (id) => setBusyId(id),
        onFinish: () => setBusyId(null),
    };

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={<h2 className="font-semibold text-xl text-slate-900 leading-tight">{pageTitle}</h2>}
        >
            <Head title={`${pageTitle} - Direksi`} />

            <div className="py-2 space-y-5">
                {/* Dark Executive Header Band */}
                <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-6 border border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                            <Landmark className="w-5 h-5 text-white" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-xl font-bold text-white leading-snug">
                                {isRiwayat
                                    ? 'Riwayat Pengajuan Anggaran Direksi'
                                    : 'Pengajuan & Histori Kebutuhan Anggaran'}
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-300 mt-1">
                                {isRiwayat
                                    ? 'Buka detail pengajuan untuk menyalakan atau mematikan tombol ON/OFF persetujuan per baris item.'
                                    : 'Buat pengajuan Trading Cash, hutang penyedia, ekspedisi, operasional, serta CN dan pantau item yang sudah disetujui.'}
                            </p>
                        </div>
                    </div>
                    {!isRiwayat && (
                        <Link
                            href={route('direksi.create')}
                            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 shrink-0"
                        >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            <span>Buat Pengajuan</span>
                        </Link>
                    )}
                </div>

                {/* Monochrome KPI Filter Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {kpiCards.map((card) => {
                        const Icon = card.icon;
                        const isActive = activeTab === card.key;
                        return (
                            <button
                                key={card.key}
                                type="button"
                                onClick={() => handleTabChange(card.key)}
                                className={`text-left bg-white p-3.5 sm:p-4 rounded-2xl border shadow-sm transition-all active:scale-[0.98] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                    isActive
                                        ? 'border-blue-600 ring-1 ring-blue-600'
                                        : 'border-slate-200 hover:border-slate-300'
                                }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 truncate">
                                            {card.label}
                                        </p>
                                        <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
                                            {card.value}
                                        </p>
                                    </div>
                                    <div
                                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                            isActive
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-slate-100 text-slate-700'
                                        }`}
                                    >
                                        <Icon className="w-4 h-4" aria-hidden="true" />
                                    </div>
                                </div>
                                <p className="text-xs text-slate-600 mt-2 truncate tabular-nums">
                                    {card.sub}
                                </p>
                            </button>
                        );
                    })}
                </div>

                {/* Main List Surface */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-3.5 sm:p-6 space-y-4">
                    {/* Tabs + Search/Filter */}
                    <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                            {tabs.map((tab) => {
                                const isActive = activeTab === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => handleTabChange(tab.key)}
                                        className={`min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                            isActive
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        <form
                            onSubmit={handleFilterSubmit}
                            className="flex flex-col lg:flex-row lg:items-center gap-2"
                        >
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                                <div className="relative flex-1 min-w-0">
                                    <TextInput
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder={
                                            isRiwayat
                                                ? 'Cari nomor pengajuan, PT, pengaju, atau catatan...'
                                                : 'Cari nomor pengajuan, PT, atau catatan...'
                                        }
                                        aria-label="Cari pengajuan Direksi"
                                        className="w-full min-h-[44px] lg:min-h-[40px] text-sm pr-9 rounded-lg border-slate-300"
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearch('');
                                                navigateWithFilters({ search: '' });
                                            }}
                                            aria-label="Bersihkan pencarian"
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded cursor-pointer"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowMobileFilter((v) => !v)}
                                    className={`lg:hidden min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border shrink-0 cursor-pointer ${
                                        activeFilterCount > 0 || showMobileFilter
                                            ? 'bg-blue-600 text-white border-blue-600'
                                            : 'bg-white text-slate-700 border-slate-300'
                                    }`}
                                >
                                    <Filter className="w-4 h-4" />
                                    <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                                    {showMobileFilter ? (
                                        <ChevronUp className="w-4 h-4" />
                                    ) : (
                                        <ChevronDown className="w-4 h-4" />
                                    )}
                                </button>
                            </div>

                            <div
                                className={`${
                                    showMobileFilter ? 'grid' : 'hidden lg:flex'
                                } grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2 shrink-0`}
                            >
                                <div className="lg:w-48">
                                    <CustomSelect
                                        value={company}
                                        onChange={(val) => setCompany(val)}
                                        options={companyOptions}
                                    />
                                </div>
                                <input
                                    type="month"
                                    value={month}
                                    onChange={(e) => setMonth(e.target.value)}
                                    aria-label="Filter bulan anggaran"
                                    className="min-h-[44px] lg:min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600"
                                />
                                <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
                                    <button
                                        type="submit"
                                        className="flex-1 lg:flex-none min-h-[44px] lg:min-h-[40px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                                    >
                                        Terapkan
                                    </button>
                                    {hasActiveFilters && (
                                        <button
                                            type="button"
                                            onClick={handleResetFilters}
                                            className="flex-1 lg:flex-none min-h-[44px] lg:min-h-[40px] px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                                        >
                                            Reset
                                        </button>
                                    )}
                                </div>
                            </div>
                        </form>
                    </div>

                    {/* Mobile Stacked Cards */}
                    <div className="block md:hidden space-y-3">
                        {rows.length > 0 ? (
                            rows.map((rec) => {
                                const m = rec.metrics || computeDireksiRecordMetrics(rec);
                                const statusMeta = getDireksiStatusMeta(m.derived_status);
                                const filledSections = getDireksiSectionCounts(rec).filter((s) => s.count > 0);
                                const canEdit = !isRiwayat && m.approved_items === 0;
                                const pct =
                                    m.total_items > 0
                                        ? Math.round((m.approved_items / m.total_items) * 100)
                                        : 0;
                                const isBusy = busyId === rec.id;

                                return (
                                    <div
                                        key={rec.id}
                                        onClick={(e) => {
                                            if (!e.target.closest('a') && !e.target.closest('button')) {
                                                router.get(route(detailRouteName, rec.id));
                                            }
                                        }}
                                        className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 cursor-pointer active:scale-[0.99] transition"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900 truncate">
                                                    {rec.reference_number}
                                                </p>
                                                <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                                                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                                                    <span>
                                                        {rec.budget_date
                                                            ? dayjs(rec.budget_date).format('DD MMM YYYY')
                                                            : '-'}
                                                    </span>
                                                </p>
                                            </div>
                                            <span
                                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold shrink-0 ${statusMeta.badgeClass}`}
                                            >
                                                {statusMeta.label}
                                            </span>
                                        </div>

                                        <div className="text-xs text-slate-700 space-y-1.5">
                                            <p className="font-semibold text-slate-900">{rec.company_name}</p>
                                            {isRiwayat && (
                                                <p className="text-slate-600">
                                                    Pengaju:{' '}
                                                    <span className="font-semibold text-slate-900">
                                                        {rec.requester?.name || '-'}
                                                    </span>
                                                    {rec.division?.name ? ` (${rec.division.name})` : ''}
                                                </p>
                                            )}
                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between text-[11px] text-slate-700 tabular-nums">
                                                    <span className="font-semibold">Item disetujui (ON)</span>
                                                    <span className="font-bold text-slate-900">
                                                        {m.approved_items} / {m.total_items} ({pct}%)
                                                    </span>
                                                </div>
                                                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full transition-all ${
                                                            pct === 100 ? 'bg-emerald-700' : 'bg-blue-600'
                                                        }`}
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                                                {filledSections.map((sec) => (
                                                    <span
                                                        key={sec.code}
                                                        className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 rounded text-[11px] font-medium tabular-nums"
                                                    >
                                                        {sec.code} {sec.name}: {sec.approved}/{sec.count}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                                            <div className="min-w-0">
                                                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                                    Diajukan
                                                </span>
                                                <span className="block text-sm font-bold text-slate-800 mt-0.5 tabular-nums truncate">
                                                    {formatRupiah(m.submitted_grand_total)}
                                                </span>
                                            </div>
                                            <div className="min-w-0 border-l border-slate-200 pl-2.5">
                                                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                                    Disetujui (ON)
                                                </span>
                                                <span className="block text-sm font-black text-blue-700 mt-0.5 tabular-nums truncate">
                                                    {formatRupiah(m.approved_grand_total)}
                                                </span>
                                            </div>
                                        </div>

                                        <div
                                            className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <Link
                                                href={route(detailRouteName, rec.id)}
                                                className="flex-1 min-h-[44px] px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                                            >
                                                {isRiwayat ? (
                                                    <>
                                                        <SlidersHorizontal className="w-4 h-4" />
                                                        <span>Atur ON/OFF Item</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Eye className="w-4 h-4" />
                                                        <span>Lihat Detail</span>
                                                    </>
                                                )}
                                            </Link>
                                            {canEdit && (
                                                <>
                                                    <Link
                                                        href={route('direksi.edit', rec.id)}
                                                        className="min-h-[44px] px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                        <span>Edit</span>
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        aria-label="Hapus pengajuan"
                                                        onClick={() => promptDeleteDireksi(rec, deleteCallbacks)}
                                                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </>
                                            )}
                                            {canDownloadPdf && (
                                                <ExportDropdown
                                                    pdfRoute={route('direksi.pdf', rec.id)}
                                                    defaultOrientation="landscape"
                                                    trigger={
                                                        <button
                                                            type="button"
                                                            aria-label="Cetak PDF"
                                                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg transition-colors cursor-pointer"
                                                        >
                                                            <FileText className="w-4 h-4" />
                                                        </button>
                                                    }
                                                />
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <EmptyDireksiState
                                isRiwayat={isRiwayat}
                                hasActiveFilters={hasActiveFilters}
                                onReset={handleResetFilters}
                            />
                        )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                                <tr>
                                    <th className="px-4 py-3">No. & Tgl Anggaran</th>
                                    <th className="px-4 py-3">Perusahaan / PT</th>
                                    {isRiwayat && <th className="px-4 py-3">Pengaju</th>}
                                    <th className="px-4 py-3">Progress Item</th>
                                    <th className="px-4 py-3 text-right">Total Diajukan</th>
                                    <th className="px-4 py-3 text-right">Total ACC (ON)</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {rows.length > 0 ? (
                                    rows.map((rec) => {
                                        const m = rec.metrics || computeDireksiRecordMetrics(rec);
                                        const statusMeta = getDireksiStatusMeta(m.derived_status);
                                        const filledSections = getDireksiSectionCounts(rec).filter((s) => s.count > 0);
                                        const canEdit = !isRiwayat && m.approved_items === 0;
                                        const pct =
                                            m.total_items > 0
                                                ? Math.round((m.approved_items / m.total_items) * 100)
                                                : 0;
                                        const isBusy = busyId === rec.id;

                                        return (
                                            <tr
                                                key={rec.id}
                                                onClick={(e) => {
                                                    if (!e.target.closest('a') && !e.target.closest('button')) {
                                                        router.get(route(detailRouteName, rec.id));
                                                    }
                                                }}
                                                className="hover:bg-slate-50 cursor-pointer transition-colors"
                                            >
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <div className="font-bold text-slate-900">
                                                        {rec.reference_number}
                                                    </div>
                                                    <div className="text-xs text-slate-600 mt-0.5">
                                                        {rec.budget_date
                                                            ? dayjs(rec.budget_date).format('DD MMM YYYY')
                                                            : '-'}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-slate-800 font-medium max-w-[200px]">
                                                    <div className="truncate" title={rec.company_name}>
                                                        {rec.company_name}
                                                    </div>
                                                    {rec.notes && (
                                                        <p className="text-xs text-slate-600 truncate mt-0.5" title={rec.notes}>
                                                            {rec.notes}
                                                        </p>
                                                    )}
                                                </td>
                                                {isRiwayat && (
                                                    <td className="px-4 py-3 whitespace-nowrap">
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="w-8 h-8 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center shrink-0">
                                                                {getInitials(rec.requester?.name)}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <div className="font-semibold text-slate-900 text-xs">
                                                                    {rec.requester?.name || '-'}
                                                                </div>
                                                                <div className="text-[11px] text-slate-600">
                                                                    {rec.division?.name || '-'}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                )}
                                                <td className="px-4 py-3 min-w-[200px]">
                                                    <div className="flex items-center gap-2 mb-1.5">
                                                        <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full ${
                                                                    pct === 100 ? 'bg-emerald-700' : 'bg-blue-600'
                                                                }`}
                                                                style={{ width: `${pct}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                            {m.approved_items}/{m.total_items} ON
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-wrap gap-1">
                                                        {filledSections.map((sec) => (
                                                            <span
                                                                key={sec.code}
                                                                className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 rounded text-[11px] font-medium tabular-nums whitespace-nowrap"
                                                            >
                                                                {sec.code}: {sec.approved}/{sec.count}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right font-semibold text-slate-700 whitespace-nowrap tabular-nums">
                                                    {formatRupiah(m.submitted_grand_total)}
                                                </td>
                                                <td className="px-4 py-3 text-right font-bold text-blue-700 whitespace-nowrap tabular-nums">
                                                    {formatRupiah(m.approved_grand_total)}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span
                                                        className={`inline-block px-2.5 py-1 rounded-md text-xs font-bold ${statusMeta.badgeClass}`}
                                                    >
                                                        {statusMeta.label}
                                                    </span>
                                                </td>
                                                <td
                                                    className="px-4 py-3 whitespace-nowrap text-center"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <div className="inline-flex items-center justify-center gap-1.5">
                                                        <Link
                                                            href={route(detailRouteName, rec.id)}
                                                            className={
                                                                isRiwayat
                                                                    ? 'px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors'
                                                                    : 'px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg inline-flex items-center gap-1 transition-colors'
                                                            }
                                                        >
                                                            {isRiwayat ? (
                                                                <>
                                                                    <SlidersHorizontal className="w-3.5 h-3.5" />
                                                                    <span>Atur ACC</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Eye className="w-3.5 h-3.5" />
                                                                    <span>Detail</span>
                                                                </>
                                                            )}
                                                        </Link>
                                                        {canDownloadPdf && (
                                                            <ExportDropdown
                                                                pdfRoute={route('direksi.pdf', rec.id)}
                                                                defaultOrientation="landscape"
                                                                trigger={
                                                                    <button
                                                                        type="button"
                                                                        title="Pratinjau & Unduh PDF"
                                                                        aria-label="Pratinjau & Unduh PDF"
                                                                        className="p-1.5 text-red-700 hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer transition-colors"
                                                                    >
                                                                        <FileText className="w-4 h-4" />
                                                                    </button>
                                                                }
                                                            />
                                                        )}
                                                        {canEdit && (
                                                            <>
                                                                <Link
                                                                    href={route('direksi.edit', rec.id)}
                                                                    title="Edit Pengajuan"
                                                                    aria-label="Edit Pengajuan"
                                                                    className="p-1.5 text-blue-700 hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
                                                                >
                                                                    <Edit className="w-4 h-4" />
                                                                </Link>
                                                                <button
                                                                    type="button"
                                                                    disabled={isBusy}
                                                                    onClick={() =>
                                                                        promptDeleteDireksi(rec, deleteCallbacks)
                                                                    }
                                                                    title="Hapus Pengajuan"
                                                                    aria-label="Hapus Pengajuan"
                                                                    className="p-1.5 text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg cursor-pointer transition-colors disabled:opacity-50"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={isRiwayat ? 8 : 7} className="p-6">
                                            <EmptyDireksiState
                                                isRiwayat={isRiwayat}
                                                hasActiveFilters={hasActiveFilters}
                                                onReset={handleResetFilters}
                                            />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {requests?.links && rows.length > 0 && (
                        <Pagination
                            links={requests.links}
                            from={requests.from}
                            to={requests.to}
                            total={requests.total}
                        />
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

function EmptyDireksiState({ isRiwayat, hasActiveFilters, onReset }) {
    return (
        <div className="py-10 px-4 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl space-y-2.5">
            <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-slate-700 inline-flex items-center justify-center mx-auto">
                <Landmark className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-slate-900">
                {hasActiveFilters
                    ? 'Tidak ada pengajuan yang cocok dengan filter'
                    : isRiwayat
                      ? 'Belum ada pengajuan yang masuk'
                      : 'Belum ada histori pengajuan Anda'}
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
                {hasActiveFilters
                    ? 'Ubah kata kunci, perusahaan, atau bulan anggaran lalu coba lagi.'
                    : isRiwayat
                      ? 'Pengajuan anggaran baru yang dikirim akan tampil di daftar ini untuk diatur persetujuannya per baris item.'
                      : 'Tekan tombol Buat Pengajuan untuk menyusun kebutuhan anggaran baru.'}
            </p>
            {hasActiveFilters && (
                <button
                    type="button"
                    onClick={onReset}
                    className="min-h-[40px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                >
                    Reset Filter
                </button>
            )}
        </div>
    );
}
