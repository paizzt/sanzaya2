import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import Swal from 'sweetalert2';
import ExportDropdown from '@/Components/ExportDropdown';
import {
    computeDireksiRecordMetrics,
    formatQty,
    formatRupiah,
    getDireksiStatusMeta,
    getLogActionMeta,
    itemIsApproved,
} from '@/Utils/direksiFormat';
import { promptDeleteDireksi } from '@/Utils/direksiActions';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Edit, FileText, Trash2 } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

function normalizeRows(rec) {
    const status = String(rec?.status || 'pending');
    return {
        ...rec,
        trading_cash_items: (Array.isArray(rec?.trading_cash_items) ? rec.trading_cash_items : []).map(
            (r) => ({ ...r, approved: itemIsApproved(r, status) })
        ),
        supplier_debt_items: (Array.isArray(rec?.supplier_debt_items) ? rec.supplier_debt_items : []).map(
            (r) => ({ ...r, approved: itemIsApproved(r, status) })
        ),
        expedition_debt_items: (
            Array.isArray(rec?.expedition_debt_items) ? rec.expedition_debt_items : []
        ).map((r) => ({ ...r, approved: itemIsApproved(r, status) })),
        operational_groups: (Array.isArray(rec?.operational_groups) ? rec.operational_groups : []).map(
            (g) => ({
                ...g,
                items: (Array.isArray(g?.items) ? g.items : []).map((r) => ({
                    ...r,
                    approved: itemIsApproved(r, status),
                })),
            })
        ),
        cn_items: (Array.isArray(rec?.cn_items) ? rec.cn_items : []).map((r) => ({
            ...r,
            approved: itemIsApproved(r, status),
        })),
        pabrikan_items: (Array.isArray(rec?.pabrikan_items) ? rec.pabrikan_items : []).map((r) => ({
            ...r,
            approved: itemIsApproved(r, status),
        })),
    };
}

function applyOptimisticItem(prev, section, index, groupIndex, approved) {
    const next = normalizeRows(prev);
    if (section === 'trading_cash' && next.trading_cash_items[index]) {
        next.trading_cash_items[index] = { ...next.trading_cash_items[index], approved };
    } else if (section === 'supplier_debt' && next.supplier_debt_items[index]) {
        next.supplier_debt_items[index] = { ...next.supplier_debt_items[index], approved };
    } else if (section === 'expedition_debt' && next.expedition_debt_items[index]) {
        next.expedition_debt_items[index] = { ...next.expedition_debt_items[index], approved };
    } else if (section === 'cn' && next.cn_items[index]) {
        next.cn_items[index] = { ...next.cn_items[index], approved };
    } else if (section === 'pabrikan' && next.pabrikan_items[index]) {
        next.pabrikan_items[index] = { ...next.pabrikan_items[index], approved };
    } else if (
        section === 'operational' &&
        next.operational_groups[groupIndex]?.items?.[index]
    ) {
        next.operational_groups[groupIndex].items[index] = {
            ...next.operational_groups[groupIndex].items[index],
            approved,
        };
    }
    const metrics = computeDireksiRecordMetrics(next);
    next.status = metrics.derived_status;
    next.metrics = metrics;
    return next;
}

function applyOptimisticSection(prev, section, approved) {
    const next = normalizeRows(prev);
    if (section === 'all' || section === 'trading_cash') {
        next.trading_cash_items = next.trading_cash_items.map((r) => ({ ...r, approved }));
    }
    if (section === 'all' || section === 'supplier_debt') {
        next.supplier_debt_items = next.supplier_debt_items.map((r) => ({ ...r, approved }));
    }
    if (section === 'all' || section === 'expedition_debt') {
        next.expedition_debt_items = next.expedition_debt_items.map((r) => ({ ...r, approved }));
    }
    if (section === 'all' || section === 'operational') {
        next.operational_groups = next.operational_groups.map((g) => ({
            ...g,
            items: g.items.map((r) => ({ ...r, approved })),
        }));
    }
    if (section === 'all' || section === 'cn') {
        next.cn_items = next.cn_items.map((r) => ({ ...r, approved }));
    }
    if (section === 'all' || section === 'pabrikan') {
        next.pabrikan_items = next.pabrikan_items.map((r) => ({ ...r, approved }));
    }
    const metrics = computeDireksiRecordMetrics(next);
    next.status = metrics.derived_status;
    next.metrics = metrics;
    return next;
}

function ApprovalSwitch({ checked, disabled = false, onChange, label }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className="min-h-[44px] px-1.5 inline-flex items-center justify-center gap-2 rounded-lg cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 disabled:opacity-60 disabled:cursor-wait"
        >
            <span
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 ${
                    checked
                        ? 'bg-emerald-700 border-emerald-800'
                        : 'bg-slate-300 border-slate-500'
                }`}
            >
                <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                        checked ? 'translate-x-5' : 'translate-x-1'
                    }`}
                />
            </span>
            <span
                className={`text-xs w-7 text-left tabular-nums ${
                    checked ? 'font-bold text-emerald-700' : 'font-semibold text-slate-700'
                }`}
            >
                {checked ? 'ON' : 'OFF'}
            </span>
        </button>
    );
}

function ReadOnlyItemBadge({ approved }) {
    return (
        <span
            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                approved ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-800'
            }`}
        >
            {approved ? 'ON' : 'OFF'}
        </span>
    );
}

function shortStatusLabel(status) {
    if (status === 'approved') return 'Disetujui';
    if (status === 'partial') return 'Sebagian';
    return 'Belum';
}

export default function Show({
    auth,
    direksiRequest,
    viewMode = 'pengajuan',
    canToggleApproval = false,
    canEdit = false,
    canDelete = false,
}) {
    const currentAuth = auth || usePage().props.auth;
    const isRiwayat = viewMode === 'riwayat';
    const backRoute = isRiwayat ? route('direksi.riwayat') : route('direksi.pengajuan');

    const [record, setRecord] = useState(() => normalizeRows(direksiRequest));
    const [savingCount, setSavingCount] = useState(0);
    const [lastSavedAt, setLastSavedAt] = useState(null);
    const [showLogs, setShowLogs] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const queueRef = useRef(Promise.resolve());
    const inFlightRef = useRef(0);

    useEffect(() => {
        setRecord(normalizeRows(direksiRequest));
    }, [direksiRequest]);

    const canDownloadPdf =
        currentAuth?.can_download_pdf !== undefined
            ? Boolean(currentAuth.can_download_pdf)
            : currentAuth?.active_feature_names
              ? currentAuth.active_feature_names.some(
                    (n) => typeof n === 'string' && n.toLowerCase().trim() === 'unduh pdf'
                )
              : true;

    const metrics = useMemo(() => computeDireksiRecordMetrics(record), [record]);
    const sec = metrics.sections;
    const statusMeta = getDireksiStatusMeta(metrics.derived_status);
    const isDeficit = metrics.approved_remaining_balance < 0;
    const allItemsOn = metrics.total_items > 0 && metrics.approved_items === metrics.total_items;

    const tradingCash = record.trading_cash_items || [];
    const supplierDebts = record.supplier_debt_items || [];
    const expeditionDebts = record.expedition_debt_items || [];
    const operationalGroups = record.operational_groups || [];
    const cnItems = record.cn_items || [];
    const pabrikanItems = record.pabrikan_items || [];

    const activeSectionNav = [
        { id: 'sec-01', code: '01', label: 'Trading Cash', stats: sec.trading_cash },
        { id: 'sec-02', code: '02', label: 'Penyedia', stats: sec.supplier_debt },
        { id: 'sec-03', code: '03', label: 'Ekspedisi', stats: sec.expedition_debt },
        { id: 'sec-04', code: '04', label: 'Operasional', stats: sec.operational },
        { id: 'sec-05', code: '05', label: 'CN', stats: sec.cn },
        { id: 'sec-06', code: '06', label: 'Pabrikan', stats: sec.pabrikan },
    ].filter((s) => s.stats.total > 0);

    const approvalLogs = useMemo(() => {
        const list = Array.isArray(record.approval_logs) ? record.approval_logs : [];
        return [...list].reverse();
    }, [record.approval_logs]);

    const enqueueMutation = (requestFn, optimisticUpdater) => {
        if (!canToggleApproval) return;
        setRecord((prev) => optimisticUpdater(prev));
        inFlightRef.current += 1;
        setSavingCount(inFlightRef.current);

        queueRef.current = queueRef.current
            .then(async () => {
                const res = await requestFn();
                inFlightRef.current = Math.max(0, inFlightRef.current - 1);
                setSavingCount(inFlightRef.current);
                if (inFlightRef.current === 0 && res?.data?.direksiRequest) {
                    setRecord(normalizeRows(res.data.direksiRequest));
                }
                setLastSavedAt(dayjs().format('HH:mm'));
            })
            .catch((err) => {
                inFlightRef.current = Math.max(0, inFlightRef.current - 1);
                setSavingCount(inFlightRef.current);
                const msg =
                    err?.response?.data?.message || 'Gagal menyimpan perubahan persetujuan.';
                Swal.fire({ icon: 'error', title: 'Gagal', text: msg });
                router.reload({ only: ['direksiRequest'], preserveScroll: true });
            });
    };

    const handleToggleItem = (section, index, approved, groupIndex = null) => {
        const payload = { section, index, approved };
        if (groupIndex !== null) {
            payload.group_index = groupIndex;
        }
        enqueueMutation(
            () => axios.post(route('direksi.riwayat.toggle-item', record.id), payload),
            (prev) => applyOptimisticItem(prev, section, index, groupIndex, approved)
        );
    };

    const handleToggleSection = (section, approved) => {
        enqueueMutation(
            () =>
                axios.post(route('direksi.riwayat.toggle-all', record.id), {
                    section,
                    approved,
                }),
            (prev) => applyOptimisticSection(prev, section, approved)
        );
    };

    const allowModify = canEdit && metrics.approved_items === 0;
    const allowDelete = canDelete && metrics.approved_items === 0;

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={
                <h2 className="font-semibold text-lg sm:text-xl text-slate-900 leading-tight truncate">
                    {record.company_name}
                </h2>
            }
        >
            <Head title={`${record.company_name} - Direksi`} />

            <div className="w-full py-2 space-y-4 pb-28">
                {/* Compact Header Card */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                            <Link
                                href={backRoute}
                                aria-label="Kembali"
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-base sm:text-xl font-bold text-slate-900 leading-snug">
                                        {record.company_name}
                                    </h1>
                                    <span
                                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${statusMeta.badgeClass}`}
                                    >
                                        {shortStatusLabel(metrics.derived_status)}
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm text-slate-600 mt-1 tabular-nums">
                                    {record.budget_date
                                        ? dayjs(record.budget_date).format('DD MMM YYYY')
                                        : '-'}
                                    {' · '}
                                    {record.requester?.name || '-'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            {allowModify && (
                                <Link
                                    href={route('direksi.edit', record.id)}
                                    aria-label="Edit"
                                    className="min-h-[44px] px-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                                >
                                    <Edit className="w-4 h-4 text-blue-700" />
                                    <span className="hidden sm:inline">Edit</span>
                                </Link>
                            )}
                            {canDownloadPdf && (
                                <ExportDropdown
                                    pdfRoute={route('direksi.pdf', record.id)}
                                    defaultOrientation="landscape"
                                    trigger={
                                        <button
                                            type="button"
                                            aria-label="Cetak PDF"
                                            className="min-h-[44px] px-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <FileText className="w-4 h-4 text-red-700" />
                                            <span className="hidden sm:inline">PDF</span>
                                        </button>
                                    }
                                />
                            )}
                            {allowDelete && (
                                <button
                                    type="button"
                                    disabled={deleting}
                                    aria-label="Hapus"
                                    onClick={() =>
                                        promptDeleteDireksi(record, {
                                            onStart: () => setDeleting(true),
                                            onFinish: () => setDeleting(false),
                                        })
                                    }
                                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    {record.notes && (
                        <p className="text-xs sm:text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 whitespace-pre-line">
                            {record.notes}
                        </p>
                    )}

                    {/* Clean Compact Totals (untruncated on mobile & full-width on desktop) */}
                    <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-6 flex-1 tabular-nums">
                            <div className="flex items-center justify-between sm:block gap-2">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">Saldo</span>
                                <span className="text-sm sm:text-base font-bold text-slate-900 sm:block">
                                    {formatRupiah(metrics.current_balance)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between sm:block gap-2">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    Diajukan
                                </span>
                                <span className="text-sm sm:text-base font-bold text-slate-800 sm:block">
                                    {formatRupiah(metrics.submitted_grand_total)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between sm:block gap-2">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    Sisa Saldo
                                </span>
                                <span
                                    className={`text-sm sm:text-base font-bold sm:block ${
                                        isDeficit ? 'text-red-700' : 'text-emerald-700'
                                    }`}
                                >
                                    {formatRupiah(metrics.approved_remaining_balance)}
                                </span>
                            </div>
                        </div>
                        {canToggleApproval && metrics.total_items > 0 && (
                            <button
                                type="button"
                                onClick={() => handleToggleSection('all', !allItemsOn)}
                                className={`w-full sm:w-auto min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                    allItemsOn
                                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300'
                                        : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                }`}
                            >
                                {allItemsOn ? 'OFF Semua' : 'ON Semua'}
                            </button>
                        )}
                    </div>
                </div>

                {!isRiwayat && metrics.approved_items > 0 && (
                    <div className="bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-800 tabular-nums">
                        Terkunci ({metrics.approved_items} item sudah ON)
                    </div>
                )}

                {/* Quick-Jump Pills (2-column grid on mobile so zero horizontal scroll) */}
                {activeSectionNav.length >= 2 && (
                    <nav
                        aria-label="Navigasi seksi"
                        className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2"
                    >
                        {activeSectionNav.map((item) => (
                            <a
                                key={item.id}
                                href={`#${item.id}`}
                                className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-600 text-xs font-semibold text-slate-800 inline-flex items-center justify-between sm:justify-start gap-2 tabular-nums transition-colors"
                            >
                                <span className="truncate">{item.label}</span>
                                <span className="text-slate-600 shrink-0">
                                    {item.stats.approved}/{item.stats.total}
                                </span>
                            </a>
                        ))}
                    </nav>
                )}

                {/* 01 TRADING CASH (hidden when empty) */}
                {tradingCash.length > 0 && (
                    <section
                        id="sec-01"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="01"
                            title="Trading Cash"
                            stats={sec.trading_cash}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('trading_cash', val)}
                        />
                        <div className="hidden lg:block overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5">Produk & Outlet</th>
                                        <th className="px-3 py-2.5">Tgl</th>
                                        <th className="px-3 py-2.5 text-right">Qty</th>
                                        <th className="px-3 py-2.5">Penyedia</th>
                                        <th className="px-3 py-2.5 text-right">Total</th>
                                        <th className="px-4 py-2.5 text-center w-28">
                                            {canToggleApproval ? 'ACC' : 'Status'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {tradingCash.map((row, i) => {
                                        const isOn = Boolean(row.approved);
                                        return (
                                            <tr key={i} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-900">
                                                        {row.nama_produk || '-'}
                                                    </div>
                                                    {row.nama_outlet && (
                                                        <div className="text-xs text-slate-600 mt-0.5">
                                                            {row.nama_outlet}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                                                    {row.tanggal_pengajuan
                                                        ? dayjs(row.tanggal_pengajuan).format('DD MMM YYYY')
                                                        : '-'}
                                                </td>
                                                <td className="px-3 py-3 text-right text-xs text-slate-800 whitespace-nowrap tabular-nums">
                                                    {formatQty(row.qty)} {row.satuan || ''}
                                                </td>
                                                <td className="px-3 py-3 text-xs text-slate-800">
                                                    {row.penyedia || '-'}
                                                </td>
                                                <td
                                                    className={`px-3 py-3 text-right whitespace-nowrap tabular-nums ${
                                                        isOn
                                                            ? 'font-bold text-slate-900'
                                                            : 'text-slate-600 line-through'
                                                    }`}
                                                >
                                                    {formatRupiah(row.total_pengajuan)}
                                                </td>
                                                <td className="px-4 py-1 text-center">
                                                    {canToggleApproval ? (
                                                        <ApprovalSwitch
                                                            checked={isOn}
                                                            label={`Approve ${row.nama_produk || `Trading Cash ${i + 1}`}`}
                                                            onChange={(val) =>
                                                                handleToggleItem('trading_cash', i, val)
                                                            }
                                                        />
                                                    ) : (
                                                        <ReadOnlyItemBadge approved={isOn} />
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="block lg:hidden divide-y divide-slate-200">
                            {tradingCash.map((row, i) => {
                                const isOn = Boolean(row.approved);
                                return (
                                    <div key={i} className={`p-4 flex items-center justify-between gap-3 ${isOn ? 'bg-white' : 'bg-slate-50'}`}>
                                        <div className="min-w-0 space-y-0.5">
                                            <p className="text-sm font-bold text-slate-900 leading-snug">
                                                {row.nama_produk || '-'}
                                            </p>
                                            <p className="text-xs text-slate-600">
                                                {[row.nama_outlet, row.penyedia, `${formatQty(row.qty)} ${row.satuan || ''}`.trim()]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            </p>
                                            <p
                                                className={`text-sm tabular-nums pt-0.5 ${
                                                    isOn
                                                        ? 'font-bold text-slate-900'
                                                        : 'text-slate-600 line-through'
                                                }`}
                                            >
                                                {formatRupiah(row.total_pengajuan)}
                                            </p>
                                        </div>
                                        <div className="shrink-0">
                                            {canToggleApproval ? (
                                                <ApprovalSwitch
                                                    checked={isOn}
                                                    label={`Approve ${row.nama_produk || `Trading Cash ${i + 1}`}`}
                                                    onChange={(val) =>
                                                        handleToggleItem('trading_cash', i, val)
                                                    }
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge approved={isOn} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 02 HUTANG PENYEDIA */}
                {supplierDebts.length > 0 && (
                    <section
                        id="sec-02"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="02"
                            title="Hutang Penyedia"
                            stats={sec.supplier_debt}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('supplier_debt', val)}
                        />
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5">Penyedia</th>
                                        <th className="px-3 py-2.5 text-right">Total Hutang</th>
                                        <th className="px-3 py-2.5 text-right">Realisasi</th>
                                        <th className="px-4 py-2.5 text-center w-28">
                                            {canToggleApproval ? 'ACC' : 'Status'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {supplierDebts.map((row, i) => {
                                        const isOn = Boolean(row.approved);
                                        return (
                                            <tr key={i} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-900">
                                                        {row.nama_penyedia || '-'}
                                                    </div>
                                                    {row.keterangan && (
                                                        <div className="text-xs text-slate-600 mt-0.5">
                                                            {row.keterangan}
                                                        </div>
                                                    )}
                                                </td>
                                                <td
                                                    className={`px-3 py-3 text-right text-xs whitespace-nowrap tabular-nums ${
                                                        isOn ? 'text-slate-700' : 'text-slate-600 line-through'
                                                    }`}
                                                >
                                                    {formatRupiah(row.total_hutang)}
                                                </td>
                                                <td
                                                    className={`px-3 py-3 text-right whitespace-nowrap tabular-nums ${
                                                        isOn
                                                            ? 'font-bold text-slate-900'
                                                            : 'text-slate-600 line-through'
                                                    }`}
                                                >
                                                    {formatRupiah(row.rencana_realisasi)}
                                                </td>
                                                <td className="px-4 py-1 text-center">
                                                    {canToggleApproval ? (
                                                        <ApprovalSwitch
                                                            checked={isOn}
                                                            label={`Approve ${row.nama_penyedia || `Penyedia ${i + 1}`}`}
                                                            onChange={(val) =>
                                                                handleToggleItem('supplier_debt', i, val)
                                                            }
                                                        />
                                                    ) : (
                                                        <ReadOnlyItemBadge approved={isOn} />
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="block md:hidden divide-y divide-slate-200">
                            {supplierDebts.map((row, i) => {
                                const isOn = Boolean(row.approved);
                                return (
                                    <div key={i} className={`p-4 flex items-center justify-between gap-3 ${isOn ? 'bg-white' : 'bg-slate-50'}`}>
                                        <div className="min-w-0 space-y-0.5">
                                            <p className="text-sm font-bold text-slate-900">
                                                {row.nama_penyedia || '-'}
                                            </p>
                                            <p className="text-xs text-slate-600 tabular-nums">
                                                Hutang {formatRupiah(row.total_hutang)}
                                                {row.keterangan ? ` · ${row.keterangan}` : ''}
                                            </p>
                                            <p
                                                className={`text-sm tabular-nums pt-0.5 ${
                                                    isOn
                                                        ? 'font-bold text-slate-900'
                                                        : 'text-slate-600 line-through'
                                                }`}
                                            >
                                                {formatRupiah(row.rencana_realisasi)}
                                            </p>
                                        </div>
                                        <div className="shrink-0">
                                            {canToggleApproval ? (
                                                <ApprovalSwitch
                                                    checked={isOn}
                                                    label={`Approve ${row.nama_penyedia || `Penyedia ${i + 1}`}`}
                                                    onChange={(val) =>
                                                        handleToggleItem('supplier_debt', i, val)
                                                    }
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge approved={isOn} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 03 HUTANG EKSPEDISI */}
                {expeditionDebts.length > 0 && (
                    <section
                        id="sec-03"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="03"
                            title="Hutang Ekspedisi"
                            stats={sec.expedition_debt}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('expedition_debt', val)}
                        />
                        <div className="divide-y divide-slate-200">
                            {expeditionDebts.map((row, i) => {
                                const isOn = Boolean(row.approved);
                                return (
                                    <div key={i} className={`px-4 py-3 flex items-center justify-between gap-3 ${isOn ? 'bg-white' : 'bg-slate-50'}`}>
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-900">
                                                {row.nama_ekspedisi || '-'}
                                            </p>
                                            <p
                                                className={`text-sm tabular-nums md:hidden mt-0.5 ${
                                                    isOn
                                                        ? 'font-bold text-slate-900'
                                                        : 'text-slate-600 line-through'
                                                }`}
                                            >
                                                {formatRupiah(row.total_hutang)}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-4 shrink-0">
                                            <span
                                                className={`hidden md:inline text-sm tabular-nums whitespace-nowrap ${
                                                    isOn
                                                        ? 'font-bold text-slate-900'
                                                        : 'text-slate-600 line-through'
                                                }`}
                                            >
                                                {formatRupiah(row.total_hutang)}
                                            </span>
                                            {canToggleApproval ? (
                                                <ApprovalSwitch
                                                    checked={isOn}
                                                    label={`Approve ${row.nama_ekspedisi || `Ekspedisi ${i + 1}`}`}
                                                    onChange={(val) =>
                                                        handleToggleItem('expedition_debt', i, val)
                                                    }
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge approved={isOn} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 04 OPERASIONAL */}
                {sec.operational.total > 0 && (
                    <section
                        id="sec-04"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="04"
                            title="Operasional"
                            stats={sec.operational}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('operational', val)}
                        />
                        <div className="divide-y divide-slate-200">
                            {operationalGroups.map((group, gIdx) => (
                                <div key={gIdx}>
                                    <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                                        {group.title || 'OPERASIONAL'}
                                    </div>
                                    <div className="divide-y divide-slate-200">
                                        {(group.items || []).map((row, rIdx) => {
                                            const isOn = Boolean(row.approved);
                                            return (
                                                <div
                                                    key={rIdx}
                                                    className={`px-4 py-3 flex items-center justify-between gap-3 ${
                                                        isOn ? 'bg-white' : 'bg-slate-50'
                                                    }`}
                                                >
                                                    <div className="min-w-0 space-y-0.5">
                                                        <p className="text-sm font-semibold text-slate-900">
                                                            {row.keterangan || '-'}
                                                        </p>
                                                        {row.keterangan_tambahan && (
                                                            <p className="text-xs text-slate-600">
                                                                {row.keterangan_tambahan}
                                                            </p>
                                                        )}
                                                        <p
                                                            className={`text-sm tabular-nums md:hidden pt-0.5 ${
                                                                isOn
                                                                    ? 'font-bold text-slate-900'
                                                                    : 'text-slate-600 line-through'
                                                            }`}
                                                        >
                                                            {formatRupiah(row.nominal)}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-4 shrink-0">
                                                        <span
                                                            className={`hidden md:inline text-sm tabular-nums whitespace-nowrap ${
                                                                isOn
                                                                    ? 'font-bold text-slate-900'
                                                                    : 'text-slate-600 line-through'
                                                            }`}
                                                        >
                                                            {formatRupiah(row.nominal)}
                                                        </span>
                                                        {canToggleApproval ? (
                                                            <ApprovalSwitch
                                                                checked={isOn}
                                                                label={`Approve ${row.keterangan || `Operasional ${rIdx + 1}`}`}
                                                                onChange={(val) =>
                                                                    handleToggleItem(
                                                                        'operational',
                                                                        rIdx,
                                                                        val,
                                                                        gIdx
                                                                    )
                                                                }
                                                            />
                                                        ) : (
                                                            <ReadOnlyItemBadge approved={isOn} />
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* 05 PENGAJUAN CN */}
                {cnItems.length > 0 && (
                    <section
                        id="sec-05"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="05"
                            title="Pengajuan CN"
                            stats={sec.cn}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('cn', val)}
                        />
                        <div className="hidden lg:block overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5">Tujuan & Keterangan</th>
                                        <th className="px-3 py-2.5">Tgl Bayar</th>
                                        <th className="px-3 py-2.5 text-center">Metode</th>
                                        <th className="px-3 py-2.5 text-right">Nilai Inv</th>
                                        <th className="px-3 py-2.5 text-right">Nilai CN</th>
                                        <th className="px-4 py-2.5 text-center w-28">
                                            {canToggleApproval ? 'ACC' : 'Status'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {cnItems.map((row, i) => {
                                        const isOn = Boolean(row.approved);
                                        const method = row.metode_bayar === 'CASH' ? 'CASH' : 'TF';
                                        return (
                                            <tr key={i} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-900">
                                                        {row.nama_tujuan || '-'}
                                                    </div>
                                                    {row.keterangan && (
                                                        <div className="text-xs text-slate-600 mt-0.5 whitespace-pre-line">
                                                            {row.keterangan}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                                                    {row.tanggal_bayar
                                                        ? dayjs(row.tanggal_bayar).format('DD MMM YYYY')
                                                        : '-'}
                                                </td>
                                                <td className="px-3 py-3 text-center">
                                                    <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-800">
                                                        {method}
                                                    </span>
                                                </td>
                                                <td
                                                    className={`px-3 py-3 text-right text-xs whitespace-nowrap tabular-nums ${
                                                        isOn ? 'text-slate-700' : 'text-slate-600 line-through'
                                                    }`}
                                                >
                                                    {formatRupiah(row.nilai_inv)}
                                                </td>
                                                <td
                                                    className={`px-3 py-3 text-right whitespace-nowrap tabular-nums ${
                                                        isOn
                                                            ? 'font-bold text-slate-900'
                                                            : 'text-slate-600 line-through'
                                                    }`}
                                                >
                                                    {formatRupiah(row.nilai_cn)}
                                                </td>
                                                <td className="px-4 py-1 text-center">
                                                    {canToggleApproval ? (
                                                        <ApprovalSwitch
                                                            checked={isOn}
                                                            label={`Approve CN ${row.nama_tujuan || i + 1}`}
                                                            onChange={(val) => handleToggleItem('cn', i, val)}
                                                        />
                                                    ) : (
                                                        <ReadOnlyItemBadge approved={isOn} />
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="block lg:hidden divide-y divide-slate-200">
                            {cnItems.map((row, i) => {
                                const isOn = Boolean(row.approved);
                                const method = row.metode_bayar === 'CASH' ? 'CASH' : 'TF';
                                return (
                                    <div key={i} className={`p-4 flex items-center justify-between gap-3 ${isOn ? 'bg-white' : 'bg-slate-50'}`}>
                                        <div className="min-w-0 space-y-0.5">
                                            <p className="text-sm font-bold text-slate-900">
                                                {row.nama_tujuan || '-'}
                                            </p>
                                            <p className="text-xs text-slate-600 tabular-nums">
                                                {method}
                                                {row.tanggal_bayar
                                                    ? ` · ${dayjs(row.tanggal_bayar).format('DD MMM YYYY')}`
                                                    : ''}
                                                {` · Inv ${formatRupiah(row.nilai_inv)}`}
                                            </p>
                                            {row.keterangan && (
                                                <p className="text-xs text-slate-700 whitespace-pre-line">
                                                    {row.keterangan}
                                                </p>
                                            )}
                                            <p
                                                className={`text-sm tabular-nums pt-0.5 ${
                                                    isOn
                                                        ? 'font-bold text-slate-900'
                                                        : 'text-slate-600 line-through'
                                                }`}
                                            >
                                                {formatRupiah(row.nilai_cn)}
                                            </p>
                                        </div>
                                        <div className="shrink-0">
                                            {canToggleApproval ? (
                                                <ApprovalSwitch
                                                    checked={isOn}
                                                    label={`Approve CN ${row.nama_tujuan || i + 1}`}
                                                    onChange={(val) => handleToggleItem('cn', i, val)}
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge approved={isOn} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 06 PENGELUARAN PABRIKAN */}
                {pabrikanItems.length > 0 && (
                    <section
                        id="sec-06"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="06"
                            title="Pengeluaran Pabrikan"
                            stats={sec.pabrikan}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('pabrikan', val)}
                        />
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5">Penyedia</th>
                                        <th className="px-3 py-2.5 text-right">DP</th>
                                        <th className="px-3 py-2.5 text-right">Pelunasan</th>
                                        <th className="px-4 py-2.5 text-center w-28">
                                            {canToggleApproval ? 'ACC' : 'Status'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {pabrikanItems.map((row, i) => {
                                        const isOn = Boolean(row.approved);
                                        return (
                                            <tr key={i} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-900">
                                                        {row.penyedia || '-'}
                                                    </div>
                                                    {row.keterangan && (
                                                        <div className="text-xs text-slate-600 mt-0.5">
                                                            {row.keterangan}
                                                        </div>
                                                    )}
                                                </td>
                                                <td
                                                    className={`px-3 py-3 text-right whitespace-nowrap tabular-nums ${
                                                        isOn
                                                            ? 'font-semibold text-slate-900'
                                                            : 'text-slate-600 line-through'
                                                    }`}
                                                >
                                                    {formatRupiah(row.dp)}
                                                </td>
                                                <td
                                                    className={`px-3 py-3 text-right whitespace-nowrap tabular-nums ${
                                                        isOn
                                                            ? 'font-bold text-slate-900'
                                                            : 'text-slate-600 line-through'
                                                    }`}
                                                >
                                                    {formatRupiah(row.pelunasan)}
                                                </td>
                                                <td className="px-4 py-1 text-center">
                                                    {canToggleApproval ? (
                                                        <ApprovalSwitch
                                                            checked={isOn}
                                                            label={`Approve Pabrikan ${row.penyedia || i + 1}`}
                                                            onChange={(val) =>
                                                                handleToggleItem('pabrikan', i, val)
                                                            }
                                                        />
                                                    ) : (
                                                        <ReadOnlyItemBadge approved={isOn} />
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="block md:hidden divide-y divide-slate-200">
                            {pabrikanItems.map((row, i) => {
                                const isOn = Boolean(row.approved);
                                const dpNum = Number(row.dp) || 0;
                                const pelNum = Number(row.pelunasan) || 0;
                                return (
                                    <div key={i} className={`p-4 flex items-center justify-between gap-3 ${isOn ? 'bg-white' : 'bg-slate-50'}`}>
                                        <div className="min-w-0 space-y-0.5">
                                            <p className="text-sm font-bold text-slate-900">
                                                {row.penyedia || '-'}
                                            </p>
                                            <p className="text-xs text-slate-600 tabular-nums">
                                                DP {formatRupiah(dpNum)} · Pelunasan {formatRupiah(pelNum)}
                                            </p>
                                            {row.keterangan && (
                                                <p className="text-xs text-slate-700">{row.keterangan}</p>
                                            )}
                                            <p
                                                className={`text-sm tabular-nums pt-0.5 ${
                                                    isOn
                                                        ? 'font-bold text-slate-900'
                                                        : 'text-slate-600 line-through'
                                                }`}
                                            >
                                                {formatRupiah(dpNum + pelNum)}
                                            </p>
                                        </div>
                                        <div className="shrink-0">
                                            {canToggleApproval ? (
                                                <ApprovalSwitch
                                                    checked={isOn}
                                                    label={`Approve Pabrikan ${row.penyedia || i + 1}`}
                                                    onChange={(val) =>
                                                        handleToggleItem('pabrikan', i, val)
                                                    }
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge approved={isOn} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Collapsible Activity Log (1 tap when needed) */}
                {approvalLogs.length > 0 && (
                    <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setShowLogs((v) => !v)}
                            aria-expanded={showLogs}
                            className="w-full min-h-[48px] px-4 sm:px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                        >
                            <span className="text-sm font-bold text-slate-900 tabular-nums">
                                Riwayat Aktivitas ({approvalLogs.length})
                            </span>
                            {showLogs ? (
                                <ChevronUp className="w-4 h-4 text-slate-700" aria-hidden="true" />
                            ) : (
                                <ChevronDown className="w-4 h-4 text-slate-700" aria-hidden="true" />
                            )}
                        </button>
                        {showLogs && (
                            <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-slate-200 space-y-3 max-h-80 overflow-y-auto">
                                {approvalLogs.map((log, idx) => {
                                    const meta = getLogActionMeta(log.action);
                                    return (
                                        <div key={idx} className="text-xs space-y-1 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${meta.badgeClass}`}>
                                                    {meta.label}
                                                </span>
                                                <span className="font-semibold text-slate-900">
                                                    {log.actor_name || '-'}
                                                </span>
                                                <span className="text-slate-600 tabular-nums">
                                                    {log.acted_at
                                                        ? dayjs(log.acted_at).format('DD MMM, HH:mm')
                                                        : '-'}
                                                </span>
                                            </div>
                                            {log.notes && (
                                                <p className="text-slate-700 whitespace-pre-line">{log.notes}</p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}

                {/* Fixed Live Recap Bar (portaled past overflow-x-hidden & above mobile bottom nav) */}
                {typeof document !== 'undefined' &&
                    createPortal(
                        <div className="fixed bottom-[74px] left-3 right-3 lg:bottom-4 lg:left-[288px] lg:right-8 z-40 pointer-events-none">
                            <div className="max-w-7xl mx-auto pointer-events-auto bg-white text-slate-900 rounded-2xl border border-slate-300 shadow-lg ring-1 ring-slate-200 px-3.5 py-2.5 sm:px-5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-4">
                                <div className="min-w-0 tabular-nums">
                                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                                        <span>
                                            ACC ({metrics.approved_items}/{metrics.total_items} ON)
                                        </span>
                                        {canToggleApproval && savingCount > 0 && (
                                            <span role="status" aria-live="polite" className="text-slate-900">
                                                · Menyimpan...
                                            </span>
                                        )}
                                        {canToggleApproval && savingCount === 0 && lastSavedAt && (
                                            <span
                                                role="status"
                                                aria-live="polite"
                                                className="inline-flex items-center gap-0.5 text-emerald-700"
                                            >
                                                <Check className="w-3 h-3" aria-hidden="true" />
                                                {lastSavedAt}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-sm sm:text-xl font-black text-blue-700 whitespace-nowrap">
                                        {formatRupiah(metrics.approved_grand_total)}
                                    </p>
                                </div>
                                <div className="text-right tabular-nums shrink-0">
                                    <span className="block text-[11px] font-semibold text-slate-600">
                                        Sisa Saldo
                                    </span>
                                    <span
                                        className={`text-xs sm:text-base font-bold whitespace-nowrap ${
                                            isDeficit ? 'text-red-700' : 'text-emerald-700'
                                        }`}
                                    >
                                        {formatRupiah(metrics.approved_remaining_balance)}
                                    </span>
                                </div>
                            </div>
                        </div>,
                        document.body
                    )}
            </div>
        </AuthenticatedLayout>
    );
}

function SectionHeader({ code, title, stats, canToggle, onToggleAll }) {
    const allOn = stats.total > 0 && stats.approved === stats.total;
    return (
        <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-700 tabular-nums">{code}</span>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">{title}</h2>
                </div>
                <p className="text-xs font-semibold text-blue-700 tabular-nums mt-0.5">
                    {formatRupiah(stats.approved_amount)}
                    {stats.approved < stats.total && (
                        <span className="text-slate-600 font-normal">
                            {' / '}
                            {formatRupiah(stats.submitted_amount)}
                        </span>
                    )}
                </p>
            </div>
            {canToggle ? (
                <button
                    type="button"
                    onClick={() => onToggleAll(!allOn)}
                    className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        allOn
                            ? 'bg-white hover:bg-slate-200 text-slate-800 border border-slate-300'
                            : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    }`}
                >
                    {allOn ? 'OFF Semua' : 'ON Semua'}
                </button>
            ) : (
                <span className="text-xs font-bold text-slate-700 tabular-nums shrink-0">
                    {stats.approved}/{stats.total} ON
                </span>
            )}
        </div>
    );
}
