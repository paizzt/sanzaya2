import React, { useState, useMemo, useEffect } from 'react';
import { Head, Link, usePage, useForm, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import useEscapeKey from '@/Hooks/useEscapeKey';
import Fuse from 'fuse.js';
import Swal from 'sweetalert2';
import {
    Search,
    Edit,
    Trash2,
    Box,
    X,
    Share2,
    Copy,
    CheckCircle,
    Boxes,
    Banknote,
    PackagePlus,
    AlertTriangle,
    ArrowDownLeft,
    ArrowUpRight,
    ExternalLink,
    MapPin,
    Info,
} from 'lucide-react';

const formatNumber = (val) => new Intl.NumberFormat('id-ID').format(Number(val) || 0);

const formatRp = (val) => {
    const num = Number(val) || 0;
    const hasDec = Math.abs(num - Math.round(num)) > 0.001;
    return `Rp ${new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: hasDec ? 2 : 0,
        maximumFractionDigits: hasDec ? 2 : 0,
    }).format(num)}`;
};

const formatDateId = (dateStr) => {
    if (!dateStr) return '-';
    const clean = String(dateStr).slice(0, 10);
    const parts = clean.split('-');
    if (parts.length !== 3) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = parseInt(parts[1], 10) - 1;
    if (mIdx < 0 || mIdx > 11) return dateStr;
    return `${parseInt(parts[2], 10)} ${months[mIdx]} ${parts[0]}`;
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

export default function Index({ items = [], isShared = false, providers = [] }) {
    const { auth } = usePage().props;
    const [searchTerm, setSearchTerm] = useState('');
    const [stockFilter, setStockFilter] = useState('all'); // 'all' | 'low' | 'empty'
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [detailItem, setDetailItem] = useState(null);
    const [showSharePanel, setShowSharePanel] = useState(false);
    const [copied, setCopied] = useState(false);

    const [selectedColumns, setSelectedColumns] = useState({
        code: true,
        name: true,
        category: true,
        price: true,
        quantity: true,
        unit: true,
        link: true,
    });

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(50);

    useEscapeKey(isEditModalOpen || Boolean(detailItem), () => {
        if (isEditModalOpen) setIsEditModalOpen(false);
        else if (detailItem) setDetailItem(null);
    });

    const { data, setData, put, delete: destroy, processing, errors, reset, clearErrors } = useForm({
        name: '',
        code: '',
        category: '',
        quantity: '0',
        unit: '',
        minimum_stock: '0',
        location: '',
        notes: '',
        link: '',
        incoming_date: '',
        po_date: '',
        provider_name: '',
        price: '',
    });

    const fuse = useMemo(
        () =>
            new Fuse(items, {
                keys: ['name', 'code', 'category', 'location', 'link'],
                threshold: 0.3,
                ignoreLocation: true,
            }),
        [items]
    );

    const isLowStock = (item) =>
        item.minimum_stock !== null &&
        item.minimum_stock !== undefined &&
        Number(item.quantity) <= Number(item.minimum_stock);

    const filteredItems = useMemo(() => {
        let result = searchTerm.trim() ? fuse.search(searchTerm.trim()).map((r) => r.item) : items;
        if (stockFilter === 'low') {
            result = result.filter((item) => Number(item.quantity) > 0 && isLowStock(item));
        } else if (stockFilter === 'empty') {
            result = result.filter((item) => Number(item.quantity) <= 0);
        }
        return result;
    }, [fuse, searchTerm, items, stockFilter]);

    const totalStock = useMemo(
        () => items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
        [items]
    );

    const totalNilaiGudang = useMemo(
        () =>
            items.reduce((sum, item) => {
                const qty = Number(item.quantity) || 0;
                const price = Number(item.price) || 0;
                return sum + qty * price;
            }, 0),
        [items]
    );

    const lowStockCount = useMemo(
        () => items.filter((item) => isLowStock(item)).length,
        [items]
    );

    const emptyStockCount = useMemo(
        () => items.filter((item) => Number(item.quantity) <= 0).length,
        [items]
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, stockFilter]);

    const openEditModal = (item) => {
        setDetailItem(null);
        setEditingItem(item);
        clearErrors();
        setData({
            name: item.name || '',
            code: item.code || '',
            category: item.category || '',
            quantity: item.quantity !== null && item.quantity !== undefined ? String(item.quantity) : '0',
            unit: item.unit || '',
            minimum_stock: item.minimum_stock !== null && item.minimum_stock !== undefined ? String(item.minimum_stock) : '0',
            location: item.location || '',
            notes: item.notes || '',
            link: item.link || '',
            incoming_date: item.incoming_date ? String(item.incoming_date).slice(0, 10) : '',
            po_date: item.po_date ? String(item.po_date).slice(0, 10) : '',
            provider_name: item.provider ? item.provider.name : '',
            price: formatInitialPrice(item.price),
        });
        setIsEditModalOpen(true);
    };

    const closeEditModal = () => {
        setIsEditModalOpen(false);
        setEditingItem(null);
        reset();
        clearErrors();
    };

    const handleSubmitEdit = (e) => {
        e.preventDefault();
        if (!editingItem) return;

        put(route('warehouse-stocks.update', editingItem.id), {
            preserveScroll: true,
            onSuccess: () => {
                closeEditModal();
            },
        });
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: 'Hapus data barang?',
            text: `"${item.name}" akan dihapus dari daftar Stok Gudang.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('warehouse-stocks.destroy', item.id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        if (detailItem?.id === item.id) {
                            setDetailItem(null);
                        }
                    },
                });
            }
        });
    };

    const handleToggleShare = () => {
        router.post(
            route('warehouse-stocks.toggleShare'),
            { is_active: !isShared },
            { preserveScroll: true }
        );
    };

    const copyToClipboard = () => {
        const activeCols = Object.entries(selectedColumns)
            .filter(([_, isActive]) => isActive)
            .map(([col]) => col)
            .join(',');
        const queryParams = activeCols ? `?cols=${activeCols}` : '';
        const publicUrl = window.location.origin + '/shared/stok-gudang' + queryParams;
        navigator.clipboard.writeText(publicUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const pagedItems = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return filteredItems.slice(start, start + itemsPerPage);
    }, [filteredItems, currentPage, itemsPerPage]);

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">Stok Gudang</h2>}
        >
            <Head title="Stok Gudang" />

            <div className="pb-8 pt-0 space-y-5">
                {/* Top Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Box className="w-6 h-6 text-blue-600 shrink-0" />
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
                            Daftar Stok Gudang
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <ExportDropdown
                            pdfRoute={route('warehouse-stocks.export.pdf')}
                            excelRoute={route('warehouse-stocks.export.excel')}
                            className="min-h-[44px]"
                        />
                        <button
                            type="button"
                            onClick={() => setShowSharePanel((v) => !v)}
                            className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                                isShared
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            <Share2 className="w-4 h-4" />
                            <span>{isShared ? 'Link Aktif' : 'Bagikan'}</span>
                        </button>
                        <Link
                            href={route('stock-in.index', { create: 1 })}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors flex-1 sm:flex-none"
                        >
                            <PackagePlus className="w-4 h-4" />
                            <span>Catat Barang Masuk</span>
                        </Link>
                    </div>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Jenis Barang</span>
                            <Box className="w-4 h-4 text-slate-600 shrink-0" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
                            {formatNumber(items.length)}
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Total Stok</span>
                            <Boxes className="w-4 h-4 text-blue-600 shrink-0" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
                            {formatNumber(totalStock)}
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Total Nilai Gudang</span>
                            <Banknote className="w-4 h-4 text-emerald-600 shrink-0" />
                        </div>
                        <p className="text-lg sm:text-xl font-bold text-emerald-700 tabular-nums break-words">
                            {formatRp(totalNilaiGudang)}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setStockFilter((prev) => (prev === 'low' ? 'all' : 'low'))}
                        className={`text-left bg-white rounded-2xl p-4 sm:p-5 border shadow-sm transition-colors cursor-pointer ${
                            stockFilter === 'low'
                                ? 'border-red-500 ring-1 ring-red-500'
                                : 'border-slate-200 hover:border-slate-300'
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Perlu Restok</span>
                            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-red-600 tabular-nums">
                            {formatNumber(lowStockCount)}
                        </p>
                    </button>
                </div>

                {/* Collapsible Share Panel */}
                {showSharePanel && (
                    <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h3 className="font-bold text-slate-900 text-sm">Berbagi Link Publik Stok Gudang</h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {isShared
                                        ? 'Link publik aktif dan dapat dilihat tanpa login.'
                                        : 'Link publik sedang nonaktif.'}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {isShared && (
                                    <button
                                        type="button"
                                        onClick={copyToClipboard}
                                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[40px] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                                    >
                                        {copied ? (
                                            <CheckCircle className="w-4 h-4 text-emerald-600" />
                                        ) : (
                                            <Copy className="w-4 h-4" />
                                        )}
                                        {copied ? 'Tersalin' : 'Salin Link'}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={handleToggleShare}
                                    className={`px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                        isShared
                                            ? 'bg-red-600 text-white hover:bg-red-700'
                                            : 'bg-blue-600 text-white hover:bg-blue-700'
                                    }`}
                                >
                                    {isShared ? 'Matikan Link' : 'Aktifkan Link'}
                                </button>
                            </div>
                        </div>

                        {isShared && (
                            <div className="pt-3 border-t border-slate-100">
                                <p className="text-xs font-semibold text-slate-600 mb-2">Kolom pada link publik:</p>
                                <div className="flex flex-wrap gap-3">
                                    {Object.keys(selectedColumns).map((col) => (
                                        <label key={col} className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                                            <input
                                                type="checkbox"
                                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                checked={selectedColumns[col]}
                                                onChange={(e) =>
                                                    setSelectedColumns({ ...selectedColumns, [col]: e.target.checked })
                                                }
                                            />
                                            <span>
                                                {col === 'code'
                                                    ? 'AKL/AKD'
                                                    : col === 'name'
                                                        ? 'Nama Barang'
                                                        : col === 'category'
                                                            ? 'Kategori'
                                                            : col === 'price'
                                                                ? 'Harga Satuan'
                                                                : col === 'quantity'
                                                                    ? 'Stok'
                                                                    : col === 'unit'
                                                                        ? 'Satuan'
                                                                        : col === 'link'
                                                                            ? 'Link E-Katalog'
                                                                            : col}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Main Inventory List */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 bg-slate-50/70">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setStockFilter('all')}
                                className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                    stockFilter === 'all'
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                Semua ({formatNumber(items.length)})
                            </button>
                            <button
                                type="button"
                                onClick={() => setStockFilter('low')}
                                className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                    stockFilter === 'low'
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                Stok Menipis ({formatNumber(Math.max(0, lowStockCount - emptyStockCount))})
                            </button>
                            <button
                                type="button"
                                onClick={() => setStockFilter('empty')}
                                className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                    stockFilter === 'empty'
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                Stok Habis ({formatNumber(emptyStockCount)})
                            </button>
                        </div>

                        <div className="relative w-full lg:w-80">
                            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                                placeholder="Cari nama, AKL/AKD, kategori, lokasi..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm text-left text-slate-700">
                            <thead className="text-xs font-semibold text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3.5 whitespace-nowrap">AKL/AKD</th>
                                    <th className="px-4 py-3.5">Nama Barang</th>
                                    <th className="px-4 py-3.5">Kategori</th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Harga Satuan</th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Stok</th>
                                    <th className="px-4 py-3.5 whitespace-nowrap">Satuan</th>
                                    <th className="px-4 py-3.5 whitespace-nowrap">E-Katalog</th>
                                    <th className="px-4 py-3.5 text-center whitespace-nowrap">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {pagedItems.length > 0 ? (
                                    pagedItems.map((item) => {
                                        const low = isLowStock(item);
                                        return (
                                            <tr
                                                key={item.id}
                                                onClick={() => setDetailItem(item)}
                                                className="bg-white hover:bg-blue-50/50 transition-colors cursor-pointer"
                                            >
                                                <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 font-medium">
                                                    {item.code || '-'}
                                                </td>
                                                <td className="px-4 py-3.5 min-w-[200px]">
                                                    <div className="font-semibold text-slate-900">{item.name}</div>
                                                    {(item.location || item.provider?.name) && (
                                                        <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                                                            {item.location && (
                                                                <span className="inline-flex items-center gap-1">
                                                                    <MapPin className="w-3 h-3" />
                                                                    {item.location}
                                                                </span>
                                                            )}
                                                            {item.provider?.name && <span>{item.provider.name}</span>}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                                                    {item.category || '-'}
                                                </td>
                                                <td className="px-4 py-3.5 text-right whitespace-nowrap font-medium text-slate-900 tabular-nums">
                                                    {item.price ? formatRp(item.price) : '-'}
                                                </td>
                                                <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                    <div className={`font-bold tabular-nums ${low ? 'text-red-600' : 'text-slate-900'}`}>
                                                        {formatNumber(item.quantity)}
                                                    </div>
                                                    {(item.total_masuk > 0 || item.total_keluar > 0) && (
                                                        <div className="text-[11px] text-slate-500 tabular-nums">
                                                            <span className="text-emerald-700">+{formatNumber(item.total_masuk)}</span>
                                                            {' / '}
                                                            <span className="text-amber-700">-{formatNumber(item.total_keluar)}</span>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                                                    {item.unit || '-'}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    {item.link ? (
                                                        <a
                                                            href={item.link}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                                                        >
                                                            Buka <ExternalLink className="w-3.5 h-3.5" />
                                                        </a>
                                                    ) : (
                                                        <span className="text-slate-400">-</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                openEditModal(item);
                                                            }}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
                                                            title="Edit Barang"
                                                        >
                                                            <Edit className="w-3.5 h-3.5" />
                                                            <span>Edit</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDelete(item);
                                                            }}
                                                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                                            title="Hapus"
                                                            aria-label="Hapus barang"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="8" className="px-6 py-10 text-center text-slate-500">
                                            Tidak ada data stok gudang yang ditemukan.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-slate-100">
                        {pagedItems.length > 0 ? (
                            pagedItems.map((item) => {
                                const low = isLowStock(item);
                                return (
                                    <div
                                        key={item.id}
                                        onClick={() => setDetailItem(item)}
                                        className="p-4 space-y-3 hover:bg-slate-50 transition-colors cursor-pointer"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <h3 className="font-bold text-slate-900 text-sm leading-snug break-words">
                                                    {item.name}
                                                </h3>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    {[item.code, item.category, item.location].filter(Boolean).join(' · ') || '-'}
                                                </p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <span
                                                    className={`inline-block text-sm font-bold px-2.5 py-1 rounded-lg border tabular-nums ${
                                                        low
                                                            ? 'bg-red-50 text-red-700 border-red-200'
                                                            : 'bg-slate-50 text-slate-900 border-slate-200'
                                                    }`}
                                                >
                                                    {formatNumber(item.quantity)} {item.unit || ''}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between text-xs text-slate-600">
                                            <span className="tabular-nums font-medium text-slate-900">
                                                {item.price ? formatRp(item.price) : 'Harga belum diisi'}
                                            </span>
                                            {(item.total_masuk > 0 || item.total_keluar > 0) && (
                                                <span className="tabular-nums">
                                                    <span className="text-emerald-700 font-semibold">+{formatNumber(item.total_masuk)}</span>
                                                    {' / '}
                                                    <span className="text-amber-700 font-semibold">-{formatNumber(item.total_keluar)}</span>
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-end gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    openEditModal(item);
                                                }}
                                                className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                                            >
                                                <Edit className="w-3.5 h-3.5" />
                                                Edit Barang
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDelete(item);
                                                }}
                                                className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                                                aria-label="Hapus barang"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="px-6 py-10 text-center text-sm text-slate-500">
                                Tidak ada data stok gudang yang ditemukan.
                            </div>
                        )}
                    </div>

                    {filteredItems.length > 0 && (
                        <div className="border-t border-slate-100">
                            <ClientPagination
                                total={filteredItems.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage}
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Detail Modal + Riwayat Pergerakan */}
            <Modal show={Boolean(detailItem)} onClose={() => setDetailItem(null)} maxWidth="2xl">
                {detailItem && (
                    <div className="p-5 sm:p-6">
                        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 mb-5">
                            <div className="min-w-0">
                                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                    <Info className="w-5 h-5 text-blue-600 shrink-0" />
                                    <span className="break-words">{detailItem.name}</span>
                                </h3>
                                <p className="text-xs text-slate-500 mt-1">
                                    AKL/AKD: {detailItem.code || '-'}
                                    {detailItem.category ? ` · ${detailItem.category}` : ''}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailItem(null)}
                                aria-label="Tutup"
                                className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors shrink-0 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-5 max-h-[68vh] overflow-y-auto pr-1 custom-scrollbar">
                            {/* Stock Movement Summary */}
                            <div className="grid grid-cols-3 gap-3">
                                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
                                    <span className="block text-[11px] font-semibold text-slate-500">Stok Kini</span>
                                    <span className={`text-lg font-bold tabular-nums ${isLowStock(detailItem) ? 'text-red-600' : 'text-slate-900'}`}>
                                        {formatNumber(detailItem.quantity)}
                                    </span>
                                    <span className="block text-[11px] text-slate-500">{detailItem.unit || '-'}</span>
                                </div>
                                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl text-center">
                                    <span className="block text-[11px] font-semibold text-emerald-700">Total Masuk</span>
                                    <span className="text-lg font-bold text-emerald-700 tabular-nums">
                                        +{formatNumber(detailItem.total_masuk || 0)}
                                    </span>
                                    <span className="block text-[11px] text-emerald-600">Barang Masuk</span>
                                </div>
                                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-center">
                                    <span className="block text-[11px] font-semibold text-amber-700">Total Keluar</span>
                                    <span className="text-lg font-bold text-amber-700 tabular-nums">
                                        -{formatNumber(detailItem.total_keluar || 0)}
                                    </span>
                                    <span className="block text-[11px] text-amber-600">Penjualan</span>
                                </div>
                            </div>

                            {/* Item Specifications */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
                                <div>
                                    <span className="block text-xs text-slate-500">Harga Satuan</span>
                                    <span className="font-semibold text-slate-900 tabular-nums">
                                        {detailItem.price ? formatRp(detailItem.price) : '-'}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-xs text-slate-500">Total Nilai</span>
                                    <span className="font-bold text-emerald-700 tabular-nums">
                                        {detailItem.price && detailItem.quantity
                                            ? formatRp(Number(detailItem.price) * Number(detailItem.quantity))
                                            : '-'}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-xs text-slate-500">Stok Minimum</span>
                                    <span className="font-semibold text-slate-900 tabular-nums">
                                        {formatNumber(detailItem.minimum_stock || 0)} {detailItem.unit || ''}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-xs text-slate-500">Lokasi</span>
                                    <span className="font-medium text-slate-900">{detailItem.location || '-'}</span>
                                </div>
                                <div>
                                    <span className="block text-xs text-slate-500">Penyedia Terakhir</span>
                                    <span className="font-medium text-slate-900">{detailItem.provider?.name || '-'}</span>
                                </div>
                                <div>
                                    <span className="block text-xs text-slate-500">Tgl Masuk / PO</span>
                                    <span className="font-medium text-slate-900 tabular-nums">
                                        {formatDateId(detailItem.incoming_date)} / {formatDateId(detailItem.po_date)}
                                    </span>
                                </div>
                                {detailItem.notes && (
                                    <div className="col-span-2 sm:col-span-3">
                                        <span className="block text-xs text-slate-500">Keterangan</span>
                                        <span className="text-slate-800 whitespace-pre-wrap">{detailItem.notes}</span>
                                    </div>
                                )}
                                {detailItem.link && (
                                    <div className="col-span-2 sm:col-span-3">
                                        <span className="block text-xs text-slate-500">Link E-Katalog</span>
                                        <a
                                            href={detailItem.link}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-blue-600 hover:underline break-all text-xs font-medium"
                                        >
                                            {detailItem.link}
                                        </a>
                                    </div>
                                )}
                            </div>

                            {/* Recent Movements */}
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2.5">
                                    Riwayat Pergerakan Terbaru
                                </h4>
                                {Array.isArray(detailItem.recent_movements) && detailItem.recent_movements.length > 0 ? (
                                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                                        {detailItem.recent_movements.map((mov) => (
                                            <div key={mov.id} className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-3 text-xs">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div
                                                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                                            mov.type === 'in'
                                                                ? 'bg-emerald-50 text-emerald-700'
                                                                : 'bg-amber-50 text-amber-700'
                                                        }`}
                                                    >
                                                        {mov.type === 'in' ? (
                                                            <ArrowDownLeft className="w-4 h-4" />
                                                        ) : (
                                                            <ArrowUpRight className="w-4 h-4" />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-semibold text-slate-900 truncate">
                                                            {mov.type === 'in' ? 'Barang Masuk' : 'Penjualan'}
                                                            {mov.partner ? ` · ${mov.partner}` : ''}
                                                        </p>
                                                        <p className="text-slate-500 tabular-nums">
                                                            {formatDateId(mov.date)}
                                                            {mov.reference ? ` · ${mov.reference}` : ''}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span
                                                    className={`font-bold tabular-nums shrink-0 ${
                                                        mov.type === 'in' ? 'text-emerald-700' : 'text-amber-700'
                                                    }`}
                                                >
                                                    {mov.type === 'in' ? '+' : '-'}
                                                    {formatNumber(mov.qty)} {mov.unit || detailItem.unit || ''}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-center">
                                        Belum ada riwayat Barang Masuk atau Penjualan yang terhubung.
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                            <SecondaryButton
                                type="button"
                                onClick={() => setDetailItem(null)}
                                className="w-full sm:w-auto justify-center min-h-[44px]"
                            >
                                Tutup
                            </SecondaryButton>
                            <Link
                                href={route('stock-in.index', { create: 1, stock_id: detailItem.id })}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-colors w-full sm:w-auto"
                            >
                                <PackagePlus className="w-4 h-4" />
                                <span>Catat Barang Masuk</span>
                            </Link>
                            <PrimaryButton
                                type="button"
                                onClick={() => openEditModal(detailItem)}
                                className="w-full sm:w-auto justify-center min-h-[44px]"
                            >
                                Edit Barang
                            </PrimaryButton>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Unified Edit Barang Modal */}
            <Modal show={isEditModalOpen} onClose={closeEditModal} maxWidth="2xl">
                <form onSubmit={handleSubmitEdit} className="p-5 sm:p-6">
                    <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
                        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                            <Edit className="w-5 h-5 text-blue-600" />
                            Edit Barang
                        </h3>
                        <button
                            type="button"
                            onClick={closeEditModal}
                            aria-label="Tutup"
                            className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[68vh] overflow-y-auto pr-1 custom-scrollbar">
                        <div className="sm:col-span-2">
                            <InputLabel htmlFor="name" value="Nama Barang" required />
                            <TextInput
                                id="name"
                                type="text"
                                value={data.name}
                                className="mt-1 block w-full"
                                onChange={(e) => setData('name', e.target.value)}
                                required
                            />
                            <InputError message={errors.name} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="code" value="AKL / AKD" />
                            <TextInput
                                id="code"
                                type="text"
                                value={data.code}
                                className="mt-1 block w-full"
                                onChange={(e) => setData('code', e.target.value)}
                            />
                            <InputError message={errors.code} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="category" value="Kategori" />
                            <TextInput
                                id="category"
                                type="text"
                                value={data.category}
                                className="mt-1 block w-full"
                                onChange={(e) => setData('category', e.target.value)}
                            />
                            <InputError message={errors.category} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="quantity" value="Jumlah Stok (Koreksi)" required />
                            <TextInput
                                id="quantity"
                                type="number"
                                min="0"
                                value={data.quantity}
                                className="mt-1 block w-full tabular-nums"
                                onChange={(e) => setData('quantity', e.target.value)}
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
                                className="mt-1 block w-full"
                                onChange={(e) => setData('unit', e.target.value)}
                            />
                            <InputError message={errors.unit} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="price" value="Harga Satuan (Rp)" />
                            <div className="relative mt-1">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-500 pointer-events-none">
                                    Rp
                                </span>
                                <input
                                    id="price"
                                    type="text"
                                    inputMode="decimal"
                                    value={data.price}
                                    onChange={(e) => setData('price', formatPriceInput(e.target.value))}
                                    placeholder="0"
                                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm tabular-nums"
                                />
                            </div>
                            <InputError message={errors.price} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="minimum_stock" value="Batas Minimum Stok" />
                            <TextInput
                                id="minimum_stock"
                                type="number"
                                min="0"
                                value={data.minimum_stock}
                                className="mt-1 block w-full tabular-nums"
                                onChange={(e) => setData('minimum_stock', e.target.value)}
                            />
                            <InputError message={errors.minimum_stock} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="location" value="Lokasi Gudang" />
                            <TextInput
                                id="location"
                                type="text"
                                value={data.location}
                                className="mt-1 block w-full"
                                onChange={(e) => setData('location', e.target.value)}
                                placeholder="Rak / Gudang..."
                            />
                            <InputError message={errors.location} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="provider_name" value="Nama Penyedia" />
                            <TextInput
                                id="provider_name"
                                type="text"
                                list="warehouse-providers"
                                value={data.provider_name}
                                className="mt-1 block w-full"
                                onChange={(e) => setData('provider_name', e.target.value)}
                            />
                            <InputError message={errors.provider_name} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="incoming_date" value="Tanggal Barang Masuk" />
                            <TextInput
                                id="incoming_date"
                                type="date"
                                value={data.incoming_date}
                                className="mt-1 block w-full"
                                onChange={(e) => setData('incoming_date', e.target.value)}
                            />
                            <InputError message={errors.incoming_date} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="po_date" value="Tanggal PO" />
                            <TextInput
                                id="po_date"
                                type="date"
                                value={data.po_date}
                                className="mt-1 block w-full"
                                onChange={(e) => setData('po_date', e.target.value)}
                            />
                            <InputError message={errors.po_date} className="mt-1.5" />
                        </div>

                        <div className="sm:col-span-2">
                            <InputLabel htmlFor="link" value="Link E-Katalog (Opsional)" />
                            <TextInput
                                id="link"
                                type="url"
                                value={data.link}
                                className="mt-1 block w-full"
                                onChange={(e) => setData('link', e.target.value)}
                                placeholder="https://..."
                            />
                            <InputError message={errors.link} className="mt-1.5" />
                        </div>

                        <div className="sm:col-span-2">
                            <InputLabel htmlFor="notes" value="Keterangan" />
                            <textarea
                                id="notes"
                                rows="3"
                                value={data.notes}
                                className="mt-1 block w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-xl shadow-sm text-sm"
                                onChange={(e) => setData('notes', e.target.value)}
                            />
                            <InputError message={errors.notes} className="mt-1.5" />
                        </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                        <SecondaryButton
                            type="button"
                            onClick={closeEditModal}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            Batal
                        </SecondaryButton>
                        <PrimaryButton
                            type="submit"
                            disabled={processing}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            {processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </PrimaryButton>
                    </div>
                </form>

                <datalist id="warehouse-providers">
                    {(providers || []).map((p) => (
                        <option key={p.id} value={p.name} />
                    ))}
                </datalist>
            </Modal>
        </AuthenticatedLayout>
    );
}
