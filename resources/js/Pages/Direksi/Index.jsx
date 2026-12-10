import React, { useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import CustomSelect from '@/Components/CustomSelect';
import TextInput from '@/Components/TextInput';
import Pagination from '@/Components/Pagination';
import ExportDropdown from '@/Components/ExportDropdown';
import {
    formatRupiah,
    getDireksiSectionCounts,
    getDireksiStatusMeta,
} from '@/Utils/direksiFormat';
import { promptDeleteDireksi, promptDireksiDecision } from '@/Utils/direksiActions';
import {
    AlertCircle,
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
    Plus,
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
    isSuperAdmin = false,
    filters = {},
}) {
    const currentAuth = auth || usePage().props.auth;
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
        router.get(route('direksi.index'), next, { preserveState: true, replace: true });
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

    const kpiCards = isSuperAdmin
        ? [
              {
                  key: 'pending',
                  label: 'Menunggu ACC',
                  value: summary?.pending || 0,
                  sub: formatRupiah(summary?.pending_amount || 0),
                  icon: Clock,
              },
              {
                  key: 'revision',
                  label: 'Perlu Revisi',
                  value: summary?.revision || 0,
                  sub: 'Dikembalikan ke staf',
                  icon: AlertCircle,
              },
              {
                  key: 'completed',
                  label: 'Disetujui & Ditolak',
                  value: summary?.completed || 0,
                  sub: `${summary?.approved || 0} disetujui, ${summary?.rejected || 0} ditolak`,
                  icon: CheckCircle2,
              },
              {
                  key: 'all',
                  label: 'Total Pengajuan',
                  value: summary?.total || 0,
                  sub: `ACC ${formatRupiah(summary?.approved_amount || 0)}`,
                  icon: Layers,
              },
          ]
        : [
              {
                  key: 'all',
                  label: 'Total Pengajuan',
                  value: summary?.total || 0,
                  sub: 'Semua histori Anda',
                  icon: Layers,
              },
              {
                  key: 'pending',
                  label: 'Menunggu ACC',
                  value: summary?.pending || 0,
                  sub: formatRupiah(summary?.pending_amount || 0),
                  icon: Clock,
              },
              {
                  key: 'revision',
                  label: 'Perlu Revisi',
                  value: summary?.revision || 0,
                  sub: 'Segera perbaiki',
                  icon: AlertCircle,
              },
              {
                  key: 'completed',
                  label: 'Selesai Diputuskan',
                  value: summary?.completed || 0,
                  sub: `${summary?.approved || 0} disetujui, ${summary?.rejected || 0} ditolak`,
                  icon: CheckCircle2,
              },
          ];

    const tabs = [
        { key: 'pending', label: `Menunggu (${summary?.pending || 0})` },
        { key: 'revision', label: `Revisi (${summary?.revision || 0})` },
        { key: 'completed', label: `Selesai (${summary?.completed || 0})` },
        { key: 'all', label: `Semua (${summary?.total || 0})` },
    ];

    const pageTitle = isSuperAdmin ? 'Persetujuan Direksi' : 'Pengajuan Direksi';

    const canEditRow = (rec) =>
        isSuperAdmin ||
        (Number(rec.requester_id) === Number(currentAuth?.user?.id) &&
            ['pending', 'revision'].includes(rec.status));

    const canApproveRow = (rec) =>
        isSuperAdmin && ['pending', 'revision'].includes(rec.status);

    const decisionCallbacks = {
        onStart: (id) => setBusyId(id),
        onFinish: () => setBusyId(null),
    };

    const getInitials = (name = '') => {
        const parts = String(name || '')
            .trim()
            .split(/\s+/)
            .filter(Boolean);
        if (parts.length === 0) return '?';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    };

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={<h2 className="font-semibold text-xl text-slate-900 leading-tight">{pageTitle}</h2>}
        >
            <Head title={pageTitle} />

            <div className="py-2 space-y-5">
                {/* Header Banner (1 dark executive band per DESIGN.md) */}
                <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-6 border border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                            <Landmark className="w-5 h-5 text-white" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-xl font-bold text-white leading-snug">
                                {isSuperAdmin ? 'Persetujuan Kebutuhan Anggaran Direksi' : 'Pengajuan Kebutuhan Anggaran ke Direksi'}
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-300 mt-1">
                                {isSuperAdmin
                                    ? 'Tinjau, setujui, minta revisi, atau tolak pengajuan Trading Cash, hutang penyedia, ekspedisi, dan operasional.'
                                    : 'Susun pengajuan anggaran Trading Cash, hutang penyedia, ekspedisi, dan operasional lalu pantau status persetujuan.'}
                            </p>
                        </div>
                    </div>
                    <Link
                        href={route('direksi.create')}
                        className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 shrink-0"
                    >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Buat Pengajuan</span>
                    </Link>
                </div>

                {/* KPI Filter Cards (strict monochrome surface + single blue active state) */}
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

                {/* Main Table & History Surface */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-3.5 sm:p-6 space-y-4">
                    {/* Tabs + Search/Filter Bar */}
                    <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                            {tabs.map((tab) => {
                                const isActive = activeTab === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => handleTabChange(tab.key)}
                                        className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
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
                                            isSuperAdmin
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
                                const statusMeta = getDireksiStatusMeta(rec.status);
                                const filledSections = getDireksiSectionCounts(rec).filter((s) => s.count > 0);
                                const isDeficit = Number(rec.remaining_balance) < 0;
                                const isBusy = busyId === rec.id;

                                return (
                                    <div
                                        key={rec.id}
                                        onClick={(e) => {
                                            if (!e.target.closest('a') && !e.target.closest('button')) {
                                                router.get(route('direksi.show', rec.id));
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

                                        <div className="text-xs text-slate-700 space-y-1">
                                            <p className="font-semibold text-slate-900">{rec.company_name}</p>
                                            {isSuperAdmin && (
                                                <p className="text-slate-600">
                                                    Pengaju: <span className="font-semibold text-slate-800">{rec.requester?.name || '-'}</span>
                                                    {rec.division?.name ? ` (${rec.division.name})` : ''}
                                                </p>
                                            )}
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                {filledSections.map((sec) => (
                                                    <span
                                                        key={sec.code}
                                                        className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 rounded text-[11px] font-medium tabular-nums"
                                                    >
                                                        {sec.code} {sec.name}: {sec.count}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                                            <div className="min-w-0">
                                                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                                    Grand Total
                                                </span>
                                                <span className="block text-sm font-black text-slate-900 mt-0.5 tabular-nums truncate">
                                                    {formatRupiah(rec.grand_total)}
                                                </span>
                                            </div>
                                            <div className="min-w-0 border-l border-slate-200 pl-2.5">
                                                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                                    Sisa Saldo
                                                </span>
                                                <span
                                                    className={`block text-sm font-bold mt-0.5 tabular-nums truncate ${
                                                        isDeficit ? 'text-red-700' : 'text-emerald-700'
                                                    }`}
                                                >
                                                    {formatRupiah(rec.remaining_balance)}
                                                    {isDeficit ? ' (Defisit)' : ''}
                                                </span>
                                            </div>
                                        </div>

                                        {rec.approval_notes && (
                                            <div className="p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800">
                                                <span className="font-bold text-slate-900">Catatan Direksi: </span>
                                                <span className="line-clamp-2">{rec.approval_notes}</span>
                                            </div>
                                        )}

                                        <div
                                            className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <Link
                                                href={route('direksi.show', rec.id)}
                                                className="flex-1 min-h-[44px] px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                                            >
                                                <Eye className="w-4 h-4" /> Detail
                                            </Link>
                                            {canApproveRow(rec) && (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() =>
                                                            promptDireksiDecision(rec, 'approve', decisionCallbacks)
                                                        }
                                                        className="min-h-[44px] px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                                                    >
                                                        ACC
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() =>
                                                            promptDireksiDecision(rec, 'revise', decisionCallbacks)
                                                        }
                                                        className="min-h-[44px] px-3 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                                                    >
                                                        Revisi
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() =>
                                                            promptDireksiDecision(rec, 'reject', decisionCallbacks)
                                                        }
                                                        className="min-h-[44px] px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                                                    >
                                                        Tolak
                                                    </button>
                                                </>
                                            )}
                                            {canEditRow(rec) && !canApproveRow(rec) && (
                                                <Link
                                                    href={route('direksi.edit', rec.id)}
                                                    className="min-h-[44px] px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                                                >
                                                    <Edit className="w-4 h-4" />
                                                    <span>{rec.status === 'revision' ? 'Perbaiki' : 'Edit'}</span>
                                                </Link>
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
                            <EmptyDireksiState hasActiveFilters={hasActiveFilters} onReset={handleResetFilters} />
                        )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                                <tr>
                                    <th className="px-4 py-3">No. & Tgl Anggaran</th>
                                    <th className="px-4 py-3">Perusahaan / PT</th>
                                    {isSuperAdmin && <th className="px-4 py-3">Pengaju</th>}
                                    <th className="px-4 py-3">Rincian Seksi</th>
                                    <th className="px-4 py-3 text-right">Grand Total</th>
                                    <th className="px-4 py-3 text-right">Sisa Saldo</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {rows.length > 0 ? (
                                    rows.map((rec) => {
                                        const statusMeta = getDireksiStatusMeta(rec.status);
                                        const filledSections = getDireksiSectionCounts(rec).filter((s) => s.count > 0);
                                        const isDeficit = Number(rec.remaining_balance) < 0;
                                        const isBusy = busyId === rec.id;

                                        return (
                                            <tr
                                                key={rec.id}
                                                onClick={(e) => {
                                                    if (!e.target.closest('a') && !e.target.closest('button')) {
                                                        router.get(route('direksi.show', rec.id));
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
                                                <td className="px-4 py-3 text-slate-800 font-medium max-w-[190px]">
                                                    <div className="truncate" title={rec.company_name}>
                                                        {rec.company_name}
                                                    </div>
                                                    {rec.notes && (
                                                        <p className="text-xs text-slate-600 truncate mt-0.5" title={rec.notes}>
                                                            {rec.notes}
                                                        </p>
                                                    )}
                                                </td>
                                                {isSuperAdmin && (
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
                                                                    {rec.division?.name || 'Staf'}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                )}
                                                <td className="px-4 py-3 min-w-[180px]">
                                                    <div className="flex flex-wrap gap-1">
                                                        {filledSections.map((sec) => (
                                                            <span
                                                                key={sec.code}
                                                                className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 rounded text-[11px] font-medium tabular-nums whitespace-nowrap"
                                                            >
                                                                {sec.code} {sec.name} ({sec.count})
                                                            </span>
                                                        ))}
                                                    </div>
                                                    {rec.approval_notes && (
                                                        <p
                                                            className="text-xs text-slate-700 mt-1 line-clamp-1"
                                                            title={rec.approval_notes}
                                                        >
                                                            <span className="font-semibold text-slate-900">Catatan:</span>{' '}
                                                            {rec.approval_notes}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                    {formatRupiah(rec.grand_total)}
                                                </td>
                                                <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                                                    <div
                                                        className={`font-semibold text-xs ${
                                                            isDeficit ? 'text-red-700' : 'text-emerald-700'
                                                        }`}
                                                    >
                                                        {formatRupiah(rec.remaining_balance)}
                                                    </div>
                                                    <div className="text-[11px] text-slate-600">
                                                        {isDeficit ? 'Defisit' : 'Cukup'}
                                                    </div>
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
                                                        {canApproveRow(rec) && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    disabled={isBusy}
                                                                    onClick={() =>
                                                                        promptDireksiDecision(
                                                                            rec,
                                                                            'approve',
                                                                            decisionCallbacks
                                                                        )
                                                                    }
                                                                    className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors disabled:opacity-50"
                                                                >
                                                                    ACC
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={isBusy}
                                                                    onClick={() =>
                                                                        promptDireksiDecision(
                                                                            rec,
                                                                            'revise',
                                                                            decisionCallbacks
                                                                        )
                                                                    }
                                                                    className="px-2.5 py-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors disabled:opacity-50"
                                                                >
                                                                    Revisi
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={isBusy}
                                                                    onClick={() =>
                                                                        promptDireksiDecision(
                                                                            rec,
                                                                            'reject',
                                                                            decisionCallbacks
                                                                        )
                                                                    }
                                                                    className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors disabled:opacity-50"
                                                                >
                                                                    Tolak
                                                                </button>
                                                            </>
                                                        )}
                                                        <Link
                                                            href={route('direksi.show', rec.id)}
                                                            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg inline-flex items-center gap-1 transition-colors"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" /> Detail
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
                                                        {canEditRow(rec) && (
                                                            <Link
                                                                href={route('direksi.edit', rec.id)}
                                                                title={rec.status === 'revision' ? 'Perbaiki Pengajuan' : 'Edit Pengajuan'}
                                                                aria-label={rec.status === 'revision' ? 'Perbaiki Pengajuan' : 'Edit Pengajuan'}
                                                                className="p-1.5 text-blue-700 hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
                                                            >
                                                                <Edit className="w-4 h-4" />
                                                            </Link>
                                                        )}
                                                        {canEditRow(rec) && (
                                                            <button
                                                                type="button"
                                                                disabled={isBusy}
                                                                onClick={() => promptDeleteDireksi(rec, decisionCallbacks)}
                                                                title="Hapus Pengajuan"
                                                                aria-label="Hapus Pengajuan"
                                                                className="p-1.5 text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg cursor-pointer transition-colors disabled:opacity-50"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={isSuperAdmin ? 8 : 7} className="p-6">
                                            <EmptyDireksiState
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

function EmptyDireksiState({ hasActiveFilters, onReset }) {
    return (
        <div className="py-10 px-4 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl space-y-2.5">
            <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-slate-700 inline-flex items-center justify-center mx-auto">
                <Landmark className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-slate-900">
                {hasActiveFilters
                    ? 'Tidak ada pengajuan yang cocok dengan filter'
                    : 'Belum ada pengajuan Direksi pada tab ini'}
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
                {hasActiveFilters
                    ? 'Ubah kata kunci pencarian, pilihan PT, atau bulan anggaran untuk menampilkan data lainnya.'
                    : 'Mulai dengan membuat pengajuan kebutuhan anggaran baru untuk ditinjau Direksi.'}
            </p>
            <div className="pt-1">
                {hasActiveFilters ? (
                    <button
                        type="button"
                        onClick={onReset}
                        className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                    >
                        Reset Filter
                    </button>
                ) : (
                    <Link
                        href={route('direksi.create')}
                        className="min-h-[44px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                    >
                        <Plus className="w-4 h-4" /> Buat Pengajuan
                    </Link>
                )}
            </div>
        </div>
    );
}
