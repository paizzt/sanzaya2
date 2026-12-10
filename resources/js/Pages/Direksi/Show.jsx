import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { ArrowLeft, Check, Edit, FileText, Trash2 } from 'lucide-react';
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
            {approved ? 'Disetujui' : 'Belum'}
        </span>
    );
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

    const tradingCash = record.trading_cash_items || [];
    const supplierDebts = record.supplier_debt_items || [];
    const expeditionDebts = record.expedition_debt_items || [];
    const operationalGroups = record.operational_groups || [];
    const cnItems = record.cn_items || [];
    const pabrikanItems = record.pabrikan_items || [];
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
                setLastSavedAt(dayjs().format('HH:mm:ss'));
            })
            .catch((err) => {
                inFlightRef.current = Math.max(0, inFlightRef.current - 1);
                setSavingCount(inFlightRef.current);
                const msg =
                    err?.response?.data?.message ||
                    'Gagal menyimpan perubahan persetujuan item. Data akan dimuat ulang.';
                Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: msg });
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
                <h2 className="font-semibold text-xl text-slate-900 leading-tight">
                    {isRiwayat ? 'Detail & Persetujuan Item' : 'Detail Pengajuan Anggaran'}
                </h2>
            }
        >
            <Head title={`${record.reference_number} - Direksi`} />

            <div className="py-2 space-y-5">
                {/* Top Action Bar */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <Link
                            href={backRoute}
                            aria-label={
                                isRiwayat
                                    ? 'Kembali ke Riwayat Pengajuan'
                                    : 'Kembali ke Pengajuan dan Histori'
                            }
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                                    {record.reference_number}
                                </h1>
                                <span
                                    className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${statusMeta.badgeClass}`}
                                >
                                    {statusMeta.label}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 tabular-nums">
                                    {metrics.approved_items}/{metrics.total_items} ON
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                                {record.company_name} | Tanggal Anggaran:{' '}
                                <span className="font-semibold text-slate-800">
                                    {record.budget_date
                                        ? dayjs(record.budget_date).format('DD MMMM YYYY')
                                        : '-'}
                                </span>
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {canToggleApproval && (savingCount > 0 || lastSavedAt) && (
                            <span
                                role="status"
                                aria-live="polite"
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 tabular-nums"
                            >
                                {savingCount > 0 ? (
                                    <span>Menyimpan...</span>
                                ) : (
                                    <>
                                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                                        <span>Tersimpan {lastSavedAt}</span>
                                    </>
                                )}
                            </span>
                        )}
                        {allowModify && (
                            <Link
                                href={route('direksi.edit', record.id)}
                                className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                                <Edit className="w-4 h-4 text-blue-700" />
                                <span>Edit Pengajuan</span>
                            </Link>
                        )}
                        {canDownloadPdf && (
                            <ExportDropdown
                                pdfRoute={route('direksi.pdf', record.id)}
                                defaultOrientation="landscape"
                                trigger={
                                    <button
                                        type="button"
                                        className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                    >
                                        <FileText className="w-4 h-4" />
                                        <span>Cetak PDF</span>
                                    </button>
                                }
                            />
                        )}
                        {allowDelete && (
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() =>
                                    promptDeleteDireksi(record, {
                                        onStart: () => setDeleting(true),
                                        onFinish: () => setDeleting(false),
                                    })
                                }
                                className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                            >
                                <Trash2 className="w-4 h-4" />
                                <span>Hapus</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Quick Bulk ON/OFF Bar (only in Riwayat Pengajuan mode) */}
                {canToggleApproval && (
                    <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                                Persetujuan Item
                            </p>
                            <p className="text-base font-bold text-white mt-0.5 tabular-nums">
                                {metrics.approved_items} / {metrics.total_items} ON
                            </p>
                        </div>
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                            <button
                                type="button"
                                disabled={metrics.approved_items === metrics.total_items}
                                onClick={() => handleToggleSection('all', true)}
                                className="min-h-[44px] px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                ON Semua
                            </button>
                            <button
                                type="button"
                                disabled={metrics.approved_items === 0}
                                onClick={() => handleToggleSection('all', false)}
                                className="min-h-[44px] px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                OFF Semua
                            </button>
                        </div>
                    </div>
                )}

                {/* Lock Notice for Submitter when >= 1 item is already ON */}
                {!isRiwayat && metrics.approved_items > 0 && (
                    <div className="bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-800 tabular-nums">
                        Terkunci ({metrics.approved_items} item sudah ON)
                    </div>
                )}

                {/* Live 4-Card Financial Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                            Saldo Saat Ini
                        </span>
                        <span className="text-xl font-black text-slate-900 tabular-nums block mt-1">
                            {formatRupiah(metrics.current_balance)}
                        </span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                            Total Diajukan
                        </span>
                        <span className="text-xl font-black text-slate-800 tabular-nums block mt-1">
                            {formatRupiah(metrics.submitted_grand_total)}
                        </span>
                        <span className="text-xs text-slate-600 mt-0.5 block tabular-nums">
                            {metrics.total_items} baris item
                        </span>
                    </div>
                    <div className="bg-white border-2 border-blue-600 rounded-2xl p-4 shadow-sm">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                            Grand Total Disetujui (ON)
                        </span>
                        <span className="text-xl font-black text-blue-700 tabular-nums block mt-1">
                            {formatRupiah(metrics.approved_grand_total)}
                        </span>
                        <span className="text-xs text-slate-600 mt-0.5 block tabular-nums">
                            {metrics.approved_items} dari {metrics.total_items} item aktif
                        </span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                            Sisa Saldo (Setelah ON)
                        </span>
                        <span
                            className={`text-xl font-black tabular-nums block mt-1 ${
                                isDeficit ? 'text-red-700' : 'text-emerald-700'
                            }`}
                        >
                            {formatRupiah(metrics.approved_remaining_balance)}
                        </span>
                        <span className="text-xs text-slate-600 mt-0.5 block tabular-nums">
                            {isDeficit ? 'Defisit' : 'Cukup'}
                        </span>
                    </div>
                </div>

                {/* Metadata Grid */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                    <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Diajukan Oleh
                        </span>
                        <span className="block font-semibold text-slate-900 mt-0.5">
                            {record.requester?.name || '-'}
                        </span>
                    </div>
                    <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Divisi
                        </span>
                        <span className="block font-semibold text-slate-900 mt-0.5">
                            {record.division?.name || '-'}
                        </span>
                    </div>
                    <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Tanggal Input
                        </span>
                        <span className="block font-semibold text-slate-900 mt-0.5">
                            {record.created_at
                                ? dayjs(record.created_at).format('DD MMM YYYY, HH:mm')
                                : '-'}
                        </span>
                    </div>
                    <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Pembaruan ACC Terakhir
                        </span>
                        <span className="block font-semibold text-slate-900 mt-0.5">
                            {record.approver?.name
                                ? `${record.approver.name}${
                                      record.approved_at
                                          ? ` (${dayjs(record.approved_at).format('DD MMM, HH:mm')})`
                                          : ''
                                  }`
                                : 'Belum diperiksa'}
                        </span>
                    </div>
                    {record.notes && (
                        <div className="sm:col-span-2 lg:col-span-4 pt-3 border-t border-slate-200">
                            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                Catatan Pengaju
                            </span>
                            <p className="text-slate-800 mt-1 whitespace-pre-line">{record.notes}</p>
                        </div>
                    )}
                </div>

                {/* 01 TRADING CASH */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <SectionHeader
                        code="01"
                        title="Rencana Pengeluaran Pembayaran Trading Cash"
                        stats={sec.trading_cash}
                        canToggle={canToggleApproval && tradingCash.length > 0}
                        onToggleAll={(val) => handleToggleSection('trading_cash', val)}
                    />

                    {tradingCash.length === 0 ? (
                        <p className="px-5 py-3.5 text-xs text-slate-600">Kosong</p>
                    ) : (
                        <>
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <tr>
                                            <th className="px-3 py-2.5 text-center w-10">No</th>
                                            <th className="px-3 py-2.5">Tgl</th>
                                            <th className="px-3 py-2.5">Nama Outlet</th>
                                            <th className="px-3 py-2.5">Nama Produk</th>
                                            <th className="px-3 py-2.5 text-right">Qty</th>
                                            <th className="px-3 py-2.5">Satuan</th>
                                            <th className="px-3 py-2.5">Penyedia</th>
                                            <th className="px-3 py-2.5 text-right">Total</th>
                                            <th className="px-3 py-2.5 text-center w-28">
                                                {canToggleApproval ? 'Approve' : 'Status'}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {tradingCash.map((row, i) => {
                                            const isOn = Boolean(row.approved);
                                            return (
                                                <tr key={i} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                    <td className="px-3 py-2 text-center text-slate-600 tabular-nums">
                                                        {i + 1}
                                                    </td>
                                                    <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                                                        {row.tanggal_pengajuan
                                                            ? dayjs(row.tanggal_pengajuan).format('DD MMM YYYY')
                                                            : '-'}
                                                    </td>
                                                    <td className="px-3 py-2 text-slate-800">{row.nama_outlet || '-'}</td>
                                                    <td className="px-3 py-2 font-medium text-slate-900">
                                                        {row.nama_produk || '-'}
                                                    </td>
                                                    <td className="px-3 py-2 text-right tabular-nums text-slate-800">
                                                        {formatQty(row.qty)}
                                                    </td>
                                                    <td className="px-3 py-2 text-slate-700">{row.satuan || '-'}</td>
                                                    <td className="px-3 py-2 text-slate-800">{row.penyedia || '-'}</td>
                                                    <td
                                                        className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${
                                                            isOn
                                                                ? 'font-semibold text-slate-900'
                                                                : 'text-slate-600 line-through'
                                                        }`}
                                                    >
                                                        {formatRupiah(row.total_pengajuan)}
                                                    </td>
                                                    <td className="px-3 py-1 text-center">
                                                        {canToggleApproval ? (
                                                            <ApprovalSwitch
                                                                checked={isOn}
                                                                label={`Approve Trading Cash ${row.nama_produk || i + 1}`}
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
                                        <tr className="bg-slate-50 text-xs font-semibold text-slate-700">
                                            <td colSpan={7} className="px-3 py-2 text-right">
                                                TOTAL DIAJUKAN
                                            </td>
                                            <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.trading_cash.submitted_amount)}
                                            </td>
                                            <td></td>
                                        </tr>
                                        <tr className="bg-slate-100 font-bold">
                                            <td colSpan={7} className="px-3 py-2.5 text-right text-slate-900">
                                                TOTAL DISETUJUI (ON)
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-blue-700 tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.trading_cash.approved_amount)}
                                            </td>
                                            <td className="px-3 py-2.5 text-center text-xs text-slate-800 tabular-nums">
                                                {sec.trading_cash.approved}/{sec.trading_cash.total} ON
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <div className="block lg:hidden p-4 space-y-2.5">
                                {tradingCash.map((row, i) => {
                                    const isOn = Boolean(row.approved);
                                    return (
                                        <div
                                            key={i}
                                            className={`p-3 border rounded-xl text-xs space-y-2 ${
                                                isOn
                                                    ? 'bg-white border-emerald-700'
                                                    : 'bg-slate-50 border-slate-200'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="font-bold text-slate-900">
                                                    {i + 1}. {row.nama_produk || '-'}
                                                </span>
                                                <span
                                                    className={`tabular-nums shrink-0 ${
                                                        isOn
                                                            ? 'font-bold text-slate-900'
                                                            : 'text-slate-600 line-through'
                                                    }`}
                                                >
                                                    {formatRupiah(row.total_pengajuan)}
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-700">
                                                <span>
                                                    Tgl:{' '}
                                                    {row.tanggal_pengajuan
                                                        ? dayjs(row.tanggal_pengajuan).format('DD MMM YYYY')
                                                        : '-'}
                                                </span>
                                                <span>Outlet: {row.nama_outlet || '-'}</span>
                                                <span>Penyedia: {row.penyedia || '-'}</span>
                                                <span className="tabular-nums">
                                                    Qty: {formatQty(row.qty)} {row.satuan || ''}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                                                <span className="font-semibold text-slate-700">Persetujuan</span>
                                                {canToggleApproval ? (
                                                    <ApprovalSwitch
                                                        checked={isOn}
                                                        label={`Approve Trading Cash ${row.nama_produk || i + 1}`}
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
                        </>
                    )}
                </section>

                {/* 02 HUTANG PENYEDIA */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <SectionHeader
                        code="02"
                        title="Pembayaran Hutang Penyedia"
                        stats={sec.supplier_debt}
                        canToggle={canToggleApproval && supplierDebts.length > 0}
                        onToggleAll={(val) => handleToggleSection('supplier_debt', val)}
                    />

                    {supplierDebts.length === 0 ? (
                        <p className="px-5 py-3.5 text-xs text-slate-600">Kosong</p>
                    ) : (
                        <>
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <tr>
                                            <th className="px-4 py-2.5 text-center w-12">No</th>
                                            <th className="px-4 py-2.5">Nama Penyedia</th>
                                            <th className="px-4 py-2.5 text-right">Total Hutang</th>
                                            <th className="px-4 py-2.5 text-right">Rencana Realisasi</th>
                                            <th className="px-4 py-2.5">Keterangan</th>
                                            <th className="px-4 py-2.5 text-center w-28">
                                                {canToggleApproval ? 'Approve' : 'Status'}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {supplierDebts.map((row, i) => {
                                            const isOn = Boolean(row.approved);
                                            return (
                                                <tr key={i} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                    <td className="px-4 py-2 text-center text-slate-600 tabular-nums">
                                                        {i + 1}
                                                    </td>
                                                    <td className="px-4 py-2 font-medium text-slate-900">
                                                        {row.nama_penyedia || '-'}
                                                    </td>
                                                    <td
                                                        className={`px-4 py-2 text-right tabular-nums whitespace-nowrap ${
                                                            isOn ? 'text-slate-700' : 'text-slate-600 line-through'
                                                        }`}
                                                    >
                                                        {formatRupiah(row.total_hutang)}
                                                    </td>
                                                    <td
                                                        className={`px-4 py-2 text-right tabular-nums whitespace-nowrap ${
                                                            isOn
                                                                ? 'font-semibold text-slate-900'
                                                                : 'text-slate-600 line-through'
                                                        }`}
                                                    >
                                                        {formatRupiah(row.rencana_realisasi)}
                                                    </td>
                                                    <td className="px-4 py-2 text-slate-700">{row.keterangan || '-'}</td>
                                                    <td className="px-4 py-1 text-center">
                                                        {canToggleApproval ? (
                                                            <ApprovalSwitch
                                                                checked={isOn}
                                                                label={`Approve Hutang Penyedia ${row.nama_penyedia || i + 1}`}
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
                                        <tr className="bg-slate-50 text-xs font-semibold text-slate-700">
                                            <td colSpan={2} className="px-4 py-2 text-right">
                                                TOTAL DIAJUKAN
                                            </td>
                                            <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.supplier_debt.submitted_debt)}
                                            </td>
                                            <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.supplier_debt.submitted_amount)}
                                            </td>
                                            <td colSpan={2}></td>
                                        </tr>
                                        <tr className="bg-slate-100 font-bold">
                                            <td colSpan={2} className="px-4 py-2.5 text-right text-slate-900">
                                                TOTAL DISETUJUI (ON)
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-slate-800 tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.supplier_debt.approved_debt)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-blue-700 tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.supplier_debt.approved_amount)}
                                            </td>
                                            <td></td>
                                            <td className="px-4 py-2.5 text-center text-xs text-slate-800 tabular-nums">
                                                {sec.supplier_debt.approved}/{sec.supplier_debt.total} ON
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <div className="block md:hidden p-4 space-y-2.5">
                                {supplierDebts.map((row, i) => {
                                    const isOn = Boolean(row.approved);
                                    return (
                                        <div
                                            key={i}
                                            className={`p-3 border rounded-xl text-xs space-y-2 ${
                                                isOn
                                                    ? 'bg-white border-emerald-700'
                                                    : 'bg-slate-50 border-slate-200'
                                            }`}
                                        >
                                            <p className="font-bold text-slate-900">
                                                {i + 1}. {row.nama_penyedia || '-'}
                                            </p>
                                            <div className="grid grid-cols-2 gap-2 tabular-nums">
                                                <div>
                                                    <span className="text-slate-600 block">Total Hutang</span>
                                                    <strong className={isOn ? 'text-slate-800' : 'text-slate-600 line-through'}>
                                                        {formatRupiah(row.total_hutang)}
                                                    </strong>
                                                </div>
                                                <div>
                                                    <span className="text-slate-600 block">Rencana Realisasi</span>
                                                    <strong className={isOn ? 'text-slate-900' : 'text-slate-600 line-through'}>
                                                        {formatRupiah(row.rencana_realisasi)}
                                                    </strong>
                                                </div>
                                            </div>
                                            {row.keterangan && <p className="text-slate-700">{row.keterangan}</p>}
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                                                <span className="font-semibold text-slate-700">Persetujuan</span>
                                                {canToggleApproval ? (
                                                    <ApprovalSwitch
                                                        checked={isOn}
                                                        label={`Approve Hutang Penyedia ${row.nama_penyedia || i + 1}`}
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
                        </>
                    )}
                </section>

                {/* 03 HUTANG EKSPEDISI */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <SectionHeader
                        code="03"
                        title="Pembayaran Hutang Ekspedisi"
                        stats={sec.expedition_debt}
                        canToggle={canToggleApproval && expeditionDebts.length > 0}
                        onToggleAll={(val) => handleToggleSection('expedition_debt', val)}
                    />

                    {expeditionDebts.length === 0 ? (
                        <p className="px-5 py-3.5 text-xs text-slate-600">Kosong</p>
                    ) : (
                        <>
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <tr>
                                            <th className="px-4 py-2.5 text-center w-12">No</th>
                                            <th className="px-4 py-2.5">Nama Ekspedisi</th>
                                            <th className="px-4 py-2.5 text-right">Total Hutang</th>
                                            <th className="px-4 py-2.5 text-center w-28">
                                                {canToggleApproval ? 'Approve' : 'Status'}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {expeditionDebts.map((row, i) => {
                                            const isOn = Boolean(row.approved);
                                            return (
                                                <tr key={i} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                    <td className="px-4 py-2 text-center text-slate-600 tabular-nums">
                                                        {i + 1}
                                                    </td>
                                                    <td className="px-4 py-2 font-medium text-slate-900">
                                                        {row.nama_ekspedisi || '-'}
                                                    </td>
                                                    <td
                                                        className={`px-4 py-2 text-right tabular-nums whitespace-nowrap ${
                                                            isOn
                                                                ? 'font-semibold text-slate-900'
                                                                : 'text-slate-600 line-through'
                                                        }`}
                                                    >
                                                        {formatRupiah(row.total_hutang)}
                                                    </td>
                                                    <td className="px-4 py-1 text-center">
                                                        {canToggleApproval ? (
                                                            <ApprovalSwitch
                                                                checked={isOn}
                                                                label={`Approve Hutang Ekspedisi ${row.nama_ekspedisi || i + 1}`}
                                                                onChange={(val) =>
                                                                    handleToggleItem('expedition_debt', i, val)
                                                                }
                                                            />
                                                        ) : (
                                                            <ReadOnlyItemBadge approved={isOn} />
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        <tr className="bg-slate-50 text-xs font-semibold text-slate-700">
                                            <td colSpan={2} className="px-4 py-2 text-right">
                                                TOTAL DIAJUKAN
                                            </td>
                                            <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.expedition_debt.submitted_amount)}
                                            </td>
                                            <td></td>
                                        </tr>
                                        <tr className="bg-slate-100 font-bold">
                                            <td colSpan={2} className="px-4 py-2.5 text-right text-slate-900">
                                                TOTAL DISETUJUI (ON)
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-blue-700 tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.expedition_debt.approved_amount)}
                                            </td>
                                            <td className="px-4 py-2.5 text-center text-xs text-slate-800 tabular-nums">
                                                {sec.expedition_debt.approved}/{sec.expedition_debt.total} ON
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <div className="block md:hidden p-4 space-y-2.5">
                                {expeditionDebts.map((row, i) => {
                                    const isOn = Boolean(row.approved);
                                    return (
                                        <div
                                            key={i}
                                            className={`p-3 border rounded-xl text-xs space-y-2 ${
                                                isOn
                                                    ? 'bg-white border-emerald-700'
                                                    : 'bg-slate-50 border-slate-200'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="font-bold text-slate-900">
                                                    {i + 1}. {row.nama_ekspedisi || '-'}
                                                </span>
                                                <span
                                                    className={`tabular-nums shrink-0 ${
                                                        isOn
                                                            ? 'font-bold text-slate-900'
                                                            : 'text-slate-600 line-through'
                                                    }`}
                                                >
                                                    {formatRupiah(row.total_hutang)}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                                                <span className="font-semibold text-slate-700">Persetujuan</span>
                                                {canToggleApproval ? (
                                                    <ApprovalSwitch
                                                        checked={isOn}
                                                        label={`Approve Hutang Ekspedisi ${row.nama_ekspedisi || i + 1}`}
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
                        </>
                    )}
                </section>

                {/* 04 KEBUTUHAN OPERASIONAL */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <SectionHeader
                        code="04"
                        title="Kebutuhan Operasional"
                        stats={sec.operational}
                        canToggle={canToggleApproval && sec.operational.total > 0}
                        onToggleAll={(val) => handleToggleSection('operational', val)}
                    />

                    {operationalGroups.length === 0 ? (
                        <p className="px-5 py-3.5 text-xs text-slate-600">Kosong</p>
                    ) : (
                        <>
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <tr>
                                            <th className="px-4 py-2.5 text-center w-12">No</th>
                                            <th className="px-4 py-2.5">Keterangan</th>
                                            <th className="px-4 py-2.5 text-right">Nominal</th>
                                            <th className="px-4 py-2.5">Keterangan Tambahan</th>
                                            <th className="px-4 py-2.5 text-center w-28">
                                                {canToggleApproval ? 'Approve' : 'Status'}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {operationalGroups.map((group, gIdx) => (
                                            <React.Fragment key={gIdx}>
                                                <tr className="bg-slate-100">
                                                    <td
                                                        colSpan={5}
                                                        className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-900"
                                                    >
                                                        {group.title || 'OPERASIONAL'}
                                                    </td>
                                                </tr>
                                                {(group.items || []).map((row, rIdx) => {
                                                    const isOn = Boolean(row.approved);
                                                    return (
                                                        <tr key={rIdx} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                            <td className="px-4 py-2 text-center text-slate-600 tabular-nums">
                                                                {rIdx + 1}
                                                            </td>
                                                            <td className="px-4 py-2 font-medium text-slate-900">
                                                                {row.keterangan || '-'}
                                                            </td>
                                                            <td
                                                                className={`px-4 py-2 text-right tabular-nums whitespace-nowrap ${
                                                                    isOn
                                                                        ? 'font-semibold text-slate-900'
                                                                        : 'text-slate-600 line-through'
                                                                }`}
                                                            >
                                                                {formatRupiah(row.nominal)}
                                                            </td>
                                                            <td className="px-4 py-2 text-slate-700">
                                                                {row.keterangan_tambahan || '-'}
                                                            </td>
                                                            <td className="px-4 py-1 text-center">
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
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </React.Fragment>
                                        ))}
                                        <tr className="bg-slate-50 text-xs font-semibold text-slate-700">
                                            <td colSpan={2} className="px-4 py-2 text-right">
                                                TOTAL DIAJUKAN
                                            </td>
                                            <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.operational.submitted_amount)}
                                            </td>
                                            <td colSpan={2}></td>
                                        </tr>
                                        <tr className="bg-slate-100 font-bold">
                                            <td colSpan={2} className="px-4 py-2.5 text-right text-slate-900">
                                                TOTAL DISETUJUI (ON)
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-blue-700 tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.operational.approved_amount)}
                                            </td>
                                            <td></td>
                                            <td className="px-4 py-2.5 text-center text-xs text-slate-800 tabular-nums">
                                                {sec.operational.approved}/{sec.operational.total} ON
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <div className="block md:hidden p-4 space-y-4">
                                {operationalGroups.map((group, gIdx) => (
                                    <div key={gIdx} className="space-y-2">
                                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                                            {group.title || 'OPERASIONAL'}
                                        </h3>
                                        {(group.items || []).map((row, rIdx) => {
                                            const isOn = Boolean(row.approved);
                                            return (
                                                <div
                                                    key={rIdx}
                                                    className={`p-3 border rounded-xl text-xs space-y-2 ${
                                                        isOn
                                                            ? 'bg-white border-emerald-700'
                                                            : 'bg-slate-50 border-slate-200'
                                                    }`}
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <span className="font-bold text-slate-900">
                                                            {rIdx + 1}. {row.keterangan || '-'}
                                                        </span>
                                                        <span
                                                            className={`tabular-nums shrink-0 ${
                                                                isOn
                                                                    ? 'font-bold text-slate-900'
                                                                    : 'text-slate-600 line-through'
                                                            }`}
                                                        >
                                                            {formatRupiah(row.nominal)}
                                                        </span>
                                                    </div>
                                                    {row.keterangan_tambahan && (
                                                        <p className="text-slate-700">{row.keterangan_tambahan}</p>
                                                    )}
                                                    <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                                                        <span className="font-semibold text-slate-700">
                                                            Persetujuan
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
                                ))}
                            </div>
                        </>
                    )}
                </section>

                {/* 05 PENGAJUAN CN (RENCANA PENGELUARAN PELATIHAN PENGEMBANGAN) */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <SectionHeader
                        code="05"
                        title="Pengajuan CN (Rencana Pengeluaran Pelatihan Pengembangan)"
                        stats={sec.cn}
                        canToggle={canToggleApproval && cnItems.length > 0}
                        onToggleAll={(val) => handleToggleSection('cn', val)}
                    />

                    {cnItems.length === 0 ? (
                        <p className="px-5 py-3.5 text-xs text-slate-600">Kosong</p>
                    ) : (
                        <>
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <tr>
                                            <th className="px-3 py-2.5 text-center w-10">No</th>
                                            <th className="px-3 py-2.5">Keterangan / Outlet</th>
                                            <th className="px-3 py-2.5 text-right">Nilai Inv</th>
                                            <th className="px-3 py-2.5 whitespace-nowrap">Tanggal Bayar</th>
                                            <th className="px-3 py-2.5 text-right">Nilai CN</th>
                                            <th className="px-3 py-2.5 text-center w-20">TF/CASH</th>
                                            <th className="px-3 py-2.5">Keterangan Detail</th>
                                            <th className="px-3 py-2.5 text-center w-28">
                                                {canToggleApproval ? 'Approve' : 'Status'}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {cnItems.map((row, i) => {
                                            const isOn = Boolean(row.approved);
                                            const method = row.metode_bayar === 'CASH' ? 'CASH' : 'TF';
                                            return (
                                                <tr key={i} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                    <td className="px-3 py-2 text-center text-slate-600 tabular-nums">
                                                        {i + 1}
                                                    </td>
                                                    <td className="px-3 py-2 font-medium text-slate-900">
                                                        {row.nama_tujuan || '-'}
                                                    </td>
                                                    <td
                                                        className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${
                                                            isOn ? 'text-slate-700' : 'text-slate-600 line-through'
                                                        }`}
                                                    >
                                                        {formatRupiah(row.nilai_inv)}
                                                    </td>
                                                    <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                                                        {row.tanggal_bayar
                                                            ? dayjs(row.tanggal_bayar).format('DD MMM YYYY')
                                                            : '-'}
                                                    </td>
                                                    <td
                                                        className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${
                                                            isOn
                                                                ? 'font-semibold text-slate-900'
                                                                : 'text-slate-600 line-through'
                                                        }`}
                                                    >
                                                        {formatRupiah(row.nilai_cn)}
                                                    </td>
                                                    <td className="px-3 py-2 text-center">
                                                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-800">
                                                            {method}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2 text-slate-700 whitespace-pre-line">
                                                        {row.keterangan || '-'}
                                                    </td>
                                                    <td className="px-3 py-1 text-center">
                                                        {canToggleApproval ? (
                                                            <ApprovalSwitch
                                                                checked={isOn}
                                                                label={`Approve Pengajuan CN ${row.nama_tujuan || i + 1}`}
                                                                onChange={(val) => handleToggleItem('cn', i, val)}
                                                            />
                                                        ) : (
                                                            <ReadOnlyItemBadge approved={isOn} />
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        <tr className="bg-slate-50 text-xs font-semibold text-slate-700">
                                            <td colSpan={2} className="px-3 py-2 text-right">
                                                TOTAL DIAJUKAN
                                            </td>
                                            <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.cn.submitted_invoice)}
                                            </td>
                                            <td></td>
                                            <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.cn.submitted_amount)}
                                            </td>
                                            <td colSpan={3}></td>
                                        </tr>
                                        <tr className="bg-slate-100 font-bold">
                                            <td colSpan={2} className="px-3 py-2.5 text-right text-slate-900">
                                                TOTAL DISETUJUI (ON)
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-slate-800 tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.cn.approved_invoice)}
                                            </td>
                                            <td></td>
                                            <td className="px-3 py-2.5 text-right text-blue-700 tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.cn.approved_amount)}
                                            </td>
                                            <td colSpan={2}></td>
                                            <td className="px-3 py-2.5 text-center text-xs text-slate-800 tabular-nums">
                                                {sec.cn.approved}/{sec.cn.total} ON
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <div className="block lg:hidden p-4 space-y-2.5">
                                {cnItems.map((row, i) => {
                                    const isOn = Boolean(row.approved);
                                    const method = row.metode_bayar === 'CASH' ? 'CASH' : 'TF';
                                    return (
                                        <div
                                            key={i}
                                            className={`p-3 border rounded-xl text-xs space-y-2 ${
                                                isOn
                                                    ? 'bg-white border-emerald-700'
                                                    : 'bg-slate-50 border-slate-200'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="font-bold text-slate-900">
                                                    {i + 1}. {row.nama_tujuan || '-'}
                                                </span>
                                                <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-800 shrink-0">
                                                    {method}
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 tabular-nums">
                                                <div>
                                                    <span className="text-slate-600 block">Nilai Inv</span>
                                                    <strong className={isOn ? 'text-slate-800' : 'text-slate-600 line-through'}>
                                                        {formatRupiah(row.nilai_inv)}
                                                    </strong>
                                                </div>
                                                <div>
                                                    <span className="text-slate-600 block">Nilai CN</span>
                                                    <strong className={isOn ? 'text-slate-900' : 'text-slate-600 line-through'}>
                                                        {formatRupiah(row.nilai_cn)}
                                                    </strong>
                                                </div>
                                                <div className="col-span-2 text-slate-700">
                                                    Tanggal Bayar:{' '}
                                                    {row.tanggal_bayar
                                                        ? dayjs(row.tanggal_bayar).format('DD MMM YYYY')
                                                        : '-'}
                                                </div>
                                            </div>
                                            {row.keterangan && (
                                                <p className="text-slate-700 whitespace-pre-line">{row.keterangan}</p>
                                            )}
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                                                <span className="font-semibold text-slate-700">Persetujuan</span>
                                                {canToggleApproval ? (
                                                    <ApprovalSwitch
                                                        checked={isOn}
                                                        label={`Approve Pengajuan CN ${row.nama_tujuan || i + 1}`}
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
                        </>
                    )}
                </section>

                {/* 06 RENCANA PENGELUARAN PEMBAYARAN PABRIKAN */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <SectionHeader
                        code="06"
                        title="Rencana Pengeluaran Pembayaran Pabrikan"
                        stats={sec.pabrikan}
                        canToggle={canToggleApproval && pabrikanItems.length > 0}
                        onToggleAll={(val) => handleToggleSection('pabrikan', val)}
                    />

                    {pabrikanItems.length === 0 ? (
                        <p className="px-5 py-3.5 text-xs text-slate-600">Kosong</p>
                    ) : (
                        <>
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <tr>
                                            <th className="px-4 py-2.5 text-center w-12">No</th>
                                            <th className="px-4 py-2.5">Penyedia</th>
                                            <th className="px-4 py-2.5 text-right">DP</th>
                                            <th className="px-4 py-2.5 text-right">Pelunasan</th>
                                            <th className="px-4 py-2.5">Keterangan</th>
                                            <th className="px-4 py-2.5 text-center w-28">
                                                {canToggleApproval ? 'Approve' : 'Status'}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {pabrikanItems.map((row, i) => {
                                            const isOn = Boolean(row.approved);
                                            return (
                                                <tr key={i} className={isOn ? 'bg-white' : 'bg-slate-50'}>
                                                    <td className="px-4 py-2 text-center text-slate-600 tabular-nums">
                                                        {i + 1}
                                                    </td>
                                                    <td className="px-4 py-2 font-medium text-slate-900">
                                                        {row.penyedia || '-'}
                                                    </td>
                                                    <td
                                                        className={`px-4 py-2 text-right tabular-nums whitespace-nowrap ${
                                                            isOn
                                                                ? 'font-semibold text-slate-900'
                                                                : 'text-slate-600 line-through'
                                                        }`}
                                                    >
                                                        {formatRupiah(row.dp)}
                                                    </td>
                                                    <td
                                                        className={`px-4 py-2 text-right tabular-nums whitespace-nowrap ${
                                                            isOn
                                                                ? 'font-semibold text-slate-900'
                                                                : 'text-slate-600 line-through'
                                                        }`}
                                                    >
                                                        {formatRupiah(row.pelunasan)}
                                                    </td>
                                                    <td className="px-4 py-2 text-slate-700">{row.keterangan || '-'}</td>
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
                                        <tr className="bg-slate-50 text-xs font-semibold text-slate-700">
                                            <td colSpan={2} className="px-4 py-2 text-right">
                                                TOTAL DIAJUKAN
                                            </td>
                                            <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.pabrikan.submitted_dp)}
                                            </td>
                                            <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.pabrikan.submitted_pelunasan)}
                                            </td>
                                            <td className="px-4 py-2 text-right text-slate-800 tabular-nums whitespace-nowrap">
                                                Total: {formatRupiah(sec.pabrikan.submitted_amount)}
                                            </td>
                                            <td></td>
                                        </tr>
                                        <tr className="bg-slate-100 font-bold">
                                            <td colSpan={2} className="px-4 py-2.5 text-right text-slate-900">
                                                TOTAL DISETUJUI (ON)
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-slate-900 tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.pabrikan.approved_dp)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-slate-900 tabular-nums whitespace-nowrap">
                                                {formatRupiah(sec.pabrikan.approved_pelunasan)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-blue-700 tabular-nums whitespace-nowrap">
                                                Total: {formatRupiah(sec.pabrikan.approved_amount)}
                                            </td>
                                            <td className="px-4 py-2.5 text-center text-xs text-slate-800 tabular-nums">
                                                {sec.pabrikan.approved}/{sec.pabrikan.total} ON
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <div className="block md:hidden p-4 space-y-2.5">
                                {pabrikanItems.map((row, i) => {
                                    const isOn = Boolean(row.approved);
                                    return (
                                        <div
                                            key={i}
                                            className={`p-3 border rounded-xl text-xs space-y-2 ${
                                                isOn
                                                    ? 'bg-white border-emerald-700'
                                                    : 'bg-slate-50 border-slate-200'
                                            }`}
                                        >
                                            <p className="font-bold text-slate-900">
                                                {i + 1}. {row.penyedia || '-'}
                                            </p>
                                            <div className="grid grid-cols-2 gap-2 tabular-nums">
                                                <div>
                                                    <span className="text-slate-600 block">DP</span>
                                                    <strong className={isOn ? 'text-slate-900' : 'text-slate-600 line-through'}>
                                                        {formatRupiah(row.dp)}
                                                    </strong>
                                                </div>
                                                <div>
                                                    <span className="text-slate-600 block">Pelunasan</span>
                                                    <strong className={isOn ? 'text-slate-900' : 'text-slate-600 line-through'}>
                                                        {formatRupiah(row.pelunasan)}
                                                    </strong>
                                                </div>
                                            </div>
                                            {row.keterangan && <p className="text-slate-700">{row.keterangan}</p>}
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                                                <span className="font-semibold text-slate-700">Persetujuan</span>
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
                        </>
                    )}
                </section>

                {/* Activity Log (newest first) */}
                {approvalLogs.length > 0 && (
                    <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-6">
                        <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2.5 mb-4">
                            Riwayat Aktivitas ({approvalLogs.length})
                        </h2>
                        <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 max-h-96 overflow-y-auto pr-1">
                            {approvalLogs.map((log, idx) => {
                                const meta = getLogActionMeta(log.action);
                                return (
                                    <div key={idx} className="relative">
                                        <span
                                            className={`absolute -left-6 top-1 w-4 h-4 rounded-full border-2 border-white ${meta.dotClass}`}
                                        />
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span
                                                className={`px-2 py-0.5 rounded text-[11px] font-bold ${meta.badgeClass}`}
                                            >
                                                {meta.label}
                                            </span>
                                            <span className="text-xs font-semibold text-slate-900">
                                                {log.actor_name || '-'}
                                            </span>
                                            <span className="text-xs text-slate-600">
                                                {log.acted_at
                                                    ? dayjs(log.acted_at).format('DD MMM YYYY, HH:mm')
                                                    : '-'}
                                            </span>
                                        </div>
                                        {log.notes && (
                                            <p className="text-xs text-slate-700 mt-1 p-2 bg-slate-50 border border-slate-200 rounded-lg whitespace-pre-line">
                                                {log.notes}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

function SectionHeader({ code, title, stats, canToggle, onToggleAll }) {
    const allOn = stats.total > 0 && stats.approved === stats.total;
    return (
        <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums shrink-0">
                    {code}
                </span>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">{title}</h2>
                <span className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-bold text-slate-800 tabular-nums">
                    {stats.approved}/{stats.total} ON
                </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="text-left sm:text-right tabular-nums">
                    <div className="text-sm font-bold text-blue-700">
                        ACC: {formatRupiah(stats.approved_amount)}
                    </div>
                    <div className="text-[11px] text-slate-600">
                        Diajukan: {formatRupiah(stats.submitted_amount)}
                    </div>
                </div>
                {canToggle && (
                    <button
                        type="button"
                        onClick={() => onToggleAll(!allOn)}
                        className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            allOn
                                ? 'bg-white hover:bg-slate-200 text-slate-800 border border-slate-300'
                                : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        }`}
                    >
                        {allOn ? 'OFF Semua' : 'ON Semua'}
                    </button>
                )}
            </div>
        </div>
    );
}
