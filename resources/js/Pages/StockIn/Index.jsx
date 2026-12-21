import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Head, Link, useForm, usePage, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import SearchableSelect from '@/Components/SearchableSelect';
import CustomSelect from '@/Components/CustomSelect';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import useEscapeKey from '@/Hooks/useEscapeKey';
import Swal from 'sweetalert2';
import {
    Plus,
    Search,
    Edit,
    Trash2,
    PackagePlus,
    Boxes,
    Banknote,
    ClipboardList,
    Box,
    Calendar,
    Building2,
    RotateCcw,
    X,
    ArrowRight,
} from 'lucide-react';

const MONTH_OPTIONS = [
    { value: '', label: 'Semua Bulan' },
    { value: '1', label: 'Januari' },
    { value: '2', label: 'Februari' },
    { value: '3', label: 'Maret' },
    { value: '4', label: 'April' },
    { value: '5', label: 'Mei' },
    { value: '6', label: 'Juni' },
    { value: '7', label: 'Juli' },
    { value: '8', label: 'Agustus' },
    { value: '9', label: 'September' },
    { value: '10', label: 'Oktober' },
    { value: '11', label: 'November' },
    { value: '12', label: 'Desember' },
];

const EXPORT_COLUMNS = [
    'No',
    'Tgl Masuk',
    'No. PO / Faktur',
    'Nama Barang',
    'AKL/AKD',
    'Qty',
    'Satuan',
    'Harga Beli',
    'Total Nilai',
    'Penyedia',
    'Tgl PO',
    'Keterangan',
];

const getTodayDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatDateId = (dateStr) => {
    if (!dateStr) return '-';
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = parseInt(parts[1], 10) - 1;
    if (mIdx < 0 || mIdx > 11) return dateStr;
    return `${parseInt(parts[2], 10)} ${months[mIdx]} ${parts[0]}`;
};

const formatRp = (val) => {
    const num = Number(val) || 0;
    const hasDec = Math.abs(num - Math.round(num)) > 0.001;
    return `Rp ${new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: hasDec ? 2 : 0,
        maximumFractionDigits: hasDec ? 2 : 0,
    }).format(num)}`;
};

const formatNumber = (val) => new Intl.NumberFormat('id-ID').format(Number(val) || 0);

const parseFlexiblePrice = (raw) => {
    if (raw === null || raw === undefined || raw === '') return 0;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
    let str = String(raw).replace(/[^0-9.,-]/g, '').trim();
    if (!str || str === '-') return 0;
    const hasDot = str.includes('.');
    const hasComma = str.includes(',');
    if (hasDot && hasComma) {
        if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
            str = str.replace(/\./g, '').replace(',', '.');
        } else {
            str = str.replace(/,/g, '');
        }
    } else if (hasComma) {
        if ((str.match(/,/g) || []).length > 1 || /^-?[1-9]\d{0,2},\d{3}$/.test(str)) {
            str = str.replace(/,/g, '');
        } else {
            str = str.replace(',', '.');
        }
    } else if (hasDot) {
        if ((str.match(/\./g) || []).length > 1 || /^-?[1-9]\d{0,2}\.\d{3}$/.test(str)) {
            str = str.replace(/\./g, '');
        }
    }
    const parsed = parseFloat(str);
    return Number.isFinite(parsed) ? parsed : 0;
};

const formatPriceInput = (raw) => {
    const cleaned = String(raw ?? '').replace(/[^0-9,]/g, '');
    if (!cleaned) return '';
    const commaIdx = cleaned.indexOf(',');
    const intPart = (commaIdx >= 0 ? cleaned.slice(0, commaIdx) : cleaned).replace(/^0+(?=\d)/, '');
    const decPart = commaIdx >= 0 ? cleaned.slice(commaIdx + 1).replace(/,/g, '').slice(0, 2) : null;
    const formattedInt = intPart ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '0';
    return decPart !== null ? `${formattedInt},${decPart}` : formattedInt;
};

const formatInitialPrice = (val) => {
    if (val === null || val === undefined || val === '') return '';
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return '';
    const hasDec = Math.abs(num - Math.round(num)) > 0.001;
    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: hasDec ? 2 : 0,
        maximumFractionDigits: hasDec ? 2 : 0,
    }).format(num);
};

export default function Index({
    items = [],
    warehouseStocks = [],
    providers = [],
    availableYears = [],
    summary = {},
    filters = {},
    autoOpenCreate = false,
    prefillStockId = '',
}) {
    const { auth } = usePage().props;

    const [filterData, setFilterData] = useState({
        search: filters?.search || '',
        provider_id: filters?.provider_id || '',
        bulan: filters?.bulan || '',
        tahun: filters?.tahun || '',
    });

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(50);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const hasAutoOpenedRef = useRef(false);

    useEscapeKey(isModalOpen, () => closeModal());

    const { data, setData, post, put, delete: destroy, processing, errors, reset, clearErrors } = useForm({
        mode: 'existing',
        warehouse_stock_id: '',
        item_name: '',
        item_code: '',
        category: '',
        location: '',
        minimum_stock: '',
        incoming_date: getTodayDate(),
        po_date: '',
        reference_no: '',
        quantity: '1',
        unit: '',
        unit_price: '',
        provider_name: '',
        notes: '',
    });

    const stockMap = useMemo(() => {
        const map = new Map();
        (warehouseStocks || []).forEach((s) => map.set(String(s.id), s));
        return map;
    }, [warehouseStocks]);

    const stockOptions = useMemo(
        () =>
            (warehouseStocks || []).map((s) => ({
                value: String(s.id),
                label: `${s.name}${s.code ? ` [${s.code}]` : ''} (Stok: ${formatNumber(s.quantity)}${s.unit ? ` ${s.unit}` : ''})`,
            })),
        [warehouseStocks]
    );

    const providerFilterOptions = useMemo(
        () => [
            { value: '', label: 'Semua Penyedia' },
            ...(providers || []).map((p) => ({ value: String(p.id), label: p.name })),
        ],
        [providers]
    );

    const yearOptions = useMemo(
        () => [
            { value: '', label: 'Semua Tahun' },
            ...(availableYears || []).map((y) => ({ value: String(y), label: String(y) })),
        ],
        [availableYears]
    );

    const openCreateModal = (preStockId = '') => {
        setEditingItem(null);
        clearErrors();
        const picked = preStockId ? stockMap.get(String(preStockId)) : null;
        setData({
            mode: warehouseStocks.length > 0 ? 'existing' : 'new',
            warehouse_stock_id: picked ? String(picked.id) : '',
            item_name: '',
            item_code: '',
            category: '',
            location: '',
            minimum_stock: '',
            incoming_date: getTodayDate(),
            po_date: '',
            reference_no: '',
            quantity: '1',
            unit: picked?.unit || '',
            unit_price: picked?.price ? formatInitialPrice(picked.price) : '',
            provider_name: picked?.provider_name || '',
            notes: '',
        });
        setIsModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            mode: 'existing',
            warehouse_stock_id: item.warehouse_stock_id ? String(item.warehouse_stock_id) : '',
            item_name: item.item_name || '',
            item_code: item.item_code || '',
            category: item.category || '',
            location: '',
            minimum_stock: '',
            incoming_date: item.incoming_date || getTodayDate(),
            po_date: item.po_date || '',
            reference_no: item.reference_no || '',
            quantity: String(item.quantity || 1),
            unit: item.unit || '',
            unit_price: formatInitialPrice(item.unit_price),
            provider_name: item.provider_name || '',
            notes: item.notes || '',
        });
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingItem(null);
        reset();
        clearErrors();
    };

    useEffect(() => {
        if (autoOpenCreate && !hasAutoOpenedRef.current) {
            hasAutoOpenedRef.current = true;
            openCreateModal(prefillStockId);
        }
    }, [autoOpenCreate, prefillStockId]);

    useEffect(() => {
        setCurrentPage(1);
    }, [items.length]);

    const handleSelectWarehouseStock = (val) => {
        const picked = stockMap.get(String(val));
        setData((prev) => ({
            ...prev,
            warehouse_stock_id: val ? String(val) : '',
            unit: picked?.unit || prev.unit,
            unit_price: prev.unit_price || (picked?.price ? formatInitialPrice(picked.price) : ''),
            provider_name: prev.provider_name || picked?.provider_name || '',
        }));
    };

    const selectedStock = data.warehouse_stock_id ? stockMap.get(String(data.warehouse_stock_id)) : null;
    const qtyNumber = Math.max(0, parseInt(String(data.quantity || '0'), 10) || 0);
    const priceNumber = parseFlexiblePrice(data.unit_price);
    const liveTotalNilai = Math.round(qtyNumber * priceNumber * 100) / 100;

    const projectedStockQty = useMemo(() => {
        if (!selectedStock) return null;
        const base = Number(selectedStock.quantity) || 0;
        if (editingItem) {
            const sameItem = String(editingItem.warehouse_stock_id) === String(selectedStock.id);
            const oldQty = Number(editingItem.quantity) || 0;
            return sameItem ? Math.max(0, base + (qtyNumber - oldQty)) : base + qtyNumber;
        }
        return base + qtyNumber;
    }, [selectedStock, qtyNumber, editingItem]);

    const buildFilterQuery = (next) => {
        const params = {};
        if (next.search?.trim()) params.search = next.search.trim();
        if (next.provider_id) params.provider_id = next.provider_id;
        if (next.bulan) params.bulan = next.bulan;
        if (next.tahun) params.tahun = next.tahun;
        return params;
    };

    const visitWithFilters = (next) => {
        router.get(route('stock-in.index'), buildFilterQuery(next), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const applyFilter = (key, value) => {
        const next = { ...filterData, [key]: value };
        setFilterData(next);
        visitWithFilters(next);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        visitWithFilters(filterData);
    };

    const resetFilters = () => {
        const empty = { search: '', provider_id: '', bulan: '', tahun: '' };
        setFilterData(empty);
        visitWithFilters(empty);
    };

    const hasActiveFilters = Boolean(
        filterData.search?.trim() || filterData.provider_id || filterData.bulan || filterData.tahun
    );

    const exportQueryString = useMemo(() => {
        const qs = new URLSearchParams(buildFilterQuery(filterData)).toString();
        return qs ? `?${qs}` : '';
    }, [filterData]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => {
                closeModal();
            },
        };

        if (editingItem) {
            put(route('stock-in.update', editingItem.id), options);
        } else {
            post(route('stock-in.store'), options);
        }
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: 'Hapus data barang masuk?',
            text: `Stok gudang untuk "${item.item_name}" akan dikurangi kembali sebesar ${formatNumber(item.quantity)} ${item.unit || ''}.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((res) => {
            if (res.isConfirmed) {
                destroy(route('stock-in.destroy', item.id), { preserveScroll: true });
            }
        });
    };

    const pagedItems = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return items.slice(start, start + itemsPerPage);
    }, [items, currentPage, itemsPerPage]);

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">Barang Masuk</h2>}
        >
            <Head title="Barang Masuk" />

            <div className="pb-8 pt-0 space-y-5">
                {/* Top Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <PackagePlus className="w-6 h-6 text-blue-600 shrink-0" />
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
                            Data Barang Masuk
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <ExportDropdown
                            pdfRoute={`${route('stock-in.export.pdf')}${exportQueryString}`}
                            excelRoute={`${route('stock-in.export.excel')}${exportQueryString}`}
                            availableColumns={EXPORT_COLUMNS}
                            className="min-h-[44px]"
                        />
                        <Link
                            href={route('warehouse-stocks.index')}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-sm font-semibold transition-colors"
                        >
                            <Box className="w-4 h-4 text-slate-500" />
                            <span>Stok Gudang</span>
                        </Link>
                        <button
                            type="button"
                            onClick={() => openCreateModal()}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors cursor-pointer flex-1 sm:flex-none"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Catat Barang Masuk</span>
                        </button>
                    </div>
                </div>

                {/* Summary KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Total Transaksi</span>
                            <ClipboardList className="w-4 h-4 text-blue-600 shrink-0" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
                            {formatNumber(summary.total_transaksi || 0)}
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Total Qty Masuk</span>
                            <Boxes className="w-4 h-4 text-emerald-600 shrink-0" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
                            +{formatNumber(summary.total_qty || 0)}
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Total Nilai Beli</span>
                            <Banknote className="w-4 h-4 text-blue-600 shrink-0" />
                        </div>
                        <p className="text-lg sm:text-xl font-bold text-slate-900 tabular-nums break-words">
                            {formatRp(summary.total_nilai || 0)}
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Jenis Barang</span>
                            <Box className="w-4 h-4 text-slate-600 shrink-0" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
                            {formatNumber(summary.unique_items || 0)}
                        </p>
                    </div>
                </div>

                {/* Filter Bar */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm relative z-20">
                    <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
                        <div className="relative sm:col-span-2 lg:col-span-4">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={filterData.search}
                                onChange={(e) => setFilterData((prev) => ({ ...prev, search: e.target.value }))}
                                placeholder="Cari nama barang, no. PO/faktur, penyedia..."
                                className="w-full pl-10 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                            />
                        </div>

                        <div className="lg:col-span-3">
                            <SearchableSelect
                                options={providerFilterOptions}
                                value={filterData.provider_id}
                                onChange={(val) => applyFilter('provider_id', val)}
                                icon={Building2}
                                placeholder="Semua Penyedia"
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <CustomSelect
                                options={MONTH_OPTIONS}
                                value={filterData.bulan}
                                onChange={(val) => applyFilter('bulan', val)}
                                icon={Calendar}
                                searchable={false}
                                placeholder="Semua Bulan"
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <CustomSelect
                                options={yearOptions}
                                value={filterData.tahun}
                                onChange={(val) => applyFilter('tahun', val)}
                                icon={Calendar}
                                searchable={false}
                                placeholder="Semua Tahun"
                            />
                        </div>

                        <div className="flex items-center gap-2 lg:col-span-1 justify-end">
                            <button
                                type="submit"
                                className="flex-1 lg:flex-none px-4 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                            >
                                Cari
                            </button>
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    title="Reset Filter"
                                    aria-label="Reset Filter"
                                    className="inline-flex items-center justify-center min-w-[42px] min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
                                >
                                    <RotateCcw className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </form>
                </div>

                {/* Data List Container */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                        <span className="text-sm font-semibold text-slate-800">Riwayat Barang Masuk</span>
                        <span className="text-xs font-semibold text-slate-600 tabular-nums">
                            {formatNumber(items.length)} data
                        </span>
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm text-left text-slate-700">
                            <thead className="text-xs font-semibold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3.5 whitespace-nowrap">Tgl Masuk</th>
                                    <th className="px-4 py-3.5">Nama Barang</th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Qty</th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Harga Beli</th>
                                    <th className="px-4 py-3.5">Penyedia</th>
                                    <th className="px-4 py-3.5 whitespace-nowrap">PO / Faktur</th>
                                    <th className="px-4 py-3.5">Keterangan</th>
                                    <th className="px-4 py-3.5 text-center whitespace-nowrap">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {pagedItems.length > 0 ? (
                                    pagedItems.map((item) => (
                                        <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-900 tabular-nums">
                                                {formatDateId(item.incoming_date)}
                                            </td>
                                            <td className="px-4 py-3.5 min-w-[200px]">
                                                <div className="font-semibold text-slate-900 leading-snug">
                                                    {item.item_name}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-xs text-slate-500">
                                                    {item.item_code && <span>AKL/AKD: {item.item_code}</span>}
                                                    {item.stock_current_qty !== null && (
                                                        <span className="text-blue-700 font-medium tabular-nums">
                                                            Stok kini: {formatNumber(item.stock_current_qty)} {item.unit || ''}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                <span className="font-bold text-emerald-700 tabular-nums">
                                                    +{formatNumber(item.quantity)}
                                                </span>
                                                {item.unit && (
                                                    <span className="ml-1 text-xs text-slate-500">{item.unit}</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                                                <div className="font-semibold text-slate-900">
                                                    {item.unit_price !== null ? formatRp(item.unit_price) : '-'}
                                                </div>
                                                {item.total_price > 0 && (
                                                    <div className="text-xs text-slate-500">
                                                        Total: {formatRp(item.total_price)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span className="text-slate-800">{item.provider_name || '-'}</span>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <div className="font-medium text-slate-800">
                                                    {item.reference_no || '-'}
                                                </div>
                                                {item.po_date && (
                                                    <div className="text-xs text-slate-500 tabular-nums">
                                                        PO: {formatDateId(item.po_date)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 max-w-[200px]">
                                                <p className="text-xs text-slate-600 line-clamp-2 whitespace-pre-wrap">
                                                    {item.notes || '-'}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        title="Edit"
                                                        aria-label="Edit barang masuk"
                                                        className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(item)}
                                                        title="Hapus"
                                                        aria-label="Hapus barang masuk"
                                                        className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="8" className="px-6 py-12 text-center text-slate-500">
                                            Belum ada data barang masuk.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Stacked Cards */}
                    <div className="md:hidden divide-y divide-slate-100">
                        {pagedItems.length > 0 ? (
                            pagedItems.map((item) => (
                                <div key={item.id} className="p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-xs font-medium text-slate-500 tabular-nums">
                                                {formatDateId(item.incoming_date)}
                                                {item.reference_no ? ` · ${item.reference_no}` : ''}
                                            </p>
                                            <h3 className="font-bold text-slate-900 text-sm leading-snug mt-0.5 break-words">
                                                {item.item_name}
                                            </h3>
                                            {item.item_code && (
                                                <p className="text-xs text-slate-500 mt-0.5">AKL/AKD: {item.item_code}</p>
                                            )}
                                        </div>
                                        <div className="text-right shrink-0">
                                            <span className="inline-block text-sm font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg tabular-nums">
                                                +{formatNumber(item.quantity)} {item.unit || ''}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                                        <div>
                                            <span className="text-slate-500 block">Penyedia</span>
                                            <span className="font-semibold text-slate-800 break-words">
                                                {item.provider_name || '-'}
                                            </span>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-slate-500 block">Harga Beli</span>
                                            <span className="font-semibold text-slate-900 tabular-nums">
                                                {item.unit_price !== null ? formatRp(item.unit_price) : '-'}
                                            </span>
                                        </div>
                                        {item.po_date && (
                                            <div>
                                                <span className="text-slate-500 block">Tgl PO</span>
                                                <span className="font-medium text-slate-800 tabular-nums">
                                                    {formatDateId(item.po_date)}
                                                </span>
                                            </div>
                                        )}
                                        {item.total_price > 0 && (
                                            <div className={item.po_date ? 'text-right' : 'col-span-2 flex justify-between'}>
                                                <span className="text-slate-500">Total Nilai</span>
                                                <span className="font-bold text-slate-900 tabular-nums">
                                                    {formatRp(item.total_price)}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {item.notes && (
                                        <p className="text-xs text-slate-600 whitespace-pre-wrap">{item.notes}</p>
                                    )}

                                    <div className="flex items-center justify-between gap-2 pt-1">
                                        <span className="text-xs text-blue-700 font-medium tabular-nums">
                                            {item.stock_current_qty !== null
                                                ? `Stok kini: ${formatNumber(item.stock_current_qty)} ${item.unit || ''}`
                                                : ''}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(item)}
                                                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                                            >
                                                <Edit className="w-3.5 h-3.5" />
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item)}
                                                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                Hapus
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="px-6 py-12 text-center text-sm text-slate-500">
                                Belum ada data barang masuk.
                            </div>
                        )}
                    </div>

                    {items.length > 0 && (
                        <div className="border-t border-slate-100">
                            <ClientPagination
                                total={items.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage}
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Modal Tambah / Edit Barang Masuk */}
            <Modal show={isModalOpen} onClose={closeModal} maxWidth="2xl">
                <form onSubmit={handleSubmit} className="p-5 sm:p-6">
                    <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
                        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                            <PackagePlus className="w-5 h-5 text-blue-600" />
                            {editingItem ? 'Edit Barang Masuk' : 'Catat Barang Masuk'}
                        </h3>
                        <button
                            type="button"
                            onClick={closeModal}
                            aria-label="Tutup"
                            className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1 custom-scrollbar">
                        {/* Mode Toggle (Create Only) */}
                        {!editingItem && (
                            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => setData('mode', 'existing')}
                                    className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                                        data.mode === 'existing'
                                            ? 'bg-white text-blue-700 shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Pilih dari Stok Gudang
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setData((prev) => ({
                                            ...prev,
                                            mode: 'new',
                                            warehouse_stock_id: '',
                                        }));
                                    }}
                                    className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                                        data.mode === 'new'
                                            ? 'bg-white text-blue-700 shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Barang Baru
                                </button>
                            </div>
                        )}

                        {/* Item Picker or New Item Fields */}
                        {data.mode === 'existing' || editingItem ? (
                            <div>
                                <InputLabel htmlFor="warehouse_stock_id" value="Nama Barang (Stok Gudang)" required />
                                <div className="mt-1">
                                    <SearchableSelect
                                        options={stockOptions}
                                        value={data.warehouse_stock_id}
                                        onChange={handleSelectWarehouseStock}
                                        placeholder="Cari & pilih barang dari Stok Gudang..."
                                    />
                                </div>
                                <InputError message={errors.warehouse_stock_id} className="mt-1.5" />

                                {selectedStock && (
                                    <div className="mt-2.5 px-3.5 py-2.5 bg-blue-50 border border-blue-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <span className="text-slate-700">
                                            Stok saat ini:{' '}
                                            <strong className="text-slate-900 tabular-nums">
                                                {formatNumber(selectedStock.quantity)} {selectedStock.unit || ''}
                                            </strong>
                                        </span>
                                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700 tabular-nums">
                                            <ArrowRight className="w-3.5 h-3.5" />
                                            Setelah disimpan: {formatNumber(projectedStockQty)} {data.unit || selectedStock.unit || ''}
                                        </span>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                                <div className="sm:col-span-2">
                                    <InputLabel htmlFor="item_name" value="Nama Barang Baru" required />
                                    <TextInput
                                        id="item_name"
                                        type="text"
                                        value={data.item_name}
                                        onChange={(e) => setData('item_name', e.target.value)}
                                        placeholder="Masukkan nama barang baru..."
                                        className="mt-1 block w-full"
                                        required
                                    />
                                    <InputError message={errors.item_name} className="mt-1.5" />
                                </div>
                                <div>
                                    <InputLabel htmlFor="item_code" value="AKL / AKD" />
                                    <TextInput
                                        id="item_code"
                                        type="text"
                                        value={data.item_code}
                                        onChange={(e) => setData('item_code', e.target.value)}
                                        className="mt-1 block w-full"
                                    />
                                </div>
                                <div>
                                    <InputLabel htmlFor="category" value="Kategori" />
                                    <TextInput
                                        id="category"
                                        type="text"
                                        value={data.category}
                                        onChange={(e) => setData('category', e.target.value)}
                                        placeholder="BMHP / ALAT / lainnya"
                                        className="mt-1 block w-full"
                                    />
                                </div>
                                <div>
                                    <InputLabel htmlFor="location" value="Lokasi Gudang" />
                                    <TextInput
                                        id="location"
                                        type="text"
                                        value={data.location}
                                        onChange={(e) => setData('location', e.target.value)}
                                        className="mt-1 block w-full"
                                    />
                                </div>
                                <div>
                                    <InputLabel htmlFor="minimum_stock" value="Batas Minimum Stok" />
                                    <TextInput
                                        id="minimum_stock"
                                        type="number"
                                        min="0"
                                        value={data.minimum_stock}
                                        onChange={(e) => setData('minimum_stock', e.target.value)}
                                        className="mt-1 block w-full"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Core Incoming Details */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <InputLabel htmlFor="incoming_date" value="Tanggal Masuk" required />
                                <TextInput
                                    id="incoming_date"
                                    type="date"
                                    value={data.incoming_date}
                                    onChange={(e) => setData('incoming_date', e.target.value)}
                                    className="mt-1 block w-full"
                                    required
                                />
                                <InputError message={errors.incoming_date} className="mt-1.5" />
                            </div>

                            <div>
                                <InputLabel htmlFor="reference_no" value="No. PO / Faktur" />
                                <TextInput
                                    id="reference_no"
                                    type="text"
                                    value={data.reference_no}
                                    onChange={(e) => setData('reference_no', e.target.value)}
                                    placeholder="No. PO / Surat Jalan / Faktur"
                                    className="mt-1 block w-full"
                                />
                                <InputError message={errors.reference_no} className="mt-1.5" />
                            </div>

                            <div>
                                <InputLabel htmlFor="quantity" value="Qty Masuk" required />
                                <TextInput
                                    id="quantity"
                                    type="number"
                                    min="1"
                                    value={data.quantity}
                                    onChange={(e) => setData('quantity', e.target.value)}
                                    className="mt-1 block w-full tabular-nums"
                                    required
                                />
                                <InputError message={errors.quantity} className="mt-1.5" />
                            </div>

                            <div>
                                <InputLabel htmlFor="unit" value="Satuan" />
                                <TextInput
                                    id="unit"
                                    type="text"
                                    value={data.unit}
                                    onChange={(e) => setData('unit', e.target.value)}
                                    placeholder="PCS / BOX / UNIT"
                                    className="mt-1 block w-full"
                                />
                                <InputError message={errors.unit} className="mt-1.5" />
                            </div>

                            <div>
                                <InputLabel htmlFor="unit_price" value="Harga Beli (Rp)" />
                                <div className="relative mt-1">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-500 pointer-events-none">
                                        Rp
                                    </span>
                                    <input
                                        id="unit_price"
                                        type="text"
                                        inputMode="decimal"
                                        value={data.unit_price}
                                        onChange={(e) => setData('unit_price', formatPriceInput(e.target.value))}
                                        placeholder="0"
                                        className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm tabular-nums"
                                    />
                                </div>
                                <InputError message={errors.unit_price} className="mt-1.5" />
                            </div>

                            <div>
                                <InputLabel value="Total Nilai Beli" />
                                <div className="mt-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm font-bold text-slate-900 tabular-nums min-h-[38px] flex items-center">
                                    {liveTotalNilai > 0 ? formatRp(liveTotalNilai) : 'Rp 0'}
                                </div>
                            </div>

                            <div>
                                <InputLabel htmlFor="provider_name" value="Nama Penyedia" />
                                <TextInput
                                    id="provider_name"
                                    type="text"
                                    list="stockin-providers"
                                    value={data.provider_name}
                                    onChange={(e) => setData('provider_name', e.target.value)}
                                    placeholder="Pilih atau ketik penyedia"
                                    className="mt-1 block w-full"
                                />
                                <InputError message={errors.provider_name} className="mt-1.5" />
                            </div>

                            <div>
                                <InputLabel htmlFor="po_date" value="Tanggal PO" />
                                <TextInput
                                    id="po_date"
                                    type="date"
                                    value={data.po_date}
                                    onChange={(e) => setData('po_date', e.target.value)}
                                    className="mt-1 block w-full"
                                />
                                <InputError message={errors.po_date} className="mt-1.5" />
                            </div>

                            <div className="sm:col-span-2">
                                <InputLabel htmlFor="notes" value="Keterangan" />
                                <textarea
                                    id="notes"
                                    rows="2"
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                    placeholder="Catatan tambahan (opsional)"
                                    className="mt-1 block w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-xl shadow-sm text-sm"
                                />
                                <InputError message={errors.notes} className="mt-1.5" />
                            </div>
                        </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                        <SecondaryButton
                            type="button"
                            onClick={closeModal}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            Batal
                        </SecondaryButton>
                        <PrimaryButton
                            type="submit"
                            disabled={processing}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            {processing ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Barang Masuk'}
                        </PrimaryButton>
                    </div>
                </form>

                <datalist id="stockin-providers">
                    {(providers || []).map((p) => (
                        <option key={p.id} value={p.name} />
                    ))}
                </datalist>
            </Modal>
        </AuthenticatedLayout>
    );
}
