import React, { useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage } from '@inertiajs/react';
import ExportDropdown from '@/Components/ExportDropdown';
import {
    formatQty,
    formatRupiah,
    getDireksiStatusMeta,
    getLogActionMeta,
} from '@/Utils/direksiFormat';
import { promptDeleteDireksi, promptDireksiDecision } from '@/Utils/direksiActions';
import {
    ArrowLeft,
    CheckCircle2,
    Edit,
    FileText,
    RotateCcw,
    Trash2,
    XCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

export default function Show({
    auth,
    direksiRequest,
    isSuperAdmin = false,
    canApprove = false,
    canEdit = false,
    canDelete = false,
}) {
    const currentAuth = auth || usePage().props.auth;
    const [busy, setBusy] = useState(false);

    const canDownloadPdf =
        currentAuth?.can_download_pdf !== undefined
            ? Boolean(currentAuth.can_download_pdf)
            : currentAuth?.active_feature_names
              ? currentAuth.active_feature_names.some(
                    (n) => typeof n === 'string' && n.toLowerCase().trim() === 'unduh pdf'
                )
              : true;

    const statusMeta = getDireksiStatusMeta(direksiRequest.status);
    const tradingCash = Array.isArray(direksiRequest.trading_cash_items)
        ? direksiRequest.trading_cash_items
        : [];
    const supplierDebts = Array.isArray(direksiRequest.supplier_debt_items)
        ? direksiRequest.supplier_debt_items
        : [];
    const expeditionDebts = Array.isArray(direksiRequest.expedition_debt_items)
        ? direksiRequest.expedition_debt_items
        : [];
    const operationalGroups = Array.isArray(direksiRequest.operational_groups)
        ? direksiRequest.operational_groups
        : [];
    const approvalLogs = Array.isArray(direksiRequest.approval_logs)
        ? direksiRequest.approval_logs
        : [];
    const isDeficit = Number(direksiRequest.remaining_balance) < 0;

    const callbacks = {
        onStart: () => setBusy(true),
        onFinish: () => setBusy(false),
    };

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={
                <h2 className="font-semibold text-xl text-slate-900 leading-tight">
                    Detail Pengajuan Direksi
                </h2>
            }
        >
            <Head title={`Pengajuan Direksi - ${direksiRequest.reference_number}`} />

            <div className="py-2 space-y-5">
                {/* Action Header Bar */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <Link
                            href={route('direksi.index')}
                            aria-label="Kembali ke daftar Direksi"
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                                    {direksiRequest.reference_number}
                                </h1>
                                <span
                                    className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${statusMeta.badgeClass}`}
                                >
                                    {statusMeta.label}
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                                {direksiRequest.company_name} | Tanggal Anggaran:{' '}
                                <span className="font-semibold text-slate-800">
                                    {direksiRequest.budget_date
                                        ? dayjs(direksiRequest.budget_date).format('DD MMMM YYYY')
                                        : '-'}
                                </span>
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {canEdit && (
                            <Link
                                href={route('direksi.edit', direksiRequest.id)}
                                className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                                <Edit className="w-4 h-4 text-blue-700" />
                                <span>
                                    {direksiRequest.status === 'revision'
                                        ? 'Perbaiki & Ajukan Ulang'
                                        : 'Edit Pengajuan'}
                                </span>
                            </Link>
                        )}
                        {canDownloadPdf && (
                            <ExportDropdown
                                pdfRoute={route('direksi.pdf', direksiRequest.id)}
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
                        {canDelete && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => promptDeleteDireksi(direksiRequest, callbacks)}
                                className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                            >
                                <Trash2 className="w-4 h-4" />
                                <span>Hapus</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Superadmin Approval Panel */}
                {canApprove && isSuperAdmin && (
                    <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                                Keputusan Direksi (Superadmin)
                            </p>
                            <p className="text-sm sm:text-base font-bold text-white mt-0.5 tabular-nums">
                                Total kebutuhan anggaran: {formatRupiah(direksiRequest.grand_total)}
                            </p>
                        </div>
                        <div className="grid grid-cols-1 sm:flex sm:items-center gap-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => promptDireksiDecision(direksiRequest, 'approve', callbacks)}
                                className="min-h-[44px] px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                            >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Setujui</span>
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => promptDireksiDecision(direksiRequest, 'revise', callbacks)}
                                className="min-h-[44px] px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                            >
                                <RotateCcw className="w-4 h-4" />
                                <span>Minta Revisi</span>
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => promptDireksiDecision(direksiRequest, 'reject', callbacks)}
                                className="min-h-[44px] px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                            >
                                <XCircle className="w-4 h-4" />
                                <span>Tolak</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* Decision Notes Banner */}
                {direksiRequest.approval_notes && (
                    <div
                        className={`bg-white rounded-2xl p-4 sm:p-5 border-2 ${
                            direksiRequest.status === 'approved'
                                ? 'border-emerald-600'
                                : direksiRequest.status === 'rejected'
                                  ? 'border-red-600'
                                  : 'border-amber-600'
                        }`}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-900">
                                Catatan Direksi ({direksiRequest.approver?.name || 'Superadmin'})
                            </p>
                            {direksiRequest.approved_at && (
                                <span className="text-xs text-slate-600">
                                    {dayjs(direksiRequest.approved_at).format('DD MMM YYYY, HH:mm')}
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-slate-800 mt-1.5 whitespace-pre-line">
                            {direksiRequest.approval_notes}
                        </p>
                    </div>
                )}

                {/* Top Summary: Saldo & Grand Total */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                            Saldo Saat Ini
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums block mt-1">
                            {formatRupiah(direksiRequest.current_balance)}
                        </span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                            Grand Total Kebutuhan Anggaran
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-blue-700 tabular-nums block mt-1">
                            {formatRupiah(direksiRequest.grand_total)}
                        </span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                            Update Saldo Setelah Pengeluaran
                        </span>
                        <span
                            className={`text-xl sm:text-2xl font-black tabular-nums block mt-1 ${
                                isDeficit ? 'text-red-700' : 'text-emerald-700'
                            }`}
                        >
                            {formatRupiah(direksiRequest.remaining_balance)}
                        </span>
                        <span className="text-xs text-slate-600 mt-0.5 block">
                            {isDeficit ? 'Defisit (saldo kurang)' : 'Saldo mencukupi'}
                        </span>
                    </div>
                </div>

                {/* Requester Metadata */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                    <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Diajukan Oleh
                        </span>
                        <span className="block font-semibold text-slate-900 mt-0.5">
                            {direksiRequest.requester?.name || '-'}
                        </span>
                    </div>
                    <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Divisi
                        </span>
                        <span className="block font-semibold text-slate-900 mt-0.5">
                            {direksiRequest.division?.name || '-'}
                        </span>
                    </div>
                    <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Tanggal Input
                        </span>
                        <span className="block font-semibold text-slate-900 mt-0.5">
                            {direksiRequest.created_at
                                ? dayjs(direksiRequest.created_at).format('DD MMM YYYY, HH:mm')
                                : '-'}
                        </span>
                    </div>
                    <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Diputuskan Oleh
                        </span>
                        <span className="block font-semibold text-slate-900 mt-0.5">
                            {direksiRequest.approver?.name || 'Belum diputuskan'}
                        </span>
                    </div>
                    {direksiRequest.notes && (
                        <div className="sm:col-span-2 lg:col-span-4 pt-3 border-t border-slate-200">
                            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                Catatan Pengaju
                            </span>
                            <p className="text-slate-800 mt-1 whitespace-pre-line">{direksiRequest.notes}</p>
                        </div>
                    )}
                </div>

                {/* 01 TRADING CASH */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                01
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Rencana Pengeluaran Pembayaran Trading Cash ({tradingCash.length})
                            </h2>
                        </div>
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatRupiah(direksiRequest.total_trading_cash)}
                        </span>
                    </div>

                    {tradingCash.length === 0 ? (
                        <p className="px-5 py-4 text-xs sm:text-sm text-slate-600">
                            Tidak ada item pada seksi Trading Cash.
                        </p>
                    ) : (
                        <>
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <tr>
                                            <th className="px-3 py-2.5 text-center w-10">No</th>
                                            <th className="px-3 py-2.5">Tgl Pengajuan</th>
                                            <th className="px-3 py-2.5">No Pesanan / Klikkan</th>
                                            <th className="px-3 py-2.5">Nama Outlet</th>
                                            <th className="px-3 py-2.5">Nama Produk</th>
                                            <th className="px-3 py-2.5 text-right">Qty</th>
                                            <th className="px-3 py-2.5">Satuan</th>
                                            <th className="px-3 py-2.5">Penyedia</th>
                                            <th className="px-3 py-2.5 text-right">Total Pengajuan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {tradingCash.map((row, i) => (
                                            <tr key={i}>
                                                <td className="px-3 py-2.5 text-center text-slate-600 tabular-nums">{i + 1}</td>
                                                <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                                                    {row.tanggal_pengajuan
                                                        ? dayjs(row.tanggal_pengajuan).format('DD MMM YYYY')
                                                        : '-'}
                                                </td>
                                                <td className="px-3 py-2.5 text-slate-800">{row.no_pesanan || '-'}</td>
                                                <td className="px-3 py-2.5 text-slate-800">{row.nama_outlet || '-'}</td>
                                                <td className="px-3 py-2.5 font-medium text-slate-900">{row.nama_produk || '-'}</td>
                                                <td className="px-3 py-2.5 text-right tabular-nums text-slate-800">
                                                    {formatQty(row.qty)}
                                                </td>
                                                <td className="px-3 py-2.5 text-slate-700">{row.satuan || '-'}</td>
                                                <td className="px-3 py-2.5 text-slate-800">{row.penyedia || '-'}</td>
                                                <td className="px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                                    {formatRupiah(row.total_pengajuan)}
                                                </td>
                                            </tr>
                                        ))}
                                        <tr className="bg-slate-100 font-bold">
                                            <td colSpan={8} className="px-3 py-2.5 text-right text-slate-900">
                                                TOTAL TRADING CASH
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-slate-900 tabular-nums whitespace-nowrap">
                                                {formatRupiah(direksiRequest.total_trading_cash)}
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <div className="block lg:hidden p-4 space-y-2.5">
                                {tradingCash.map((row, i) => (
                                    <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <span className="font-bold text-slate-900">
                                                {i + 1}. {row.nama_produk || '-'}
                                            </span>
                                            <span className="font-bold text-slate-900 tabular-nums shrink-0">
                                                {formatRupiah(row.total_pengajuan)}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-700">
                                            <span>Tgl: {row.tanggal_pengajuan ? dayjs(row.tanggal_pengajuan).format('DD MMM YYYY') : '-'}</span>
                                            <span>No: {row.no_pesanan || '-'}</span>
                                            <span>Outlet: {row.nama_outlet || '-'}</span>
                                            <span>Penyedia: {row.penyedia || '-'}</span>
                                            <span className="col-span-2 tabular-nums">
                                                Qty: {formatQty(row.qty)} {row.satuan || ''}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </section>

                {/* 02 HUTANG PENYEDIA */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                02
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Pembayaran Hutang Penyedia ({supplierDebts.length})
                            </h2>
                        </div>
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatRupiah(direksiRequest.total_supplier_realization)}
                        </span>
                    </div>

                    {supplierDebts.length === 0 ? (
                        <p className="px-5 py-4 text-xs sm:text-sm text-slate-600">
                            Tidak ada item pada seksi Pembayaran Hutang Penyedia.
                        </p>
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
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {supplierDebts.map((row, i) => (
                                            <tr key={i}>
                                                <td className="px-4 py-2.5 text-center text-slate-600 tabular-nums">{i + 1}</td>
                                                <td className="px-4 py-2.5 font-medium text-slate-900">{row.nama_penyedia || '-'}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums text-slate-700 whitespace-nowrap">
                                                    {formatRupiah(row.total_hutang)}
                                                </td>
                                                <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                                    {formatRupiah(row.rencana_realisasi)}
                                                </td>
                                                <td className="px-4 py-2.5 text-slate-700">{row.keterangan || '-'}</td>
                                            </tr>
                                        ))}
                                        <tr className="bg-slate-100 font-bold">
                                            <td colSpan={2} className="px-4 py-2.5 text-right text-slate-900">
                                                TOTAL
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-slate-900 tabular-nums whitespace-nowrap">
                                                {formatRupiah(direksiRequest.total_supplier_debt)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-slate-900 tabular-nums whitespace-nowrap">
                                                {formatRupiah(direksiRequest.total_supplier_realization)}
                                            </td>
                                            <td></td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <div className="block md:hidden p-4 space-y-2.5">
                                {supplierDebts.map((row, i) => (
                                    <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
                                        <p className="font-bold text-slate-900">
                                            {i + 1}. {row.nama_penyedia || '-'}
                                        </p>
                                        <div className="grid grid-cols-2 gap-2 tabular-nums">
                                            <div>
                                                <span className="text-slate-600 block">Total Hutang</span>
                                                <strong className="text-slate-800">{formatRupiah(row.total_hutang)}</strong>
                                            </div>
                                            <div>
                                                <span className="text-slate-600 block">Rencana Realisasi</span>
                                                <strong className="text-slate-900">{formatRupiah(row.rencana_realisasi)}</strong>
                                            </div>
                                        </div>
                                        {row.keterangan && <p className="text-slate-700">{row.keterangan}</p>}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </section>

                {/* 03 HUTANG EKSPEDISI */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                03
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Pembayaran Hutang Ekspedisi ({expeditionDebts.length})
                            </h2>
                        </div>
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatRupiah(direksiRequest.total_expedition_debt)}
                        </span>
                    </div>

                    {expeditionDebts.length === 0 ? (
                        <p className="px-5 py-4 text-xs sm:text-sm text-slate-600">
                            Tidak ada item pada seksi Pembayaran Hutang Ekspedisi.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs sm:text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5 text-center w-12">No</th>
                                        <th className="px-4 py-2.5">Nama Ekspedisi</th>
                                        <th className="px-4 py-2.5 text-right">Total Hutang</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {expeditionDebts.map((row, i) => (
                                        <tr key={i}>
                                            <td className="px-4 py-2.5 text-center text-slate-600 tabular-nums">{i + 1}</td>
                                            <td className="px-4 py-2.5 font-medium text-slate-900">{row.nama_ekspedisi || '-'}</td>
                                            <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                                {formatRupiah(row.total_hutang)}
                                            </td>
                                        </tr>
                                    ))}
                                    <tr className="bg-slate-100 font-bold">
                                        <td colSpan={2} className="px-4 py-2.5 text-right text-slate-900">
                                            TOTAL HUTANG EKSPEDISI
                                        </td>
                                        <td className="px-4 py-2.5 text-right text-slate-900 tabular-nums whitespace-nowrap">
                                            {formatRupiah(direksiRequest.total_expedition_debt)}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                {/* 04 KEBUTUHAN OPERASIONAL */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                04
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Kebutuhan Operasional
                            </h2>
                        </div>
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatRupiah(direksiRequest.total_operational)}
                        </span>
                    </div>

                    {operationalGroups.length === 0 ? (
                        <p className="px-5 py-4 text-xs sm:text-sm text-slate-600">
                            Tidak ada item pada seksi Kebutuhan Operasional.
                        </p>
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
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {operationalGroups.map((group, gIdx) => (
                                            <React.Fragment key={gIdx}>
                                                <tr className="bg-slate-100">
                                                    <td
                                                        colSpan={4}
                                                        className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-900"
                                                    >
                                                        {group.title || 'OPERASIONAL'}
                                                    </td>
                                                </tr>
                                                {(group.items || []).map((row, rIdx) => (
                                                    <tr key={rIdx}>
                                                        <td className="px-4 py-2.5 text-center text-slate-600 tabular-nums">
                                                            {rIdx + 1}
                                                        </td>
                                                        <td className="px-4 py-2.5 font-medium text-slate-900">
                                                            {row.keterangan || '-'}
                                                        </td>
                                                        <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                                            {formatRupiah(row.nominal)}
                                                        </td>
                                                        <td className="px-4 py-2.5 text-slate-700">
                                                            {row.keterangan_tambahan || '-'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </React.Fragment>
                                        ))}
                                        <tr className="bg-slate-100 font-bold">
                                            <td colSpan={2} className="px-4 py-2.5 text-right text-slate-900">
                                                TOTAL KEBUTUHAN OPERASIONAL
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-slate-900 tabular-nums whitespace-nowrap">
                                                {formatRupiah(direksiRequest.total_operational)}
                                            </td>
                                            <td></td>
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
                                        {(group.items || []).map((row, rIdx) => (
                                            <div key={rIdx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                                                <div className="flex items-start justify-between gap-2">
                                                    <span className="font-bold text-slate-900">
                                                        {rIdx + 1}. {row.keterangan || '-'}
                                                    </span>
                                                    <span className="font-bold text-slate-900 tabular-nums shrink-0">
                                                        {formatRupiah(row.nominal)}
                                                    </span>
                                                </div>
                                                {row.keterangan_tambahan && (
                                                    <p className="text-slate-700">{row.keterangan_tambahan}</p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </section>

                {/* Riwayat Persetujuan Timeline */}
                {approvalLogs.length > 0 && (
                    <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-6">
                        <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2.5 mb-4">
                            Riwayat Status
                        </h2>
                        <div className="relative pl-6 space-y-5 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                            {approvalLogs.map((log, idx) => {
                                const meta = getLogActionMeta(log.action);
                                return (
                                    <div key={idx} className="relative">
                                        <span
                                            className={`absolute -left-6 top-1 w-4 h-4 rounded-full border-2 border-white ${meta.dotClass}`}
                                        />
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${meta.badgeClass}`}>
                                                {meta.label}
                                            </span>
                                            <span className="text-xs text-slate-600">
                                                {log.acted_at ? dayjs(log.acted_at).format('DD MMM YYYY, HH:mm') : '-'}
                                            </span>
                                        </div>
                                        <p className="text-sm font-semibold text-slate-900 mt-1">
                                            {log.actor_name || '-'}
                                        </p>
                                        {log.notes && (
                                            <p className="text-xs sm:text-sm text-slate-700 mt-1 p-2.5 bg-slate-50 border border-slate-200 rounded-lg whitespace-pre-line">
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
