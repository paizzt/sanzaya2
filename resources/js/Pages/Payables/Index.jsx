import ExportDropdown from '@/Components/ExportDropdown';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import {
    ChevronRight,
    Edit,
    Plus,
    Search,
    SlidersHorizontal,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import Modal from '@/Components/Modal';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import ClientPagination from '@/Components/ClientPagination';
import CustomSelect from '@/Components/CustomSelect';
import MultiSelect from '@/Components/MultiSelect';
import Swal from 'sweetalert2';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import {
    formatDigitsId,
    formatRupiah,
    toInitialDecimalField,
    toNumber,
} from '@/Utils/direksiFormat';

dayjs.locale('id');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const EXPORT_COLUMNS = [
    'No',
    'Nama Penyedia',
    'Nama PT',
    'Tahun',
    'Tanggal',
    'No. Invoice',
    'Nilai',
];

const extractYearFromDate = (dateStr) => {
    if (!dateStr || typeof dateStr !== 'string') return '';
    const m = dateStr.trim().match(/^(\d{4})/);
    return m ? m[1] : '';
};

const emptyEntryRow = (nama = '') => ({
    nama_penyedia: nama,
    tanggal: '',
    tahun: new Date().getFullYear().toString(),
    no_inv: '',
    nilai: '',
});

const fireToast = (title) => {
    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title,
        showConfirmButton: false,
        timer: 2200,
    });
};

export default function Index({
    auth,
    items = [],
    companies = [],
    vendorSuggestions = [],
    availableYears = [],
    filters = {},
    lastUpdated = null,
}) {
    const safeFilters = filters && typeof filters === 'object' && !Array.isArray(filters) ? filters : {};

    const [filterSearch, setFilterSearch] = useState(safeFilters.search || '');
    const [filterPt, setFilterPt] = useState(
        safeFilters.pt
            ? (Array.isArray(safeFilters.pt) ? safeFilters.pt : String(safeFilters.pt).split(','))
                .map((s) => String(s).trim())
                .filter(Boolean)
            : []
    );
    const [filterYear, setFilterYear] = useState(
        safeFilters.year
            ? (Array.isArray(safeFilters.year) ? safeFilters.year : String(safeFilters.year).split(','))
                .map((s) => String(s).trim())
                .filter(Boolean)
            : []
    );
    const [filterSort, setFilterSort] = useState(typeof safeFilters.sort === 'string' ? safeFilters.sort : '');
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50;

    const [activeVendorKey, setActiveVendorKey] = useState(null);
    const returnVendorKeyRef = useRef(null);

    const [showAddModal, setShowAddModal] = useState(false);
    const [addCompanyId, setAddCompanyId] = useState('');
    const [addRows, setAddRows] = useState([emptyEntryRow()]);
    const [addError, setAddError] = useState('');
    const [submittingAdd, setSubmittingAdd] = useState(false);

    const [editingRow, setEditingRow] = useState(null);
    const [editForm, setEditForm] = useState({
        company_id: '',
        nama_penyedia: '',
        tanggal: '',
        tahun: '',
        no_inv: '',
        nilai: '',
    });
    const [editError, setEditError] = useState('');
    const [submittingEdit, setSubmittingEdit] = useState(false);

    const [deletingId, setDeletingId] = useState(null);

    useEffect(() => {
        setFilterSearch(safeFilters.search || '');
        setFilterPt(
            safeFilters.pt
                ? (Array.isArray(safeFilters.pt) ? safeFilters.pt : String(safeFilters.pt).split(','))
                    .map((s) => String(s).trim())
                    .filter(Boolean)
                : []
        );
        setFilterYear(
            safeFilters.year
                ? (Array.isArray(safeFilters.year) ? safeFilters.year : String(safeFilters.year).split(','))
                    .map((s) => String(s).trim())
                    .filter(Boolean)
                : []
        );
        setFilterSort(typeof safeFilters.sort === 'string' ? safeFilters.sort : '');
    }, [
        safeFilters.search,
        JSON.stringify(safeFilters.pt || []),
        JSON.stringify(safeFilters.year || []),
        safeFilters.sort,
    ]);

    const activeAdvancedFilterCount =
        (filterPt.length > 0 ? 1 : 0) + (filterYear.length > 0 ? 1 : 0) + (filterSort ? 1 : 0);
    const hasAnyFilter = Boolean(filterSearch.trim() || activeAdvancedFilterCount > 0);

    const safeItems = useMemo(() => (Array.isArray(items) ? items : []), [items]);

    const { yearEntries, ptEntries, totalHutangKeseluruhan, groupedVendors } = useMemo(() => {
        const byYear = {};
        const byPt = {};
        const vendorMap = new Map();
        let totalSum = 0;

        safeItems.forEach((row) => {
            const val = toNumber(row?.nilai);
            totalSum = round2(totalSum + val);

            const yearVal = row?.tahun ? String(row.tahun) : extractYearFromDate(row?.tanggal);
            const yearKey = yearVal || 'Tanpa Tahun';
            byYear[yearKey] = round2((byYear[yearKey] || 0) + val);

            const ptKey = row?.company_name ? String(row.company_name) : 'Umum';
            byPt[ptKey] = round2((byPt[ptKey] || 0) + val);

            const name = String(row?.nama_penyedia || '-').trim() || '-';
            const key = name.toLowerCase();
            if (!vendorMap.has(key)) {
                vendorMap.set(key, {
                    key,
                    name,
                    items: [],
                    total: 0,
                    latestDate: null,
                    yearsSet: new Set(),
                    ptSet: new Set(),
                });
            }
            const group = vendorMap.get(key);
            group.items.push(row);
            group.total = round2(group.total + val);
            if (yearVal) group.yearsSet.add(yearVal);
            if (row?.company_name) group.ptSet.add(String(row.company_name));
            if (row?.tanggal && (!group.latestDate || row.tanggal > group.latestDate)) {
                group.latestDate = row.tanggal;
            }
        });

        const groups = Array.from(vendorMap.values()).map((g) => ({
            ...g,
            years: Array.from(g.yearsSet).sort((a, b) => Number(b) - Number(a)),
            ptNames: Array.from(g.ptSet),
        }));

        if (filterSort === 'terbesar') {
            groups.sort((a, b) => b.total - a.total);
        } else if (filterSort === 'terkecil') {
            groups.sort((a, b) => a.total - b.total);
        } else if (filterSort === 'terbaru') {
            groups.sort((a, b) => String(b.latestDate || '').localeCompare(String(a.latestDate || '')));
        } else {
            groups.sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
        }

        const sortedYears = Object.entries(byYear).sort(([a], [b]) => {
            if (a === 'Tanpa Tahun') return 1;
            if (b === 'Tanpa Tahun') return -1;
            return Number(b) - Number(a);
        });
        const sortedPts = Object.entries(byPt).sort(([, a], [, b]) => b - a);

        return {
            yearEntries: sortedYears,
            ptEntries: sortedPts,
            totalHutangKeseluruhan: totalSum,
            groupedVendors: groups,
        };
    }, [safeItems, filterSort]);

    const paginatedVendors = useMemo(
        () => groupedVendors.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
        [groupedVendors, currentPage]
    );

    const activeGroup = useMemo(() => {
        if (!activeVendorKey) return null;
        return groupedVendors.find((g) => g.key === activeVendorKey) || null;
    }, [activeVendorKey, groupedVendors]);

    useEffect(() => {
        if (activeVendorKey && !activeGroup) {
            setActiveVendorKey(null);
        }
    }, [activeVendorKey, activeGroup]);

    const yearOptions = useMemo(() => {
        const set = new Set();
        (availableYears || []).forEach((y) => {
            if (y) set.add(String(y));
        });
        const curY = new Date().getFullYear();
        for (let y = curY + 1; y >= Math.min(2020, curY - 4); y -= 1) {
            set.add(String(y));
        }
        return Array.from(set)
            .sort((a, b) => Number(b) - Number(a))
            .map((y) => ({ value: y, label: y }));
    }, [availableYears]);

    const companySelectOptions = useMemo(
        () => [
            { value: '', label: 'Semua / Tanpa PT Khusus' },
            ...(companies || []).map((c) => ({ value: String(c.id), label: c.name })),
        ],
        [companies]
    );

    const batchTotal = useMemo(
        () => round2(addRows.reduce((sum, r) => sum + toNumber(r.nilai), 0)),
        [addRows]
    );

    const formatDateTime = (dateString) => {
        if (!dateString) return '-';
        try {
            return (
                new Date(dateString).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                }) + ' WIB'
            );
        } catch {
            return '-';
        }
    };

    const applyFilter = (overrides = {}) => {
        const nextSearch = overrides.search !== undefined ? overrides.search : filterSearch;
        const nextPt = overrides.pt !== undefined ? overrides.pt : filterPt;
        const nextYear = overrides.year !== undefined ? overrides.year : filterYear;
        const nextSort = overrides.sort !== undefined ? overrides.sort : filterSort;

        setCurrentPage(1);
        router.get(
            route('payables.index'),
            {
                search: nextSearch,
                pt: Array.isArray(nextPt) ? nextPt.join(',') : nextPt,
                year: Array.isArray(nextYear) ? nextYear.join(',') : nextYear,
                sort: nextSort,
            },
            { preserveState: true, replace: true }
        );
    };

    const resetFilter = () => {
        setCurrentPage(1);
        setFilterSearch('');
        setFilterPt([]);
        setFilterYear([]);
        setFilterSort('');
        setMobileFiltersOpen(false);
        router.get(route('payables.index'), {}, { preserveState: true, replace: true });
    };

    const toggleYearCardFilter = (yearStr) => {
        if (yearStr === 'Tanpa Tahun') return;
        const exists = filterYear.includes(yearStr);
        const next = exists ? filterYear.filter((y) => y !== yearStr) : [...filterYear, yearStr];
        setFilterYear(next);
        applyFilter({ year: next });
    };

    const restoreVendorModal = () => {
        const key = returnVendorKeyRef.current;
        returnVendorKeyRef.current = null;
        if (key) {
            setActiveVendorKey(key);
        }
    };

    const openAddModal = (prefillName = '') => {
        if (prefillName && activeVendorKey) {
            returnVendorKeyRef.current = activeVendorKey;
            setActiveVendorKey(null);
        } else {
            returnVendorKeyRef.current = null;
        }
        setAddCompanyId('');
        setAddRows([emptyEntryRow(prefillName)]);
        setAddError('');
        setShowAddModal(true);
    };

    const closeAddModal = () => {
        if (submittingAdd) return;
        setShowAddModal(false);
        restoreVendorModal();
    };

    const updateAddRow = (idx, field, value) => {
        setAddRows((prev) =>
            prev.map((row, i) => {
                if (i !== idx) return row;
                if (field === 'tanggal') {
                    const derived = extractYearFromDate(value);
                    return { ...row, tanggal: value, tahun: derived || row.tahun };
                }
                if (field === 'tahun') {
                    const nextTanggal =
                        /^\d{4}$/.test(String(value)) && /^\d{4}-\d{2}-\d{2}$/.test(row.tanggal || '')
                            ? `${value}${row.tanggal.slice(4)}`
                            : row.tanggal;
                    return { ...row, tahun: value, tanggal: nextTanggal };
                }
                return { ...row, [field]: value };
            })
        );
        if (addError) setAddError('');
    };

    const removeAddRow = (idx) => {
        setAddRows((prev) =>
            prev.length > 1 ? prev.filter((_, i) => i !== idx) : [emptyEntryRow()]
        );
    };

    const handleSubmitAdd = (e) => {
        e.preventDefault();
        const nonEmpty = addRows.filter(
            (r) =>
                r.nama_penyedia.trim() !== '' ||
                r.tanggal.trim() !== '' ||
                r.no_inv.trim() !== '' ||
                toNumber(r.nilai) > 0
        );
        if (nonEmpty.length === 0) {
            setAddError('Isi minimal 1 baris data hutang.');
            return;
        }
        const missingIdx = nonEmpty.findIndex((r) => r.nama_penyedia.trim() === '');
        if (missingIdx !== -1) {
            setAddError(`Nama penyedia wajib diisi pada baris ${missingIdx + 1}.`);
            return;
        }

        setSubmittingAdd(true);
        setAddError('');
        router.post(
            route('payables.store'),
            {
                company_id: addCompanyId || null,
                items: nonEmpty,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowAddModal(false);
                    setAddRows([emptyEntryRow()]);
                    restoreVendorModal();
                    fireToast(`${nonEmpty.length} data hutang berhasil disimpan.`);
                },
                onError: (errors) => {
                    const firstMsg = Object.values(errors || {})[0];
                    setAddError(firstMsg || 'Gagal menyimpan data hutang.');
                },
                onFinish: () => setSubmittingAdd(false),
            }
        );
    };

    const openEditModal = (row) => {
        if (activeVendorKey) {
            returnVendorKeyRef.current = activeVendorKey;
            setActiveVendorKey(null);
        }
        setEditingRow(row);
        setEditForm({
            company_id: row.company_id ? String(row.company_id) : '',
            nama_penyedia: row.nama_penyedia || '',
            tanggal: row.tanggal || '',
            tahun: row.tahun ? String(row.tahun) : extractYearFromDate(row.tanggal),
            no_inv: row.no_inv || '',
            nilai: toInitialDecimalField(row.nilai),
        });
        setEditError('');
    };

    const closeEditModal = () => {
        if (submittingEdit) return;
        setEditingRow(null);
        restoreVendorModal();
    };

    const handleSubmitEdit = (e) => {
        e.preventDefault();
        if (!editingRow) return;
        if (editForm.nama_penyedia.trim() === '') {
            setEditError('Nama penyedia wajib diisi.');
            return;
        }

        setSubmittingEdit(true);
        setEditError('');
        router.put(
            route('payables.update', editingRow.id),
            {
                company_id: editForm.company_id || null,
                nama_penyedia: editForm.nama_penyedia,
                tanggal: editForm.tanggal || null,
                tahun: editForm.tahun || null,
                no_inv: editForm.no_inv || null,
                nilai: editForm.nilai,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingRow(null);
                    restoreVendorModal();
                    fireToast('Data hutang diperbarui.');
                },
                onError: (errors) => {
                    const firstMsg = Object.values(errors || {})[0];
                    setEditError(firstMsg || 'Gagal memperbarui data hutang.');
                },
                onFinish: () => setSubmittingEdit(false),
            }
        );
    };

    const handleDelete = (row) => {
        const prevVendorKey = activeVendorKey;
        if (prevVendorKey) {
            setActiveVendorKey(null);
        }
        const detailLabel = `${row.nama_penyedia}${row.no_inv ? ` (${row.no_inv})` : ''}`;

        Swal.fire({
            icon: 'warning',
            title: 'Hapus data hutang ini?',
            text: `${detailLabel}. Perubahan juga berlaku pada Data Hutang Pengajuan Direksi.`,
            showCancelButton: true,
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#b91c1c',
            cancelButtonColor: '#475569',
        }).then((result) => {
            if (!result.isConfirmed) {
                if (prevVendorKey) setActiveVendorKey(prevVendorKey);
                return;
            }
            setDeletingId(row.id);
            router.delete(route('payables.destroy', row.id), {
                preserveScroll: true,
                onSuccess: () => {
                    if (prevVendorKey) setActiveVendorKey(prevVendorKey);
                    fireToast('Data hutang dihapus.');
                },
                onError: () => {
                    if (prevVendorKey) setActiveVendorKey(prevVendorKey);
                },
                onFinish: () => setDeletingId(null),
            });
        });
    };

    const filterParams = {
        search: filterSearch,
        pt: Array.isArray(filterPt) ? filterPt.join(',') : filterPt,
        year: Array.isArray(filterYear) ? filterYear.join(',') : filterYear,
        sort: filterSort,
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-semibold text-lg sm:text-xl text-gray-800 leading-tight">Data Hutang</h2>}
        >
            <Head title="Data Hutang" />

            <datalist id="payables-vendor-list">
                {(vendorSuggestions || []).map((name) => (
                    <option key={name} value={name} />
                ))}
            </datalist>

            <div className="pb-6">
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    {/* Header & Actions */}
                    <div className="p-4 sm:p-5 lg:p-6 border-b border-gray-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3.5">
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                                <Wallet className="w-5 h-5 text-blue-600 shrink-0" />
                                <span className="truncate">Data Hutang Penyedia</span>
                            </h3>
                            <p className="text-xs text-gray-600 mt-0.5 tabular-nums">
                                Tersinkronisasi langsung dengan Pengajuan Direksi · {groupedVendors.length} penyedia ({safeItems.length} inv)
                            </p>
                        </div>
                        <div className="flex items-center gap-2.5 w-full md:w-auto">
                            <ExportDropdown
                                pdfRoute={route('payables.export.pdf', filterParams)}
                                excelRoute={route('payables.export.excel', filterParams)}
                                availableColumns={EXPORT_COLUMNS}
                                className="flex-1 md:flex-initial min-h-[44px] justify-center"
                            />
                            <PrimaryButton
                                type="button"
                                onClick={() => openAddModal('')}
                                className="flex-1 md:flex-initial justify-center min-h-[44px] whitespace-nowrap"
                            >
                                <Plus className="w-4 h-4 mr-1.5 shrink-0" />
                                Tambah
                            </PrimaryButton>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                            <div className="bg-slate-900 text-white border border-slate-800 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col justify-between min-w-0">
                                <div>
                                    <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                                        Total Semua Hutang
                                    </h4>
                                    <p className="text-xl sm:text-2xl font-extrabold text-white tabular-nums break-words mt-1.5 leading-snug">
                                        {formatRupiah(totalHutangKeseluruhan)}
                                    </p>
                                </div>
                                <p className="text-[11px] text-slate-300 mt-3 pt-2.5 border-t border-slate-800 leading-relaxed">
                                    Diperbarui: {formatDateTime(lastUpdated)}
                                </p>
                            </div>

                            <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-row sm:flex-col items-center sm:items-start justify-between gap-3 min-w-0">
                                <div className="min-w-0">
                                    <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                        Penyedia Berhutang
                                    </h4>
                                    <p className="text-xs text-gray-500 mt-1 tabular-nums">
                                        {safeItems.length} invoice tercatat
                                    </p>
                                </div>
                                <div className="flex items-baseline gap-1.5 shrink-0">
                                    <span className="text-3xl sm:text-4xl font-extrabold text-blue-700 tabular-nums">
                                        {groupedVendors.length}
                                    </span>
                                    <span className="text-xs sm:text-sm font-semibold text-gray-600">Penyedia</span>
                                </div>
                            </div>

                            <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col min-w-0">
                                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-gray-200">
                                    <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                                        Berdasarkan Tahun
                                    </h4>
                                    <span className="text-[11px] font-medium text-gray-500 tabular-nums">
                                        {yearEntries.length} tahun
                                    </span>
                                </div>
                                <div className="max-h-40 overflow-y-auto custom-scrollbar pr-0.5 divide-y divide-gray-100">
                                    {yearEntries.map(([year, amount]) => {
                                        const isYearSelected = filterYear.includes(year);
                                        return (
                                            <button
                                                key={year}
                                                type="button"
                                                onClick={() => toggleYearCardFilter(year)}
                                                disabled={year === 'Tanpa Tahun'}
                                                className={`w-full flex items-center justify-between gap-3 py-1.5 text-xs sm:text-sm rounded transition-colors ${
                                                    year === 'Tanpa Tahun'
                                                        ? 'cursor-default'
                                                        : 'cursor-pointer hover:bg-slate-50'
                                                }`}
                                            >
                                                <span
                                                    className={`font-semibold shrink-0 tabular-nums ${
                                                        isYearSelected ? 'text-blue-700 underline' : 'text-gray-600'
                                                    }`}
                                                >
                                                    {year}
                                                </span>
                                                <span className="font-bold text-gray-900 text-right tabular-nums break-words">
                                                    {formatRupiah(amount)}
                                                </span>
                                            </button>
                                        );
                                    })}
                                    {yearEntries.length === 0 && (
                                        <div className="text-xs text-gray-500 py-2">Belum ada rincian tahun.</div>
                                    )}
                                </div>
                            </div>

                            <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col min-w-0">
                                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-gray-200">
                                    <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                                        Berdasarkan PT
                                    </h4>
                                    <span className="text-[11px] font-medium text-gray-500 tabular-nums">
                                        {ptEntries.length} entitas
                                    </span>
                                </div>
                                <div className="max-h-40 overflow-y-auto custom-scrollbar pr-0.5 divide-y divide-gray-100">
                                    {ptEntries.map(([pt, amount]) => (
                                        <div
                                            key={pt}
                                            className="flex items-center justify-between gap-3 py-1.5 text-xs sm:text-sm"
                                        >
                                            <span className="text-gray-700 font-medium leading-snug min-w-0 break-words">
                                                {pt}
                                            </span>
                                            <span className="font-bold text-gray-900 text-right tabular-nums shrink-0">
                                                {formatRupiah(amount)}
                                            </span>
                                        </div>
                                    ))}
                                    {ptEntries.length === 0 && (
                                        <div className="text-xs text-gray-500 py-2">Belum ada rincian PT.</div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Filter Panel */}
                        <div className="bg-gray-50 border border-gray-200 p-3.5 sm:p-4 rounded-xl space-y-3">
                            {/* Mobile Quick Search & Filter Toggle */}
                            <div className="flex items-center gap-2 md:hidden">
                                <div className="relative flex-1 min-w-0">
                                    <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={filterSearch}
                                        onChange={(e) => setFilterSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
                                        placeholder="Cari penyedia atau no. inv..."
                                        className="w-full min-h-[44px] pl-9 pr-9 py-2 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 placeholder:text-gray-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-600"
                                    />
                                    {filterSearch && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFilterSearch('');
                                                applyFilter({ search: '' });
                                            }}
                                            aria-label="Hapus pencarian"
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 text-gray-500 hover:text-gray-800 rounded-lg cursor-pointer"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                                    aria-expanded={mobileFiltersOpen}
                                    className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                                        mobileFiltersOpen || activeAdvancedFilterCount > 0
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                                    }`}
                                >
                                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
                                    <span>Filter</span>
                                    {activeAdvancedFilterCount > 0 && (
                                        <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-white text-blue-700 text-[10px] font-bold tabular-nums">
                                            {activeAdvancedFilterCount}
                                        </span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => applyFilter()}
                                    aria-label="Cari data"
                                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shrink-0 shadow-sm transition-all cursor-pointer"
                                >
                                    <Search className="w-4 h-4" />
                                </button>
                            </div>

                            {/* Filter Grid */}
                            <div
                                className={`${
                                    mobileFiltersOpen
                                        ? 'grid animate-panel-enter pt-2 border-t border-gray-200 md:pt-0 md:border-t-0'
                                        : 'hidden'
                                } md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 items-end`}
                            >
                                <div className="hidden md:block">
                                    <InputLabel value="Cari Penyedia / No. Inv" />
                                    <TextInput
                                        type="text"
                                        className="w-full mt-1"
                                        placeholder="Nama penyedia atau no. inv..."
                                        value={filterSearch}
                                        onChange={(e) => setFilterSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
                                    />
                                </div>
                                <div>
                                    <InputLabel value="Filter Tahun" />
                                    <div className="mt-1">
                                        <MultiSelect
                                            options={yearOptions}
                                            value={filterYear}
                                            onChange={setFilterYear}
                                            placeholder="Semua Tahun"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <InputLabel value="Filter PT" />
                                    <div className="mt-1">
                                        <MultiSelect
                                            options={(companies || []).map((c) => ({
                                                value: String(c.id),
                                                label: c.name,
                                            }))}
                                            value={filterPt}
                                            onChange={setFilterPt}
                                            placeholder="Semua PT"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <InputLabel value="Urutkan" />
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={filterSort}
                                            onChange={(val) => setFilterSort(val)}
                                            searchable={false}
                                            options={[
                                                { value: '', label: 'Nama Penyedia (A-Z)' },
                                                { value: 'terbesar', label: 'Nominal Terbesar' },
                                                { value: 'terkecil', label: 'Nominal Terkecil' },
                                                { value: 'terbaru', label: 'Tanggal Terbaru' },
                                            ]}
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 sm:col-span-2 lg:col-span-3 xl:col-span-1">
                                    <PrimaryButton
                                        onClick={() => applyFilter()}
                                        type="button"
                                        className="min-h-[44px] justify-center"
                                    >
                                        Terapkan
                                    </PrimaryButton>
                                    <SecondaryButton
                                        onClick={resetFilter}
                                        type="button"
                                        className="min-h-[44px] justify-center"
                                    >
                                        Reset
                                    </SecondaryButton>
                                </div>
                            </div>
                        </div>

                        {/* Mobile Stacked List (1 row per supplier, tap for invoices) */}
                        <div className="block md:hidden border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
                            {paginatedVendors.length > 0 ? (
                                <>
                                    {paginatedVendors.map((group) => (
                                        <button
                                            key={group.key}
                                            type="button"
                                            onClick={() => setActiveVendorKey(group.key)}
                                            className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900 leading-snug break-words">
                                                    {group.name}
                                                </p>
                                                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                                    {group.years.length > 0 ? `${group.years.join(', ')} · ` : ''}
                                                    {group.items.length} inv
                                                    {group.latestDate
                                                        ? ` · ${dayjs(group.latestDate).format('DD MMM YYYY')}`
                                                        : ''}
                                                </p>
                                            </div>
                                            <div className="inline-flex items-center gap-1.5 shrink-0 tabular-nums">
                                                <span className="text-sm font-bold text-slate-900 whitespace-nowrap">
                                                    {formatRupiah(group.total)}
                                                </span>
                                                <ChevronRight className="w-4 h-4 text-slate-600" aria-hidden="true" />
                                            </div>
                                        </button>
                                    ))}
                                    <div className="px-4 py-3 bg-slate-50 flex items-center justify-between gap-2 tabular-nums">
                                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                            Total ({safeItems.length} inv)
                                        </span>
                                        <span className="text-sm font-black text-blue-700">
                                            {formatRupiah(totalHutangKeseluruhan)}
                                        </span>
                                    </div>
                                </>
                            ) : (
                                <div className="bg-white px-4 py-10 text-center space-y-3">
                                    <p className="text-sm font-medium text-slate-700">
                                        {hasAnyFilter
                                            ? 'Tidak ada data hutang yang cocok dengan filter.'
                                            : 'Belum ada data hutang.'}
                                    </p>
                                    {hasAnyFilter ? (
                                        <SecondaryButton type="button" onClick={resetFilter} className="min-h-[44px]">
                                            Reset Filter
                                        </SecondaryButton>
                                    ) : (
                                        <PrimaryButton
                                            type="button"
                                            onClick={() => openAddModal('')}
                                            className="min-h-[44px]"
                                        >
                                            <Plus className="w-4 h-4 mr-1.5" />
                                            Tambah Data
                                        </PrimaryButton>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Desktop Table (Matches Direksi Data Hutang columns + Tahun) */}
                        <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                                    <tr>
                                        <th className="px-4 py-3 w-12 text-center">No</th>
                                        <th className="px-4 py-3">Nama Penyedia</th>
                                        <th className="px-4 py-3 w-32 whitespace-nowrap">Tahun</th>
                                        <th className="px-4 py-3 text-center w-24 whitespace-nowrap">Invoice</th>
                                        <th className="px-4 py-3 w-36 whitespace-nowrap">Tgl Terbaru</th>
                                        <th className="px-4 py-3 text-right w-48 whitespace-nowrap">Total Nilai</th>
                                        <th className="px-3 py-3 w-10" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 bg-white">
                                    {paginatedVendors.length > 0 ? (
                                        paginatedVendors.map((group, idx) => (
                                            <tr
                                                key={group.key}
                                                tabIndex={0}
                                                onClick={() => setActiveVendorKey(group.key)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        setActiveVendorKey(group.key);
                                                    }
                                                }}
                                                className="hover:bg-slate-100 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                                            >
                                                <td className="px-4 py-3.5 text-center text-xs text-slate-600 tabular-nums">
                                                    {(currentPage - 1) * itemsPerPage + idx + 1}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="font-semibold text-slate-900">{group.name}</div>
                                                    {group.ptNames.length > 0 && (
                                                        <div className="text-xs text-slate-500 mt-0.5">
                                                            {group.ptNames.join(', ')}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-700 font-medium tabular-nums">
                                                    {group.years.length > 0 ? group.years.join(', ') : '-'}
                                                </td>
                                                <td className="px-4 py-3.5 text-center text-slate-700 font-medium whitespace-nowrap tabular-nums">
                                                    {group.items.length} inv
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap tabular-nums">
                                                    {group.latestDate
                                                        ? dayjs(group.latestDate).format('DD MMM YYYY')
                                                        : '-'}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                    {formatRupiah(group.total)}
                                                </td>
                                                <td className="px-3 py-3.5 text-right text-slate-600">
                                                    <ChevronRight className="w-4 h-4 inline-block" aria-hidden="true" />
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                                                {hasAnyFilter
                                                    ? 'Tidak ada data hutang yang cocok dengan filter.'
                                                    : 'Belum ada data hutang.'}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                                {groupedVendors.length > 0 && (
                                    <tfoot>
                                        <tr className="bg-slate-50 border-t-2 border-slate-200 tabular-nums">
                                            <td
                                                colSpan={3}
                                                className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-slate-700"
                                            >
                                                Total ({groupedVendors.length} penyedia)
                                            </td>
                                            <td className="px-4 py-3 text-center text-xs font-bold text-slate-800 whitespace-nowrap">
                                                {safeItems.length} inv
                                            </td>
                                            <td />
                                            <td className="px-4 py-3 text-right text-sm font-black text-blue-700 whitespace-nowrap">
                                                {formatRupiah(totalHutangKeseluruhan)}
                                            </td>
                                            <td />
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>
                    </div>

                    {groupedVendors.length > itemsPerPage && (
                        <ClientPagination
                            total={groupedVendors.length}
                            itemsPerPage={itemsPerPage}
                            currentPage={currentPage}
                            onPageChange={setCurrentPage}
                        />
                    )}
                </div>
            </div>

            {/* Modal Detail per Penyedia (Invoice List + Tahun) */}
            <Modal show={Boolean(activeGroup)} maxWidth="3xl" onClose={() => setActiveVendorKey(null)}>
                {activeGroup && (
                    <div className="p-4 sm:p-6 space-y-4">
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                            <div className="min-w-0">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 block">
                                    Data Hutang
                                </span>
                                <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                                    {activeGroup.name}
                                </h3>
                                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                    {activeGroup.items.length} inv
                                    {activeGroup.years.length > 0 ? ` · Tahun ${activeGroup.years.join(', ')}` : ''}
                                    {' · Total '}
                                    <span className="font-bold text-blue-700">{formatRupiah(activeGroup.total)}</span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveVendorKey(null)}
                                aria-label="Tutup"
                                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="max-h-[54vh] overflow-y-auto border border-slate-200 rounded-xl">
                            <div className="hidden sm:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600 sticky top-0">
                                        <tr>
                                            <th className="px-3.5 py-2.5 w-10 text-center">No</th>
                                            <th className="px-3.5 py-2.5 w-20 whitespace-nowrap">Tahun</th>
                                            <th className="px-3.5 py-2.5 whitespace-nowrap">Tanggal</th>
                                            <th className="px-3.5 py-2.5">No. Inv</th>
                                            <th className="px-3.5 py-2.5 text-right whitespace-nowrap">Nilai</th>
                                            <th className="px-3.5 py-2.5 text-center w-24">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {activeGroup.items.map((row, idx) => {
                                            const rowYear = row.tahun || extractYearFromDate(row.tanggal) || '-';
                                            return (
                                                <tr key={row.id} className="hover:bg-slate-50">
                                                    <td className="px-3.5 py-2.5 text-center text-xs text-slate-600 tabular-nums">
                                                        {idx + 1}
                                                    </td>
                                                    <td className="px-3.5 py-2.5 font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                                                        {rowYear}
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap tabular-nums">
                                                        {row.tanggal ? dayjs(row.tanggal).format('DD MMM YYYY') : '-'}
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-slate-800 tabular-nums">
                                                        <div>{row.no_inv || '-'}</div>
                                                        {row.company_name && (
                                                            <div className="text-[11px] text-slate-500">
                                                                {row.company_name}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                        {formatRupiah(row.nilai)}
                                                    </td>
                                                    <td className="px-3 py-1.5 text-center whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(row)}
                                                                title="Edit"
                                                                aria-label={`Edit baris ${idx + 1}`}
                                                                className="p-1.5 text-blue-700 hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer transition-colors"
                                                            >
                                                                <Edit className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={deletingId === row.id}
                                                                onClick={() => handleDelete(row)}
                                                                title="Hapus"
                                                                aria-label={`Hapus baris ${idx + 1}`}
                                                                className="p-1.5 text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg cursor-pointer transition-colors disabled:opacity-50"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-slate-50 border-t border-slate-300 tabular-nums">
                                            <td
                                                colSpan={4}
                                                className="px-3.5 py-2.5 text-right text-xs font-bold uppercase text-slate-700"
                                            >
                                                Total
                                            </td>
                                            <td className="px-3.5 py-2.5 text-right font-black text-blue-700 whitespace-nowrap">
                                                {formatRupiah(activeGroup.total)}
                                            </td>
                                            <td />
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* Mobile Invoice Cards */}
                            <div className="block sm:hidden divide-y divide-slate-200 bg-white">
                                {activeGroup.items.map((row, idx) => {
                                    const rowYear = row.tahun || extractYearFromDate(row.tanggal);
                                    return (
                                        <div key={row.id} className="p-3.5 space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="text-xs text-slate-700 tabular-nums min-w-0">
                                                    <span className="font-semibold text-slate-900 block">
                                                        {row.no_inv || `Invoice ${idx + 1}`}
                                                    </span>
                                                    <span>
                                                        {rowYear ? `Tahun ${rowYear}` : 'Tanpa Tahun'}
                                                        {row.tanggal
                                                            ? ` · ${dayjs(row.tanggal).format('DD MMM YYYY')}`
                                                            : ''}
                                                    </span>
                                                    {row.company_name && (
                                                        <span className="block text-[11px] text-slate-500 mt-0.5">
                                                            {row.company_name}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-xs font-bold text-slate-900 whitespace-nowrap tabular-nums shrink-0">
                                                    {formatRupiah(row.nilai)}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(row)}
                                                    className="flex-1 min-h-[40px] px-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                                >
                                                    <Edit className="w-3.5 h-3.5 text-blue-700" />
                                                    <span>Edit</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={deletingId === row.id}
                                                    onClick={() => handleDelete(row)}
                                                    aria-label={`Hapus baris ${idx + 1}`}
                                                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                                <div className="px-3.5 py-2.5 bg-slate-50 flex items-center justify-between tabular-nums">
                                    <span className="text-xs font-bold uppercase text-slate-700">Total</span>
                                    <span className="text-sm font-black text-blue-700">
                                        {formatRupiah(activeGroup.total)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => openAddModal(activeGroup.name)}
                                className="min-h-[44px] px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" aria-hidden="true" />
                                <span>Tambah Invoice</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveVendorKey(null)}
                                className="min-h-[44px] px-5 bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-sm font-semibold rounded-xl cursor-pointer"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Modal Tambah Batch */}
            <Modal show={showAddModal} maxWidth="4xl" onClose={closeAddModal}>
                <form onSubmit={handleSubmitAdd} className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900">Tambah Data Hutang</h3>
                        <button
                            type="button"
                            onClick={closeAddModal}
                            aria-label="Tutup modal"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {companies.length > 0 && (
                        <div className="max-w-sm">
                            <InputLabel value="Nama PT (Opsional)" />
                            <div className="mt-1">
                                <CustomSelect
                                    value={addCompanyId}
                                    onChange={setAddCompanyId}
                                    options={companySelectOptions}
                                    placeholder="Semua / Tanpa PT Khusus"
                                />
                            </div>
                        </div>
                    )}

                    <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                        <div className="hidden md:grid md:grid-cols-12 gap-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            <div className="col-span-4">Nama Penyedia</div>
                            <div className="col-span-2">Tanggal</div>
                            <div className="col-span-1">Tahun</div>
                            <div className="col-span-2">No. Inv</div>
                            <div className="col-span-2 text-right">Nilai (Rp)</div>
                            <div className="col-span-1" />
                        </div>

                        {addRows.map((row, idx) => (
                            <div
                                key={idx}
                                className="grid grid-cols-1 md:grid-cols-12 gap-2 p-3 md:p-0 bg-slate-50 md:bg-transparent border border-slate-200 md:border-0 rounded-xl items-center"
                            >
                                <div className="md:col-span-4">
                                    <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        Nama Penyedia
                                    </label>
                                    <input
                                        type="text"
                                        list="payables-vendor-list"
                                        value={row.nama_penyedia}
                                        onChange={(e) => updateAddRow(idx, 'nama_penyedia', e.target.value)}
                                        placeholder="Nama penyedia"
                                        className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        Tanggal
                                    </label>
                                    <input
                                        type="date"
                                        value={row.tanggal}
                                        onChange={(e) => updateAddRow(idx, 'tanggal', e.target.value)}
                                        className="w-full min-h-[44px] md:min-h-[40px] px-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                    />
                                </div>
                                <div className="md:col-span-1">
                                    <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        Tahun
                                    </label>
                                    <input
                                        type="number"
                                        min="1900"
                                        max="2100"
                                        value={row.tahun}
                                        onChange={(e) => updateAddRow(idx, 'tahun', e.target.value)}
                                        placeholder="2026"
                                        className="w-full min-h-[44px] md:min-h-[40px] px-2 text-sm text-center text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        No. Inv
                                    </label>
                                    <input
                                        type="text"
                                        value={row.no_inv}
                                        onChange={(e) => updateAddRow(idx, 'no_inv', e.target.value)}
                                        placeholder="No. invoice"
                                        className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        Nilai (Rp)
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={row.nilai}
                                        onChange={(e) =>
                                            updateAddRow(idx, 'nilai', formatDigitsId(e.target.value, true))
                                        }
                                        placeholder="0"
                                        className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-right text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                    />
                                </div>
                                <div className="md:col-span-1 flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => removeAddRow(idx)}
                                        aria-label={`Hapus baris ${idx + 1}`}
                                        className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl transition-colors cursor-pointer"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={() =>
                                setAddRows((prev) => [
                                    ...prev,
                                    emptyEntryRow(prev[prev.length - 1]?.nama_penyedia || ''),
                                ])
                            }
                            className="min-h-[40px] px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Baris</span>
                        </button>
                        <div className="text-right tabular-nums">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                                Total Input
                            </span>
                            <span className="text-sm sm:text-base font-black text-blue-700">
                                {formatRupiah(batchTotal)}
                            </span>
                        </div>
                    </div>

                    {addError && (
                        <div
                            role="alert"
                            className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs sm:text-sm font-semibold text-red-700"
                        >
                            {addError}
                        </div>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-slate-200">
                        <SecondaryButton
                            type="button"
                            onClick={closeAddModal}
                            disabled={submittingAdd}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            Batal
                        </SecondaryButton>
                        <PrimaryButton
                            type="submit"
                            disabled={submittingAdd}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            {submittingAdd ? 'Menyimpan...' : 'Simpan Data'}
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>

            {/* Modal Edit 1 Invoice */}
            <Modal show={Boolean(editingRow)} maxWidth="lg" onClose={closeEditModal}>
                <form onSubmit={handleSubmitEdit} className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900">Edit Data Hutang</h3>
                        <button
                            type="button"
                            onClick={closeEditModal}
                            aria-label="Tutup modal"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="space-y-3.5">
                        {companies.length > 0 && (
                            <div>
                                <InputLabel value="Nama PT (Opsional)" />
                                <div className="mt-1">
                                    <CustomSelect
                                        value={editForm.company_id}
                                        onChange={(val) => setEditForm((prev) => ({ ...prev, company_id: val }))}
                                        options={companySelectOptions}
                                        placeholder="Semua / Tanpa PT Khusus"
                                    />
                                </div>
                            </div>
                        )}

                        <div>
                            <InputLabel value="Nama Penyedia *" />
                            <input
                                type="text"
                                list="payables-vendor-list"
                                value={editForm.nama_penyedia}
                                onChange={(e) =>
                                    setEditForm((prev) => ({ ...prev, nama_penyedia: e.target.value }))
                                }
                                placeholder="Nama penyedia"
                                className="mt-1 w-full min-h-[44px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <InputLabel value="Tanggal" />
                                <input
                                    type="date"
                                    value={editForm.tanggal}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        const derived = extractYearFromDate(val);
                                        setEditForm((prev) => ({
                                            ...prev,
                                            tanggal: val,
                                            tahun: derived || prev.tahun,
                                        }));
                                    }}
                                    className="mt-1 w-full min-h-[44px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                />
                            </div>
                            <div>
                                <InputLabel value="Tahun" />
                                <input
                                    type="number"
                                    min="1900"
                                    max="2100"
                                    value={editForm.tahun}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setEditForm((prev) => ({
                                            ...prev,
                                            tahun: val,
                                            tanggal:
                                                /^\d{4}$/.test(String(val)) &&
                                                /^\d{4}-\d{2}-\d{2}$/.test(prev.tanggal || '')
                                                    ? `${val}${prev.tanggal.slice(4)}`
                                                    : prev.tanggal,
                                        }));
                                    }}
                                    placeholder="2026"
                                    className="mt-1 w-full min-h-[44px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <InputLabel value="No. Invoice" />
                                <input
                                    type="text"
                                    value={editForm.no_inv}
                                    onChange={(e) => setEditForm((prev) => ({ ...prev, no_inv: e.target.value }))}
                                    placeholder="No. invoice"
                                    className="mt-1 w-full min-h-[44px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                />
                            </div>
                            <div>
                                <InputLabel value="Nilai (Rp)" />
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    value={editForm.nilai}
                                    onChange={(e) =>
                                        setEditForm((prev) => ({
                                            ...prev,
                                            nilai: formatDigitsId(e.target.value, true),
                                        }))
                                    }
                                    placeholder="0"
                                    className="mt-1 w-full min-h-[44px] px-3 text-sm text-right text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                />
                            </div>
                        </div>
                    </div>

                    {editError && (
                        <div
                            role="alert"
                            className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs sm:text-sm font-semibold text-red-700"
                        >
                            {editError}
                        </div>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-slate-200">
                        <SecondaryButton
                            type="button"
                            onClick={closeEditModal}
                            disabled={submittingEdit}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            Batal
                        </SecondaryButton>
                        <PrimaryButton
                            type="submit"
                            disabled={submittingEdit}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            {submittingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}
