import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Head, Link, useForm, usePage, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import MultiSelect from '@/Components/MultiSelect';
import CustomSelect from '@/Components/CustomSelect';
import CustomDatePicker from '@/Components/CustomDatePicker';
import SearchableSelect from '@/Components/SearchableSelect';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import useEscapeKey from '@/Hooks/useEscapeKey';
import { compressImageFile } from '@/Utils/imageUpload';
import Swal from 'sweetalert2';
import {
    Plus,
    Search,
    Edit,
    Trash2,
    ArrowDownLeft,
    ArrowUpRight,
    Wallet,
    Building2,
    Calendar,
    Tag,
    CreditCard,
    RotateCcw,
    Paperclip,
    FileText,
    Upload,
    X,
    Scale,
    ExternalLink,
} from 'lucide-react';

const MONTH_OPTIONS = [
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
    'Tanggal',
    'Nama PT',
    'Kategori',
    'Keterangan',
    'Metode',
    'Rekening / Kas',
    'No. Bukti',
    'Nominal',
];

const getTodayDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatDateId = (dateStr) => {
    if (!dateStr) return '-';
    const parts = String(dateStr).slice(0, 10).split('-');
    if (parts.length !== 3) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = parseInt(parts[1], 10) - 1;
    if (mIdx < 0 || mIdx > 11) return dateStr;
    return `${parseInt(parts[2], 10)} ${months[mIdx]} ${parts[0]}`;
};

const formatNumber = (val) => new Intl.NumberFormat('id-ID').format(Number(val) || 0);

const formatRp = (val) => {
    const num = Number(val) || 0;
    const abs = Math.abs(num);
    const hasDec = Math.abs(abs - Math.round(abs)) > 0.001;
    const formatted = new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: hasDec ? 2 : 0,
        maximumFractionDigits: hasDec ? 2 : 0,
    }).format(abs);
    return `${num < 0 ? '-' : ''}Rp ${formatted}`;
};

const formatAmountInput = (raw) => {
    const cleaned = String(raw ?? '').replace(/[^0-9,]/g, '');
    if (!cleaned) return '';
    const commaIdx = cleaned.indexOf(',');
    const intPart = (commaIdx >= 0 ? cleaned.slice(0, commaIdx) : cleaned).replace(/^0+(?=\d)/, '');
    const decPart = commaIdx >= 0 ? cleaned.slice(commaIdx + 1).replace(/,/g, '').slice(0, 2) : null;
    const formattedInt = intPart ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '0';
    return decPart !== null ? `${formattedInt},${decPart}` : formattedInt;
};

const formatInitialAmount = (val) => {
    if (val === null || val === undefined || val === '') return '';
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return '';
    const hasDec = Math.abs(num - Math.round(num)) > 0.001;
    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: hasDec ? 2 : 0,
        maximumFractionDigits: hasDec ? 2 : 0,
    }).format(num);
};

export default function Cashflow({
    type = 'income',
    items = [],
    companies = [],
    availableYears = [],
    categorySuggestions = [],
    accountSuggestions = [],
    paymentMethods = ['Kas', 'Transfer Bank', 'QRIS', 'Giro / Cek', 'Lainnya'],
    canViewOtherType = true,
    summary = {},
    filters = {},
}) {
    const { auth } = usePage().props;
    const isIncome = type === 'income';
    const pageTitle = isIncome ? 'Pemasukan' : 'Pengeluaran';
    const indexRouteName = isIncome ? 'finance.income.index' : 'finance.expense.index';
    const otherRouteName = isIncome ? 'finance.expense.index' : 'finance.income.index';
    const otherLabel = isIncome ? 'Pengeluaran' : 'Pemasukan';
    const pdfRouteName = isIncome ? 'finance.income.export.pdf' : 'finance.expense.export.pdf';
    const excelRouteName = isIncome ? 'finance.income.export.excel' : 'finance.expense.export.excel';

    const [filterData, setFilterData] = useState({
        search: filters?.search || '',
        company_id: Array.isArray(filters?.company_id) ? filters.company_id.map(String) : [],
        bulan: Array.isArray(filters?.bulan) ? filters.bulan.map(String) : [],
        tahun: filters?.tahun || '',
        category: filters?.category || '',
        payment_method: filters?.payment_method || '',
    });

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(50);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [isCompressing, setIsCompressing] = useState(false);
    const [selectedFileName, setSelectedFileName] = useState('');
    const fileInputRef = useRef(null);

    useEscapeKey(isModalOpen, () => closeModal());

    const { data, setData, post, delete: destroy, processing, errors, reset, clearErrors } = useForm({
        type,
        transaction_date: getTodayDate(),
        company_id: companies.length === 1 ? String(companies[0].id) : '',
        category: '',
        description: '',
        amount: '',
        payment_method: 'Transfer Bank',
        account_name: '',
        reference_no: '',
        attachment: null,
        remove_attachment: false,
    });

    useEffect(() => {
        setFilterData({
            search: filters?.search || '',
            company_id: Array.isArray(filters?.company_id) ? filters.company_id.map(String) : [],
            bulan: Array.isArray(filters?.bulan) ? filters.bulan.map(String) : [],
            tahun: filters?.tahun || '',
            category: filters?.category || '',
            payment_method: filters?.payment_method || '',
        });
    }, [type]);

    useEffect(() => {
        setCurrentPage(1);
    }, [items.length, type]);

    const companyOptions = useMemo(
        () => (companies || []).map((c) => ({ value: String(c.id), label: c.name })),
        [companies]
    );

    const companySelectOptions = useMemo(
        () => [
            { value: '', label: 'Umum / Tanpa PT' },
            ...(companies || []).map((c) => ({ value: String(c.id), label: c.name })),
        ],
        [companies]
    );

    const yearOptions = useMemo(
        () => [
            { value: '', label: 'Semua Tahun' },
            ...(availableYears || []).map((y) => ({ value: String(y), label: String(y) })),
        ],
        [availableYears]
    );

    const categoryFilterOptions = useMemo(
        () => [
            { value: '', label: 'Semua Kategori' },
            ...(categorySuggestions || []).map((cat) => ({ value: cat, label: cat })),
        ],
        [categorySuggestions]
    );

    const methodFilterOptions = useMemo(
        () => [
            { value: '', label: 'Semua Metode' },
            ...(paymentMethods || []).map((m) => ({ value: m, label: m })),
        ],
        [paymentMethods]
    );

    const methodFormOptions = useMemo(
        () => (paymentMethods || []).map((m) => ({ value: m, label: m })),
        [paymentMethods]
    );

    const buildFilterPayload = (next) => {
        const params = {};
        if (next.search?.trim()) params.search = next.search.trim();
        if (Array.isArray(next.company_id) && next.company_id.length > 0) params.company_id = next.company_id;
        if (Array.isArray(next.bulan) && next.bulan.length > 0) params.bulan = next.bulan;
        if (next.tahun) params.tahun = next.tahun;
        if (next.category) params.category = next.category;
        if (next.payment_method) params.payment_method = next.payment_method;
        return params;
    };

    const visitWithFilters = (next) => {
        router.get(route(indexRouteName), buildFilterPayload(next), {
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
        const cleared = {
            search: '',
            company_id: [],
            bulan: [],
            tahun: '',
            category: '',
            payment_method: '',
        };
        setFilterData(cleared);
        visitWithFilters(cleared);
    };

    const hasActiveFilters = Boolean(
        filterData.search?.trim() ||
            filterData.company_id.length > 0 ||
            filterData.bulan.length > 0 ||
            filterData.tahun ||
            filterData.category ||
            filterData.payment_method
    );

    const exportQueryString = useMemo(() => {
        const qs = new URLSearchParams();
        if (filterData.search?.trim()) qs.set('search', filterData.search.trim());
        filterData.company_id.forEach((id) => qs.append('company_id[]', id));
        filterData.bulan.forEach((m) => qs.append('bulan[]', m));
        if (filterData.tahun) qs.set('tahun', filterData.tahun);
        if (filterData.category) qs.set('category', filterData.category);
        if (filterData.payment_method) qs.set('payment_method', filterData.payment_method);
        const s = qs.toString();
        return s ? `?${s}` : '';
    }, [filterData]);

    const openCreateModal = () => {
        setEditingItem(null);
        setSelectedFileName('');
        clearErrors();
        setData({
            type,
            transaction_date: getTodayDate(),
            company_id: companies.length === 1 ? String(companies[0].id) : '',
            category: '',
            description: '',
            amount: '',
            payment_method: 'Transfer Bank',
            account_name: '',
            reference_no: '',
            attachment: null,
            remove_attachment: false,
        });
        if (fileInputRef.current) fileInputRef.current.value = '';
        setIsModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        setSelectedFileName('');
        clearErrors();
        setData({
            type: item.type || type,
            transaction_date: item.transaction_date || getTodayDate(),
            company_id: item.company_id ? String(item.company_id) : '',
            category: item.category || '',
            description: item.description || '',
            amount: formatInitialAmount(item.amount),
            payment_method: item.payment_method || 'Kas',
            account_name: item.account_name || '',
            reference_no: item.reference_no || '',
            attachment: null,
            remove_attachment: false,
        });
        if (fileInputRef.current) fileInputRef.current.value = '';
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingItem(null);
        setSelectedFileName('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        reset();
        clearErrors();
    };

    const handleFileChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) {
            setData('attachment', null);
            setSelectedFileName('');
            return;
        }
        setIsCompressing(true);
        try {
            const prepared = await compressImageFile(file);
            setData((prev) => ({
                ...prev,
                attachment: prepared,
                remove_attachment: false,
            }));
            setSelectedFileName(prepared.name || file.name);
        } finally {
            setIsCompressing(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const url = editingItem
            ? route('finance.transactions.update', editingItem.id)
            : route('finance.transactions.store');

        post(url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                closeModal();
            },
        });
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: `Hapus data ${pageTitle.toLowerCase()}?`,
            text: `${item.description} (${formatRp(item.amount)}) akan dihapus permanen.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('finance.transactions.destroy', item.id), { preserveScroll: true });
            }
        });
    };

    const pagedItems = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return items.slice(start, start + itemsPerPage);
    }, [items, currentPage, itemsPerPage]);

    const otherAmount = isIncome
        ? Number(summary.period_expense_total || 0)
        : Number(summary.period_income_total || 0);
    const netBalance = Number(summary.net_balance || 0);

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">{pageTitle}</h2>}
        >
            <Head title={pageTitle} />

            <div className="pb-8 pt-0 space-y-5">
                {/* Header & Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                isIncome ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                            }`}
                        >
                            {isIncome ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                        </div>
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
                            Data {pageTitle}
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <ExportDropdown
                            pdfRoute={`${route(pdfRouteName)}${exportQueryString}`}
                            excelRoute={`${route(excelRouteName)}${exportQueryString}`}
                            availableColumns={EXPORT_COLUMNS}
                            className="min-h-[44px]"
                        />
                        {canViewOtherType && (
                            <Link
                                href={route(otherRouteName)}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-sm font-semibold transition-colors"
                            >
                                {isIncome ? (
                                    <ArrowUpRight className="w-4 h-4 text-red-600" />
                                ) : (
                                    <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
                                )}
                                <span>{otherLabel}</span>
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors cursor-pointer flex-1 sm:flex-none"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah {pageTitle}</span>
                        </button>
                    </div>
                </div>

                {/* 4 KPI Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-xs font-semibold text-slate-500">Total {pageTitle}</span>
                            {isIncome ? (
                                <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                                <ArrowUpRight className="w-4 h-4 text-red-600 shrink-0" />
                            )}
                        </div>
                        <p
                            className={`text-lg sm:text-xl font-bold tabular-nums break-words ${
                                isIncome ? 'text-emerald-700' : 'text-red-600'
                            }`}
                        >
                            {formatRp(summary.total_amount || 0)}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                            {formatNumber(summary.total_count || 0)} transaksi
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-xs font-semibold text-slate-500">Kas &amp; Bank</span>
                            <Wallet className="w-4 h-4 text-blue-600 shrink-0" />
                        </div>
                        <div className="space-y-1 text-xs">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Kas</span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                    {formatRp(summary.kas_amount || 0)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Bank / Non-Kas</span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                    {formatRp(summary.bank_amount || 0)}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-xs font-semibold text-slate-500">Total {otherLabel}</span>
                            {isIncome ? (
                                <ArrowUpRight className="w-4 h-4 text-red-600 shrink-0" />
                            ) : (
                                <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
                            )}
                        </div>
                        <p className="text-lg sm:text-xl font-bold text-slate-900 tabular-nums break-words">
                            {formatRp(otherAmount)}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">Periode &amp; PT yang sama</p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-xs font-semibold text-slate-500">Saldo Bersih</span>
                            <Scale className="w-4 h-4 text-slate-600 shrink-0" />
                        </div>
                        <p
                            className={`text-lg sm:text-xl font-bold tabular-nums break-words ${
                                netBalance < 0 ? 'text-red-600' : 'text-emerald-700'
                            }`}
                        >
                            {formatRp(netBalance)}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">Pemasukan - Pengeluaran</p>
                    </div>
                </div>

                {/* Filter Bar */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm relative z-20">
                    <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-start">
                        <div className="relative sm:col-span-2 lg:col-span-4">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={filterData.search}
                                onChange={(e) => setFilterData((prev) => ({ ...prev, search: e.target.value }))}
                                placeholder="Cari keterangan, kategori, no. bukti, rekening..."
                                className="w-full pl-10 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <MultiSelect
                                options={MONTH_OPTIONS}
                                value={filterData.bulan}
                                onChange={(val) => applyFilter('bulan', val)}
                                icon={Calendar}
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

                        {companies.length > 1 && (
                            <div className="lg:col-span-2">
                                <MultiSelect
                                    options={companyOptions}
                                    value={filterData.company_id}
                                    onChange={(val) => applyFilter('company_id', val)}
                                    icon={Building2}
                                    placeholder="Semua PT"
                                />
                            </div>
                        )}

                        <div className={companies.length > 1 ? 'lg:col-span-2' : 'lg:col-span-4'}>
                            <SearchableSelect
                                options={categoryFilterOptions}
                                value={filterData.category}
                                onChange={(val) => applyFilter('category', val)}
                                icon={Tag}
                                placeholder="Semua Kategori"
                            />
                        </div>

                        <div className="lg:col-span-3">
                            <CustomSelect
                                options={methodFilterOptions}
                                value={filterData.payment_method}
                                onChange={(val) => applyFilter('payment_method', val)}
                                icon={CreditCard}
                                searchable={false}
                                placeholder="Semua Metode"
                            />
                        </div>

                        <div className="flex items-center gap-2 lg:col-span-9 justify-end">
                            <button
                                type="submit"
                                className="px-4 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                            >
                                Terapkan
                            </button>
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                                >
                                    <RotateCcw className="w-4 h-4" />
                                    <span>Reset</span>
                                </button>
                            )}
                        </div>
                    </form>
                </div>

                {/* Transactions List */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                        <span className="text-sm font-semibold text-slate-800">Daftar {pageTitle}</span>
                        <span className="text-xs font-semibold text-slate-600 tabular-nums">
                            {formatNumber(items.length)} transaksi
                        </span>
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm text-left text-slate-700">
                            <thead className="text-xs font-semibold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3.5 whitespace-nowrap">Tanggal</th>
                                    <th className="px-4 py-3.5">Nama PT</th>
                                    <th className="px-4 py-3.5">Kategori &amp; Keterangan</th>
                                    <th className="px-4 py-3.5 whitespace-nowrap">Metode / Rekening</th>
                                    <th className="px-4 py-3.5 whitespace-nowrap">No. Bukti</th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Nominal (Rp)</th>
                                    <th className="px-4 py-3.5 text-center whitespace-nowrap">Lampiran</th>
                                    <th className="px-4 py-3.5 text-center whitespace-nowrap">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {pagedItems.length > 0 ? (
                                    pagedItems.map((item) => (
                                        <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-900 tabular-nums">
                                                {formatDateId(item.transaction_date)}
                                            </td>
                                            <td className="px-4 py-3.5 max-w-[170px] break-words text-slate-700">
                                                {item.company_name || 'Umum'}
                                            </td>
                                            <td className="px-4 py-3.5 min-w-[220px]">
                                                {item.category && (
                                                    <div className="text-xs font-semibold text-blue-700 mb-0.5">
                                                        {item.category}
                                                    </div>
                                                )}
                                                <div className="text-slate-900 whitespace-pre-wrap leading-snug">
                                                    {item.description}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <div className="font-medium text-slate-900">
                                                    {item.payment_method || '-'}
                                                </div>
                                                {item.account_name && (
                                                    <div className="text-xs text-slate-500">{item.account_name}</div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                                                {item.reference_no || '-'}
                                            </td>
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                <span
                                                    className={`font-bold tabular-nums ${
                                                        isIncome ? 'text-emerald-700' : 'text-red-600'
                                                    }`}
                                                >
                                                    {isIncome ? '+' : '-'}
                                                    {formatRp(item.amount)}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                {item.has_attachment ? (
                                                    <a
                                                        href={item.attachment_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                                                    >
                                                        {item.attachment_is_pdf ? (
                                                            <FileText className="w-3.5 h-3.5" />
                                                        ) : (
                                                            <Paperclip className="w-3.5 h-3.5" />
                                                        )}
                                                        <span>Lihat</span>
                                                    </a>
                                                ) : (
                                                    <span className="text-slate-400 text-xs">-</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        title="Edit"
                                                        aria-label="Edit transaksi"
                                                        className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(item)}
                                                        title="Hapus"
                                                        aria-label="Hapus transaksi"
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
                                            Belum ada data {pageTitle.toLowerCase()}.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-slate-100">
                        {pagedItems.length > 0 ? (
                            pagedItems.map((item) => (
                                <div key={item.id} className="p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-xs text-slate-500 tabular-nums">
                                                {formatDateId(item.transaction_date)}
                                                {item.company_name ? ` · ${item.company_name}` : ''}
                                            </p>
                                            {item.category && (
                                                <p className="text-xs font-semibold text-blue-700 mt-0.5">
                                                    {item.category}
                                                </p>
                                            )}
                                            <p className="text-sm font-semibold text-slate-900 mt-0.5 break-words whitespace-pre-wrap">
                                                {item.description}
                                            </p>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <span
                                                className={`text-sm font-bold tabular-nums ${
                                                    isIncome ? 'text-emerald-700' : 'text-red-600'
                                                }`}
                                            >
                                                {isIncome ? '+' : '-'}
                                                {formatRp(item.amount)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                                        <div>
                                            <span className="text-slate-500 block">Metode / Rekening</span>
                                            <span className="font-semibold text-slate-800">
                                                {[item.payment_method, item.account_name].filter(Boolean).join(' · ') || '-'}
                                            </span>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-slate-500 block">No. Bukti</span>
                                            <span className="font-semibold text-slate-800 break-words">
                                                {item.reference_no || '-'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-1">
                                        <div>
                                            {item.has_attachment && (
                                                <a
                                                    href={item.attachment_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                                                >
                                                    <Paperclip className="w-3.5 h-3.5" />
                                                    <span>Lampiran</span>
                                                    <ExternalLink className="w-3 h-3" />
                                                </a>
                                            )}
                                        </div>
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
                                Belum ada data {pageTitle.toLowerCase()}.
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

            {/* Add / Edit Modal */}
            <Modal show={isModalOpen} onClose={closeModal} maxWidth="2xl">
                <form onSubmit={handleSubmit} className="p-5 sm:p-6">
                    <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
                        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                            {isIncome ? (
                                <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
                            ) : (
                                <ArrowUpRight className="w-5 h-5 text-red-600" />
                            )}
                            {editingItem ? `Edit ${pageTitle}` : `Tambah ${pageTitle}`}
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[68vh] overflow-y-auto pr-1 custom-scrollbar">
                        <div>
                            <InputLabel htmlFor="transaction_date" value="Tanggal" required />
                            <CustomDatePicker
                                id="transaction_date"
                                value={data.transaction_date}
                                onChange={(val) => setData('transaction_date', val)}
                                placeholder="Pilih Tanggal"
                                required
                            />
                            <InputError message={errors.transaction_date} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="company_id" value="Nama PT" />
                            <div className="mt-1">
                                <SearchableSelect
                                    options={companySelectOptions}
                                    value={data.company_id}
                                    onChange={(val) => setData('company_id', val)}
                                    placeholder="Pilih PT (opsional)"
                                />
                            </div>
                            <InputError message={errors.company_id} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="category" value="Kategori" />
                            <TextInput
                                id="category"
                                type="text"
                                list="finance-categories"
                                value={data.category}
                                onChange={(e) => setData('category', e.target.value)}
                                placeholder={isIncome ? 'Penjualan / Piutang / lainnya' : 'Operasional / Supplier / lainnya'}
                                className="mt-1 block w-full"
                            />
                            <InputError message={errors.category} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="amount" value="Nominal (Rp)" required />
                            <div className="relative mt-1">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-500 pointer-events-none">
                                    Rp
                                </span>
                                <input
                                    id="amount"
                                    type="text"
                                    inputMode="decimal"
                                    value={data.amount}
                                    onChange={(e) => setData('amount', formatAmountInput(e.target.value))}
                                    placeholder="0"
                                    required
                                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm font-semibold tabular-nums"
                                />
                            </div>
                            <InputError message={errors.amount} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="payment_method" value="Metode Pembayaran" />
                            <div className="mt-1">
                                <CustomSelect
                                    options={methodFormOptions}
                                    value={data.payment_method}
                                    onChange={(val) => setData('payment_method', val)}
                                    searchable={false}
                                    placeholder="Pilih metode"
                                />
                            </div>
                            <InputError message={errors.payment_method} className="mt-1.5" />
                        </div>

                        <div>
                            <InputLabel htmlFor="account_name" value="Rekening / Kas" />
                            <TextInput
                                id="account_name"
                                type="text"
                                list="finance-accounts"
                                value={data.account_name}
                                onChange={(e) => setData('account_name', e.target.value)}
                                placeholder="Kas Utama / Bank BRI / BCA..."
                                className="mt-1 block w-full"
                            />
                            <InputError message={errors.account_name} className="mt-1.5" />
                        </div>

                        <div className="sm:col-span-2">
                            <InputLabel htmlFor="reference_no" value="No. Bukti / Kwitansi / Faktur" />
                            <TextInput
                                id="reference_no"
                                type="text"
                                value={data.reference_no}
                                onChange={(e) => setData('reference_no', e.target.value)}
                                placeholder="Opsional"
                                className="mt-1 block w-full"
                            />
                            <InputError message={errors.reference_no} className="mt-1.5" />
                        </div>

                        <div className="sm:col-span-2">
                            <InputLabel htmlFor="description" value="Keterangan / Uraian" required />
                            <textarea
                                id="description"
                                rows="3"
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                placeholder={`Tulis keterangan ${pageTitle.toLowerCase()}...`}
                                required
                                className="mt-1 block w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-xl shadow-sm text-sm"
                            />
                            <InputError message={errors.description} className="mt-1.5" />
                        </div>

                        {/* Optional Nota / Attachment Upload */}
                        <div className="sm:col-span-2">
                            <InputLabel htmlFor="attachment" value="Lampiran Nota / Bukti (Foto atau PDF, opsional)" />
                            <div className="mt-1.5 space-y-2">
                                {editingItem?.has_attachment && !data.remove_attachment && !selectedFileName && (
                                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                                        <a
                                            href={editingItem.attachment_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1.5 text-blue-700 font-semibold hover:underline truncate"
                                        >
                                            <Paperclip className="w-3.5 h-3.5 shrink-0" />
                                            <span className="truncate">
                                                {editingItem.attachment_name || 'Lampiran tersimpan'}
                                            </span>
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => setData('remove_attachment', true)}
                                            className="text-red-600 hover:underline font-semibold shrink-0 cursor-pointer"
                                        >
                                            Hapus lampiran
                                        </button>
                                    </div>
                                )}

                                <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 hover:border-blue-500 rounded-xl bg-slate-50/70 hover:bg-blue-50/40 transition-colors cursor-pointer text-sm text-slate-700">
                                    <Upload className="w-4 h-4 text-blue-600 shrink-0" />
                                    <span className="truncate font-medium">
                                        {isCompressing
                                            ? 'Memproses foto...'
                                            : selectedFileName
                                                ? selectedFileName
                                                : 'Pilih file foto / PDF (maks. 15 MB)'}
                                    </span>
                                    <input
                                        ref={fileInputRef}
                                        id="attachment"
                                        type="file"
                                        accept="image/*,.pdf"
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                </label>

                                {selectedFileName && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setData('attachment', null);
                                            setSelectedFileName('');
                                            if (fileInputRef.current) fileInputRef.current.value = '';
                                        }}
                                        className="text-xs text-slate-500 hover:text-red-600 font-medium cursor-pointer"
                                    >
                                        Batalkan file terpilih
                                    </button>
                                )}
                            </div>
                            <InputError message={errors.attachment} className="mt-1.5" />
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
                            disabled={processing || isCompressing}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            {processing ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : `Simpan ${pageTitle}`}
                        </PrimaryButton>
                    </div>
                </form>

                <datalist id="finance-categories">
                    {(categorySuggestions || []).map((c) => (
                        <option key={c} value={c} />
                    ))}
                </datalist>
                <datalist id="finance-accounts">
                    {(accountSuggestions || []).map((a) => (
                        <option key={a} value={a} />
                    ))}
                </datalist>
            </Modal>
        </AuthenticatedLayout>
    );
}
