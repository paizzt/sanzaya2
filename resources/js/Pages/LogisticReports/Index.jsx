import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ExportDropdown from '@/Components/ExportDropdown';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import CustomDatePicker from '@/Components/CustomDatePicker';
import CustomSelect from '@/Components/CustomSelect';
import SearchableSelect from '@/Components/SearchableSelect';
import MultiSelect from '@/Components/MultiSelect';
import { ErrorBoundary } from '@/Components/ErrorBoundary';
import { Head, useForm, router, Link } from '@inertiajs/react';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import Swal from 'sweetalert2';
import {
    ArrowLeft,
    BarChart2,
    Building2,
    Calendar,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    CreditCard,
    Edit,
    MapPin,
    Package,
    PieChart,
    Plus,
    RefreshCw,
    Search,
    SlidersHorizontal,
    Store,
    Table,
    Trash2,
    TrendingUp,
    User as UserIcon,
    X,
} from 'lucide-react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip as ChartTooltip,
    Legend as ChartLegend,
    PointElement,
    LineElement,
    ArcElement,
} from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';
import ChartDataLabels from 'chartjs-plugin-datalabels';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    ArcElement,
    Title,
    ChartTooltip,
    ChartLegend
);

const sanitizeNumericText = (raw) => {
    if (raw === null || raw === undefined) return '';
    return String(raw).replace(/[^0-9.,]/g, '');
};

const parseFlexibleNumber = (raw) => {
    if (raw === null || raw === undefined || raw === '') return 0;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;

    let str = String(raw).trim().replace(/[^0-9.,-]/g, '');
    if (str === '' || str === '-') return 0;

    const hasDot = str.includes('.');
    const hasComma = str.includes(',');

    if (hasDot && hasComma) {
        if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
            str = str.replace(/\./g, '').replace(',', '.');
        } else {
            str = str.replace(/,/g, '');
        }
    } else if (hasComma) {
        const commaCount = (str.match(/,/g) || []).length;
        if (commaCount > 1 || /^-?[1-9]\d{0,2},\d{3}$/.test(str)) {
            str = str.replace(/,/g, '');
        } else {
            str = str.replace(',', '.');
        }
    } else if (hasDot) {
        const dotCount = (str.match(/\./g) || []).length;
        if (dotCount > 1 || /^-?[1-9]\d{0,2}\.\d{3}$/.test(str)) {
            str = str.replace(/\./g, '');
        }
    }

    const num = parseFloat(str);
    return Number.isFinite(num) ? num : 0;
};

const parseRpToNumber = (str) => {
    if (!str) return 0;
    if (typeof str === 'number') return str;
    const s = str.toString().trim();
    if (/^-?\d+\.\d{1,2}$/.test(s)) return parseFloat(s);
    return parseFloat(s.replace(/Rp/gi, '').replace(/\./g, '').replace(/,/g, '.').replace(/ /g, '')) || 0;
};

const hasFraction = (num) => Math.abs(num - Math.round(num)) > 0.00001;

const formatIdNumber = (val) => {
    if (val === null || val === undefined || val === '') return '0';
    const rawNum = typeof val === 'number' ? val : parseFlexibleNumber(val);
    const rounded = Math.round(rawNum * 100) / 100;
    const digits = hasFraction(rounded) ? 2 : 0;
    return rounded.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

const formatRupiah = (val) => {
    const rawNum = typeof val === 'number' ? val : parseFlexibleNumber(val);
    const rounded = Math.round((rawNum || 0) * 100) / 100;
    const digits = hasFraction(rounded) ? 2 : 0;
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(rounded);
};

const formatInitialNumberInput = (val) => {
    if (val === null || val === undefined || val === '') return '';
    const num = parseFloat(val);
    if (!Number.isFinite(num)) return String(val);
    const rounded = Math.round(num * 100) / 100;
    const digits = hasFraction(rounded) ? 2 : 0;
    return rounded.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

const formatAxisRp = (value) => {
    const num = Number(value) || 0;
    const abs = Math.abs(num);
    if (abs >= 1000000000) {
        return 'Rp ' + (num / 1000000000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' M';
    }
    if (abs >= 1000000) {
        return 'Rp ' + (num / 1000000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' Jt';
    }
    if (abs >= 1000) {
        return 'Rp ' + (num / 1000).toLocaleString('id-ID', { maximumFractionDigits: 0 }) + ' Rb';
    }
    return 'Rp ' + num.toLocaleString('id-ID');
};

const formatCompactRp = (value) => {
    const num = Number(value) || 0;
    const abs = Math.abs(num);
    if (abs >= 1000000000) {
        const m = num / 1000000000;
        return 'Rp ' + (Math.abs(m) >= 10 ? m.toFixed(1) : m.toFixed(2)).replace('.', ',') + ' M';
    }
    if (abs >= 1000000) {
        const jt = num / 1000000;
        return 'Rp ' + (Math.abs(jt) >= 10 ? jt.toFixed(1) : jt.toFixed(2)).replace('.', ',') + ' Jt';
    }
    if (abs >= 1000) {
        return 'Rp ' + (num / 1000).toFixed(0) + ' Rb';
    }
    return 'Rp ' + num.toLocaleString('id-ID');
};

const normalizeArrayFilter = (raw) => {
    if (!raw) return [];
    const arr = Array.isArray(raw) ? raw : String(raw).split(',');
    return arr.map((v) => String(v).trim()).filter(Boolean);
};

const DesktopDetailView = ({ isDesktop, detailModal, onClose, renderDetailContent, children }) => {
    const detailRef = useRef(null);

    useEffect(() => {
        if (isDesktop && detailModal.isOpen && detailRef.current) {
            detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [isDesktop, detailModal.isOpen]);

    if (isDesktop && detailModal.isOpen) {
        return (
            <div ref={detailRef} className="scroll-mt-24 space-y-6 animate-panel-enter">
                <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100 mb-6">
                    <div className="flex items-center gap-3 sm:gap-4 mb-5 border-b border-gray-100 pb-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2.5 bg-white text-gray-600 hover:text-blue-700 hover:bg-slate-100 rounded-xl shadow-sm transition-all border border-gray-200 shrink-0 cursor-pointer"
                            title="Kembali"
                            aria-label="Tutup detail"
                        >
                            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                        </button>
                        <h3 className="text-lg sm:text-2xl font-bold text-gray-800 min-w-0 break-words">
                            Detail {detailModal.title}
                        </h3>
                    </div>
                    <div className="custom-scrollbar max-h-[75vh] overflow-y-auto pr-1 sm:pr-2">
                        {renderDetailContent()}
                    </div>
                </div>
                {children}
            </div>
        );
    }

    return <>{children}</>;
};

const EXPORT_COLUMNS = [
    'No',
    'Nama PT',
    'Pelanggan',
    'Jenis',
    'Tanggal',
    'Sales Name',
    'No Faktur',
    'ID PAKET',
    'BRAND',
    'Nama Produk',
    'Qty',
    'Satuan',
    'HNA',
    'Subtotal',
    'PPN',
    'Total',
    'Grand Total',
    'Jenis Brg',
    'Cash / Kredit',
];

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

export default function Index({
    auth,
    items,
    sales = [],
    outlets = [],
    companies = [],
    warehouseStocks = [],
    defaultYear = '',
    availableYears = [],
    filters = {},
    isMarketingRestricted = false,
    lockedSalesName = '',
    summary = {},
}) {
    const reportRows = Array.isArray(items)
        ? items
        : (Array.isArray(items?.data) ? items.data : []);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [detailModal, setDetailModal] = useState({ isOpen: false, title: '', type: '', data: null });
    const [isDesktop, setIsDesktop] = useState(typeof window !== 'undefined' ? window.innerWidth >= 768 : true);
    const [bulanView, setBulanView] = useState('chart'); // 'chart' | 'table'
    const [chartFormat, setChartFormat] = useState('compact'); // 'compact' | 'full'
    const [showFilters, setShowFilters] = useState(false);
    const [showCharts, setShowCharts] = useState(false);
    const [selectedRowDetail, setSelectedRowDetail] = useState(null);
    const [isTableLoading, setIsTableLoading] = useState(false);
    const searchDebounceRef = useRef(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const handleResize = () => setIsDesktop(window.innerWidth >= 768);
            window.addEventListener('resize', handleResize);
            return () => window.removeEventListener('resize', handleResize);
        }
    }, []);

    const currentYear = new Date().getFullYear();
    const resolvedDefaultYear = String(defaultYear || availableYears?.[0] || currentYear);

    const [filterData, setFilterData] = useState({
        bulan: normalizeArrayFilter(filters?.bulan),
        tahun: filters?.tahun || resolvedDefaultYear,
        company_id: normalizeArrayFilter(filters?.company_id),
        jenis_barang: filters?.jenis_barang || '',
        metode_pembayaran: filters?.metode_pembayaran || '',
        outlet_id: filters?.outlet_id || '',
        nama_sales: filters?.nama_sales || '',
        search: filters?.search || '',
        per_page: Number(filters?.per_page || 50),
    });

    useEffect(() => {
        setFilterData({
            bulan: normalizeArrayFilter(filters?.bulan),
            tahun: filters?.tahun || resolvedDefaultYear,
            company_id: normalizeArrayFilter(filters?.company_id),
            jenis_barang: filters?.jenis_barang || '',
            metode_pembayaran: filters?.metode_pembayaran || '',
            outlet_id: filters?.outlet_id || '',
            nama_sales: filters?.nama_sales || '',
            search: filters?.search || '',
            per_page: Number(filters?.per_page || 50),
        });
    }, [
        JSON.stringify(filters?.bulan || []),
        filters?.tahun,
        resolvedDefaultYear,
        JSON.stringify(filters?.company_id || []),
        filters?.jenis_barang,
        filters?.metode_pembayaran,
        filters?.outlet_id,
        filters?.nama_sales,
        filters?.search,
        filters?.per_page,
    ]);

    const yearOptionValues = Array.isArray(availableYears) && availableYears.length > 0
        ? availableYears.map((y) => String(y))
        : Array.from({ length: 10 }, (_, i) => String(currentYear - i));

    const yearOptions = [
        { value: 'all', label: 'Semua Tahun' },
        ...yearOptionValues.map((y) => ({
            value: y,
            label: y,
        })),
    ];

    const activeFilterCount = [
        filterData.bulan.length > 0,
        Boolean(filterData.tahun && filterData.tahun !== resolvedDefaultYear),
        filterData.company_id.length > 0,
        Boolean(filterData.jenis_barang),
        Boolean(filterData.metode_pembayaran),
        Boolean(filterData.outlet_id),
        Boolean(!isMarketingRestricted && filterData.nama_sales),
        Boolean(filterData.search.trim()),
    ].filter(Boolean).length;

    const hasActiveFilters = activeFilterCount > 0;

    const buildCleanRequestPayload = (next) => {
        const payload = {};
        if (next.bulan && next.bulan.length > 0) payload.bulan = next.bulan;
        if (next.tahun && next.tahun !== resolvedDefaultYear) payload.tahun = next.tahun;
        if (next.company_id && next.company_id.length > 0) payload.company_id = next.company_id;
        if (next.jenis_barang) payload.jenis_barang = next.jenis_barang;
        if (next.metode_pembayaran) payload.metode_pembayaran = next.metode_pembayaran;
        if (next.outlet_id) payload.outlet_id = next.outlet_id;
        if (next.nama_sales) payload.nama_sales = next.nama_sales;
        if (next.search && next.search.trim() !== '') payload.search = next.search.trim();
        if (next.per_page && Number(next.per_page) !== 50) payload.per_page = Number(next.per_page);
        return payload;
    };

    const getQueryString = () => {
        const params = new URLSearchParams();
        Object.entries(filterData).forEach(([key, value]) => {
            if (key === 'per_page') return;
            if (Array.isArray(value)) {
                value.forEach((val) => {
                    if (val !== '') params.append(`${key}[]`, val);
                });
            } else if (value !== '' && value !== null && value !== undefined) {
                params.append(key, String(value).trim());
            }
        });
        return params.toString();
    };

    const visitWithFilters = (nextFilters, onlyProps = ['items', 'summary', 'chartData', 'filters']) => {
        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }
        router.get(route('logistic-reports.index'), buildCleanRequestPayload(nextFilters), {
            only: onlyProps,
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onStart: () => setIsTableLoading(true),
            onFinish: () => setIsTableLoading(false),
        });
    };

    // Debounce live search (400ms) so typing does not spam heavy server queries
    useEffect(() => {
        const currentTrimmed = (filterData.search || '').trim();
        const serverTrimmed = (filters?.search || '').trim();
        if (currentTrimmed === serverTrimmed) return undefined;

        searchDebounceRef.current = setTimeout(() => {
            visitWithFilters(filterData);
        }, 400);

        return () => {
            if (searchDebounceRef.current) {
                clearTimeout(searchDebounceRef.current);
                searchDebounceRef.current = null;
            }
        };
    }, [filterData.search]);

    const handlePerPageChange = (nextPerPage) => {
        const nextFilters = { ...filterData, per_page: Number(nextPerPage) };
        setFilterData(nextFilters);
        visitWithFilters(nextFilters, ['items', 'filters']);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        visitWithFilters(filterData);
    };

    const applyFilter = (key, value) => {
        const nextFilters = { ...filterData, [key]: value };
        setFilterData(nextFilters);
        visitWithFilters(nextFilters);
    };

    const resetFilter = () => {
        const cleared = {
            bulan: [],
            tahun: resolvedDefaultYear,
            company_id: [],
            jenis_barang: '',
            metode_pembayaran: '',
            outlet_id: '',
            nama_sales: isMarketingRestricted ? lockedSalesName : '',
            search: '',
            per_page: filterData.per_page || 50,
        };
        setFilterData(cleared);
        visitWithFilters(cleared);
    };

    const getTodayDate = () => {
        const today = new Date();
        return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    };

    const { data, setData, post, put, delete: destroy, processing, errors, reset, clearErrors, transform } = useForm({
        tanggal: getTodayDate(),
        company_id: '',
        outlet_name: '',
        warehouse_stock_id: '',
        jenis_pelanggan: '',
        nama_sales: isMarketingRestricted ? lockedSalesName : '',
        no_faktur: '',
        id_paket: '',
        brand: '',
        nama_produk: '',
        qty: '',
        satuan: '',
        hna: '',
        subtotal: '',
        ppn_percentage: '11',
        ppn: '',
        total: '',
        grand_total: '',
        jenis_barang: '',
        metode_pembayaran: '',
    });

    const warehouseStockMap = useMemo(() => {
        const map = new Map();
        (warehouseStocks || []).forEach((s) => map.set(String(s.id), s));
        return map;
    }, [warehouseStocks]);

    const warehouseStockOptions = useMemo(
        () => [
            { value: '', label: 'Tidak dihubungkan (input manual)' },
            ...(warehouseStocks || []).map((s) => ({
                value: String(s.id),
                label: `${s.name}${s.code ? ` [${s.code}]` : ''} (Stok: ${Number(s.quantity || 0).toLocaleString('id-ID')}${s.unit ? ` ${s.unit}` : ''})`,
            })),
        ],
        [warehouseStocks]
    );

    const selectedWarehouseStock = data.warehouse_stock_id
        ? warehouseStockMap.get(String(data.warehouse_stock_id))
        : null;

    const projectedStockAfterSale = useMemo(() => {
        if (!selectedWarehouseStock) return null;
        const currentQty = Number(selectedWarehouseStock.quantity) || 0;
        const saleQty = Math.max(0, Math.round(parseFlexibleNumber(data.qty)));
        if (editingItem && String(editingItem.warehouse_stock_id || '') === String(selectedWarehouseStock.id)) {
            const oldQty = Math.max(0, Math.round(parseFlexibleNumber(editingItem.qty)));
            return currentQty + oldQty - saleQty;
        }
        return currentQty - saleQty;
    }, [selectedWarehouseStock, data.qty, editingItem]);

    const handleSelectWarehouseStock = (val) => {
        const nextId = val ? String(val) : '';
        const picked = nextId ? warehouseStockMap.get(nextId) : null;
        setData((prev) => {
            const next = { ...prev, warehouse_stock_id: nextId };
            if (picked) {
                next.nama_produk = picked.name || prev.nama_produk;
                if (picked.unit) next.satuan = picked.unit;
                if (!prev.jenis_barang && picked.category) {
                    const catUp = String(picked.category).toUpperCase();
                    if (catUp.includes('BMHP')) next.jenis_barang = 'BMHP';
                    else if (catUp.includes('ALAT')) next.jenis_barang = 'ALAT';
                }
            }
            return next;
        });
    };

    useEffect(() => {
        const q = parseFlexibleNumber(data.qty);
        const h = parseFlexibleNumber(data.hna);
        const sub = Math.round(q * h * 100) / 100;

        if (sub !== parseFlexibleNumber(data.subtotal) || (data.qty === '' && data.hna === '' && data.subtotal !== '')) {
            setData((current) => ({ ...current, subtotal: data.qty === '' && data.hna === '' ? '' : sub }));
        }
    }, [data.qty, data.hna]);

    useEffect(() => {
        if (data.subtotal === '' && data.ppn_percentage === '') return;

        const subtotal = parseFlexibleNumber(data.subtotal);
        const ppnPercent = parseFlexibleNumber(data.ppn_percentage);
        const p = Math.round(subtotal * (ppnPercent / 100) * 100) / 100;
        const tot = Math.round((subtotal + p) * 100) / 100;

        if (p !== parseFlexibleNumber(data.ppn) || tot !== parseFlexibleNumber(data.total)) {
            setData((current) => ({ ...current, ppn: p, total: tot }));
        }
    }, [data.subtotal, data.ppn_percentage]);

    const openModal = (item = null) => {
        if (item) {
            setEditingItem(item);

            let ppnPercent = '11';
            if (Number(item.subtotal) > 0 && item.ppn !== null && item.ppn !== undefined) {
                const calcPct = Math.round((Number(item.ppn) / Number(item.subtotal)) * 10000) / 100;
                ppnPercent = String(calcPct).replace('.', ',');
            }

            setData({
                tanggal: item.tanggal || getTodayDate(),
                company_id: item.company_id ? String(item.company_id) : '',
                outlet_name: item.outlet ? item.outlet.name : '',
                warehouse_stock_id: item.warehouse_stock_id ? String(item.warehouse_stock_id) : '',
                jenis_pelanggan: item.jenis_pelanggan || '',
                nama_sales: item.nama_sales || '',
                no_faktur: item.no_faktur || '',
                id_paket: item.id_paket || '',
                brand: item.brand || '',
                nama_produk: item.nama_produk || '',
                qty: item.qty !== null && item.qty !== undefined ? String(item.qty) : '',
                satuan: item.satuan || '',
                hna: formatInitialNumberInput(item.hna),
                subtotal: item.subtotal !== null && item.subtotal !== undefined ? Number(item.subtotal) : '',
                ppn_percentage: ppnPercent,
                ppn: item.ppn !== null && item.ppn !== undefined ? Number(item.ppn) : '',
                total: item.total !== null && item.total !== undefined ? Number(item.total) : '',
                grand_total: item.grand_total || '',
                jenis_barang: item.jenis_barang || '',
                metode_pembayaran: item.metode_pembayaran || '',
            });
        } else {
            setEditingItem(null);
            reset();
            setTimeout(() => {
                setData((current) => ({
                    ...current,
                    tanggal: getTodayDate(),
                    ppn_percentage: '11',
                    nama_sales: isMarketingRestricted ? lockedSalesName : '',
                }));
            }, 0);
        }
        clearErrors();
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        reset();
        setEditingItem(null);
    };

    const submit = (e) => {
        e.preventDefault();

        transform((formData) => ({
            ...formData,
            hna: formData.hna === '' ? '' : parseFlexibleNumber(formData.hna),
            subtotal: formData.subtotal === '' ? '' : parseFlexibleNumber(formData.subtotal),
            ppn: formData.ppn === '' ? '' : parseFlexibleNumber(formData.ppn),
            total: formData.total === '' ? '' : parseFlexibleNumber(formData.total),
        }));

        if (editingItem) {
            put(route('logistic-reports.update', editingItem.id), {
                preserveScroll: true,
                onSuccess: () => {
                    closeModal();
                    Swal.fire({
                        icon: 'success',
                        title: 'Berhasil',
                        text: 'Data penjualan berhasil diperbarui.',
                        timer: 1500,
                        showConfirmButton: false,
                    });
                },
            });
        } else {
            post(route('logistic-reports.store'), {
                preserveScroll: true,
                onSuccess: () => {
                    closeModal();
                    Swal.fire({
                        icon: 'success',
                        title: 'Berhasil',
                        text: 'Data penjualan baru berhasil ditambahkan.',
                        timer: 1500,
                        showConfirmButton: false,
                    });
                },
            });
        }
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Hapus data penjualan?',
            text: 'Data yang dihapus tidak dapat dikembalikan. Jika terhubung ke Stok Gudang, stok akan dikembalikan otomatis.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#2563eb',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('logistic-reports.destroy', id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        Swal.fire({
                            icon: 'success',
                            title: 'Terhapus',
                            text: 'Data penjualan berhasil dihapus.',
                            timer: 1500,
                            showConfirmButton: false,
                        });
                    },
                });
            }
        });
    };

    const getProgressMeta = (capaianStr) => {
        if (!capaianStr || capaianStr === '-') {
            return { fillPerc: 0, barColor: 'bg-gray-300', badgeColor: 'bg-gray-200 text-gray-700' };
        }
        let perc = parseFloat(String(capaianStr).replace(',', '.').replace('%', ''));
        if (isNaN(perc)) perc = 0;
        const fillPerc = Math.min(Math.max(perc, 0), 100);

        if (perc < 34) {
            return { fillPerc, barColor: 'bg-red-600', badgeColor: 'bg-red-600 text-white' };
        }
        if (perc < 67) {
            return { fillPerc, barColor: 'bg-amber-600', badgeColor: 'bg-amber-600 text-white' };
        }
        return { fillPerc, barColor: 'bg-emerald-600', badgeColor: 'bg-emerald-600 text-white' };
    };

    const handleCardKeyDown = (e, onActivate) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onActivate();
        }
    };

    const openTargetMonthlyDetail = () => {
        const hasData =
            (summary?.target_detail && Object.keys(summary.target_detail).length > 0) ||
            (summary?.pt_penjualan_bulan_ini && Object.keys(summary.pt_penjualan_bulan_ini).length > 0) ||
            (summary?.sales_penjualan_bulan_ini && Object.keys(summary.sales_penjualan_bulan_ini).length > 0);
        if (hasData) {
            setDetailModal({
                isOpen: true,
                title: 'Target Bulanan',
                type: 'target',
                data: summary?.target_detail || {},
            });
        }
    };

    const openTargetAnnualDetail = () => {
        const hasData =
            (summary?.target_tahunan_detail && Object.keys(summary.target_tahunan_detail).length > 0) ||
            (summary?.pt_penjualan_tahunan && Object.keys(summary.pt_penjualan_tahunan).length > 0) ||
            (summary?.sales_penjualan_tahunan && Object.keys(summary.sales_penjualan_tahunan).length > 0);
        if (hasData) {
            setDetailModal({
                isOpen: true,
                title: 'Target Tahunan',
                type: 'target',
                data: summary?.target_tahunan_detail || {},
            });
        }
    };

    const renderDetailContent = () => {
        const isTargetMonthly = detailModal.type === 'target' && detailModal.title === 'Target Bulanan';
        const isTargetAnnual = detailModal.type === 'target' && detailModal.title === 'Target Tahunan';

        const ptData = isTargetMonthly
            ? (summary?.pt_penjualan_bulan_ini || summary?.pt_penjualan_detail)
            : isTargetAnnual
                ? (summary?.pt_penjualan_tahunan || summary?.pt_penjualan_detail)
                : null;
        const ptTitle = isTargetMonthly
            ? 'Total Penjualan per PT (Bulan Ini)'
            : 'Total Penjualan per PT (Tahunan)';

        const salesData = isTargetMonthly
            ? (summary?.sales_penjualan_bulan_ini || summary?.penjualan_detail)
            : isTargetAnnual
                ? (summary?.sales_penjualan_tahunan || summary?.penjualan_detail)
                : null;
        const salesTitle = isTargetMonthly
            ? 'Total Penjualan per Sales (Bulan Ini)'
            : 'Total Penjualan per Sales (Tahunan)';

        const hasPrimary = detailModal.data && Object.keys(detailModal.data).length > 0;
        const hasPt = ptData && Object.keys(ptData).length > 0;
        const hasSales = salesData && Object.keys(salesData).length > 0;

        if (!hasPrimary && !hasPt && !hasSales) {
            return (
                <div className="text-center py-8 text-sm text-gray-500">
                    Tidak ada detail data yang tersedia.
                </div>
            );
        }

        let totalValue = null;
        if (detailModal.type === 'target') {
            totalValue = isTargetMonthly ? summary?.total_penjualan_bulan_ini : summary?.total_penjualan;
        } else if (detailModal.type === 'outlet') {
            totalValue = summary?.total_outlet || summary?.total_penjualan_filtered;
        } else if (detailModal.type === 'produk') {
            totalValue = summary?.total_produk || summary?.total_penjualan_filtered;
        }

        return (
            <div className="space-y-3">
                {totalValue && (
                    <div className="flex flex-wrap justify-between items-center p-3.5 sm:p-4 mb-2 bg-slate-900 rounded-xl border border-slate-800 gap-2">
                        <span className="font-bold text-slate-200 text-xs sm:text-base shrink-0">
                            Total Keseluruhan
                        </span>
                        <span className="font-bold text-white text-sm sm:text-lg text-right break-words tabular-nums">
                            {totalValue}
                        </span>
                    </div>
                )}

                {hasPt && (
                    <div className="mb-4 pb-4 border-b-2 border-dashed border-gray-200">
                        <h4 className="text-sm font-bold text-gray-800 mb-3 px-1">{ptTitle}</h4>
                        <div className="flex justify-between items-center text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider px-3 pb-2 border-b border-gray-100">
                            <span>Nama PT</span>
                            <span>Total (Rp)</span>
                        </div>
                        <div className="space-y-2.5 mt-3 max-h-[55vh] overflow-y-auto pr-1 custom-scrollbar">
                            {Object.entries(ptData).map(([key, value], idx) => (
                                <div
                                    key={idx}
                                    className="flex flex-col sm:flex-row sm:justify-between sm:items-center p-3 bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-200 transition-colors gap-1.5 sm:gap-3"
                                >
                                    <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
                                        <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] sm:text-xs font-bold shrink-0">
                                            {idx + 1}
                                        </div>
                                        <div className="text-xs sm:text-sm font-medium text-gray-800 break-words leading-snug" title={key}>
                                            {key}
                                        </div>
                                    </div>
                                    <span className="text-xs sm:text-sm font-bold text-gray-900 shrink-0 text-right tabular-nums pl-7 sm:pl-0">
                                        {value}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {hasSales && (
                    <div className="mb-4 pb-4 border-b-2 border-dashed border-gray-200">
                        <h4 className="text-sm font-bold text-gray-800 mb-3 px-1">{salesTitle}</h4>
                        <div className="flex justify-between items-center text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider px-3 pb-2 border-b border-gray-100">
                            <span>Nama Sales</span>
                            <span>Total (Rp)</span>
                        </div>
                        <div className="space-y-2.5 mt-3 max-h-[55vh] overflow-y-auto pr-1 custom-scrollbar">
                            {Object.entries(salesData).map(([key, value], idx) => (
                                <div
                                    key={idx}
                                    className="flex flex-col sm:flex-row sm:justify-between sm:items-center p-3 bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-200 transition-colors gap-1.5 sm:gap-3"
                                >
                                    <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
                                        <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] sm:text-xs font-bold shrink-0">
                                            {idx + 1}
                                        </div>
                                        <div className="text-xs sm:text-sm font-medium text-gray-800 break-words leading-snug" title={key}>
                                            {key}
                                        </div>
                                    </div>
                                    <span className="text-xs sm:text-sm font-bold text-gray-900 shrink-0 text-right tabular-nums pl-7 sm:pl-0">
                                        {value}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {hasPrimary && (
                    <div>
                        {detailModal.type === 'target' && (
                            <h4 className="text-sm font-bold text-gray-800 mb-3 px-1">Rincian Target &amp; Capaian</h4>
                        )}
                        {detailModal.type === 'outlet' && (
                            <h4 className="text-sm font-bold text-gray-800 mb-3 px-1">Peringkat Outlet Teratas</h4>
                        )}
                        {detailModal.type === 'produk' && (
                            <h4 className="text-sm font-bold text-gray-800 mb-3 px-1">Peringkat Produk Terlaris</h4>
                        )}

                        <div className="flex justify-between items-center text-[11px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider px-3 pb-2 border-b border-gray-100 gap-2">
                            <span>
                                {detailModal.type === 'target'
                                    ? 'Nama PT / Sales'
                                    : detailModal.type === 'outlet'
                                        ? 'Nama Outlet'
                                        : 'Nama Produk'}
                            </span>
                            <span className="text-right">
                                {detailModal.type === 'target' ? 'Realisasi (% Capaian)' : 'Nilai'}
                            </span>
                        </div>

                        <div className="space-y-2.5 mt-3 max-h-[55vh] overflow-y-auto pr-1 custom-scrollbar">
                            {detailModal.type === 'outlet' || detailModal.type === 'produk'
                                ? Object.entries(detailModal.data || {}).map(([key, value], idx) => (
                                    <div key={idx} className="bg-white rounded-xl border border-gray-200 p-3.5 sm:p-4 shadow-sm">
                                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start border-b border-gray-100 pb-3 mb-3 gap-2">
                                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                                <div
                                                    className={`w-6 h-6 rounded-full ${detailModal.type === 'outlet'
                                                            ? 'bg-blue-600 text-white'
                                                            : 'bg-slate-900 text-white'
                                                        } flex items-center justify-center text-xs font-bold shrink-0`}
                                                >
                                                    {idx + 1}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h5 className="font-bold text-gray-800 text-xs sm:text-sm break-words leading-snug">
                                                        {key}
                                                    </h5>
                                                    {detailModal.type === 'produk' && typeof value === 'object' && value?.qty !== undefined && (
                                                        <p className="text-[11px] text-gray-500 mt-0.5 break-words">
                                                            Qty:{' '}
                                                            <span className="font-semibold text-gray-700">
                                                                {Number(value?.qty || 0).toLocaleString('id-ID')} {value?.satuan || ''}
                                                            </span>
                                                            {value?.count && (
                                                                <span className="ml-2 text-gray-500">({value.count} transaksi)</span>
                                                            )}
                                                        </p>
                                                    )}
                                                    {detailModal.type === 'outlet' && typeof value === 'object' && value?.count && (
                                                        <p className="text-[11px] text-gray-500 mt-0.5">{value.count} transaksi</p>
                                                    )}
                                                </div>
                                            </div>
                                            <span className="font-bold text-gray-900 text-xs sm:text-sm shrink-0 text-right tabular-nums pl-8 sm:pl-0">
                                                {typeof value === 'object' ? (value?.total_formatted || '-') : value}
                                            </span>
                                        </div>

                                        {typeof value === 'object' && (value?.pt || value?.bulan) && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                                                {value?.pt && Object.keys(value.pt).length > 0 && (
                                                    <div className="min-w-0">
                                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                                                            Berdasarkan PT
                                                        </p>
                                                        <div className="space-y-1">
                                                            {Object.entries(value.pt).map(([pt, val]) => (
                                                                <div key={pt} className="flex justify-between gap-2 text-[11px] sm:text-xs">
                                                                    <span className="text-gray-600 truncate min-w-0" title={pt}>
                                                                        {pt}
                                                                    </span>
                                                                    <span className="font-semibold text-gray-800 shrink-0 tabular-nums">
                                                                        {val}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                                {value?.bulan && Object.keys(value.bulan).length > 0 && (
                                                    <div className="min-w-0">
                                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                                                            Berdasarkan Bulan
                                                        </p>
                                                        <div className="space-y-1">
                                                            {Object.entries(value.bulan).map(([bln, val]) => (
                                                                <div key={bln} className="flex justify-between gap-2 text-[11px] sm:text-xs">
                                                                    <span className="text-gray-600 truncate min-w-0" title={bln}>
                                                                        {bln}
                                                                    </span>
                                                                    <span className="font-semibold text-gray-800 shrink-0 tabular-nums">
                                                                        {val}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))
                                : Object.entries(detailModal.data || {}).map(([key, value], idx) => (
                                    <div
                                        key={idx}
                                        className="flex flex-col sm:flex-row sm:justify-between sm:items-center p-3 bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-100 transition-colors gap-1.5 sm:gap-3"
                                    >
                                        <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
                                            <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] sm:text-xs font-bold shrink-0">
                                                {idx + 1}
                                            </div>
                                            <div className="text-xs sm:text-sm font-medium text-gray-800 break-words leading-snug" title={key}>
                                                {key}
                                            </div>
                                        </div>
                                        <span className="text-xs sm:text-sm font-bold text-gray-900 shrink-0 text-right tabular-nums pl-7 sm:pl-0">
                                            {value}
                                        </span>
                                    </div>
                                ))}
                        </div>
                    </div>
                )}
            </div>
        );
    };

    const renderLogistikCharts = () => {
        if (!summary) return null;

        const dataSales =
            summary.penjualan_detail && Object.keys(summary.penjualan_detail).length > 0
                ? Object.entries(summary.penjualan_detail)
                    .map(([name, val]) => ({ name, Penjualan: parseRpToNumber(val) }))
                    .slice(0, 10)
                : [];

        const dataBulan =
            summary.bulan_detail && Object.keys(summary.bulan_detail).length > 0
                ? Object.entries(summary.bulan_detail).map(([name, val]) => ({
                    name,
                    Penjualan: parseRpToNumber(val),
                }))
                : [];

        const piePalette = [
            '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
            '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
        ];

        const dataBrand =
            summary.brand_detail && Object.keys(summary.brand_detail).length > 0
                ? Object.entries(summary.brand_detail)
                    .map(([name, val], index) => ({
                        name,
                        Penjualan: parseRpToNumber(val),
                        color: piePalette[index % piePalette.length],
                    }))
                    .slice(0, 10)
                : [];

        if (dataSales.length === 0 && dataBulan.length === 0 && dataBrand.length === 0) return null;

        const maxBulanPenjualan = dataBulan.length > 0 ? Math.max(...dataBulan.map((d) => d.Penjualan), 1) : 1;

        const pieOptions = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        font: { size: 11 },
                        boxWidth: 12,
                        padding: 10,
                    },
                },
                tooltip: {
                    callbacks: {
                        label: (context) =>
                            ' ' +
                            new Intl.NumberFormat('id-ID', {
                                style: 'currency',
                                currency: 'IDR',
                                minimumFractionDigits: 0,
                            }).format(context.raw),
                    },
                },
            },
        };

        const bulanMinWidth =
            chartFormat === 'full'
                ? `${Math.max(dataBulan.length * 118, 760)}px`
                : !isDesktop
                    ? `${Math.max(dataBulan.length * 70, 560)}px`
                    : dataBulan.length > 8
                        ? `${Math.max(dataBulan.length * 76, 720)}px`
                        : '100%';

        return (
            <div className="flex flex-col gap-5 sm:gap-6">
                {dataBulan.length > 0 && (
                    <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-gray-100 w-full min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-3 border-b border-gray-100 gap-2.5">
                            <h4 className="font-bold text-sm sm:text-base text-gray-800 flex items-center gap-2 min-w-0">
                                <TrendingUp className="w-5 h-5 text-blue-600 shrink-0" />
                                <span className="truncate">Penjualan Per Bulan</span>
                            </h4>

                            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                                {bulanView === 'chart' && (
                                    <button
                                        type="button"
                                        onClick={() => setChartFormat((prev) => (prev === 'compact' ? 'full' : 'compact'))}
                                        className="text-xs px-3 py-1.5 min-h-[36px] bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-xl font-medium transition-colors border border-gray-200 whitespace-nowrap cursor-pointer"
                                    >
                                        {chartFormat === 'compact' ? 'Label: Singkat (M/Jt)' : 'Label: Penuh (Rp)'}
                                    </button>
                                )}

                                <div className="inline-flex p-0.5 bg-gray-100 rounded-xl text-xs font-semibold border border-gray-200">
                                    <button
                                        type="button"
                                        onClick={() => setBulanView('chart')}
                                        className={`px-3 py-1.5 min-h-[34px] rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${bulanView === 'chart'
                                                ? 'bg-white text-blue-600 shadow-sm'
                                                : 'text-gray-600 hover:text-gray-900'
                                            }`}
                                    >
                                        <BarChart2 className="w-3.5 h-3.5" /> Grafik
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBulanView('table')}
                                        className={`px-3 py-1.5 min-h-[34px] rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${bulanView === 'table'
                                                ? 'bg-white text-blue-600 shadow-sm'
                                                : 'text-gray-600 hover:text-gray-900'
                                            }`}
                                    >
                                        <Table className="w-3.5 h-3.5" /> Rincian
                                    </button>
                                </div>
                            </div>
                        </div>

                        {bulanView === 'table' ? (
                            <div className="space-y-2.5">
                                <div className="flex justify-between items-center text-xs font-bold text-gray-500 uppercase tracking-wider px-2 pb-1.5 border-b border-gray-100">
                                    <span>Bulan</span>
                                    <span>Total Penjualan</span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
                                    {dataBulan.map((item, idx) => {
                                        const percentOfMax = maxBulanPenjualan > 0 ? (item.Penjualan / maxBulanPenjualan) * 100 : 0;
                                        return (
                                            <div
                                                key={idx}
                                                className="p-3 rounded-2xl border bg-gray-50 hover:bg-gray-100 border-gray-100 transition-all"
                                            >
                                                <div className="flex justify-between items-center gap-2 mb-1.5">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <div className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 bg-slate-900 text-white">
                                                            {idx + 1}
                                                        </div>
                                                        <span className="font-bold text-xs sm:text-sm text-gray-800 truncate">
                                                            {item.name}
                                                        </span>
                                                    </div>
                                                    <span className="font-extrabold text-xs sm:text-sm text-blue-700 text-right tabular-nums shrink-0">
                                                        {'Rp ' + new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(item.Penjualan)}
                                                    </span>
                                                </div>
                                                <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full bg-blue-500"
                                                        style={{ width: `${percentOfMax}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : (
                            <div className="w-full overflow-x-auto custom-scrollbar pb-2">
                                <div className="h-64 sm:h-72 lg:h-80" style={{ minWidth: bulanMinWidth }}>
                                    <Bar
                                        plugins={[ChartDataLabels]}
                                        data={{
                                            labels: dataBulan.map((d) => d.name),
                                            datasets: [
                                                {
                                                    data: dataBulan.map((d) => d.Penjualan),
                                                    backgroundColor: '#3b82f6',
                                                    borderRadius: 6,
                                                    maxBarThickness: 56,
                                                },
                                            ],
                                        }}
                                        options={{
                                            responsive: true,
                                            maintainAspectRatio: false,
                                            plugins: {
                                                legend: { display: false },
                                                datalabels: {
                                                    anchor: 'end',
                                                    align: 'top',
                                                    offset: 2,
                                                    color: '#1d4ed8',
                                                    font: { weight: 'bold', size: chartFormat === 'full' ? 9 : 10 },
                                                    formatter: (value) => {
                                                        if (!value || value === 0) return '';
                                                        if (chartFormat === 'compact') {
                                                            return formatCompactRp(value);
                                                        }
                                                        return 'Rp ' + new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(value);
                                                    },
                                                },
                                                tooltip: {
                                                    callbacks: {
                                                        label: (context) =>
                                                            new Intl.NumberFormat('id-ID', {
                                                                style: 'currency',
                                                                currency: 'IDR',
                                                                minimumFractionDigits: 0,
                                                            }).format(context.raw),
                                                    },
                                                },
                                            },
                                            layout: {
                                                padding: { top: 30, left: 4, right: 8 },
                                            },
                                            scales: {
                                                x: {
                                                    grid: { display: false },
                                                    ticks: {
                                                        font: { size: !isDesktop ? 10 : 11 },
                                                        color: '#4b5563',
                                                        maxRotation: !isDesktop ? 40 : 0,
                                                        autoSkip: false,
                                                    },
                                                },
                                                y: {
                                                    grid: { color: '#f0f0f0', drawBorder: false },
                                                    border: { display: false },
                                                    ticks: {
                                                        font: { size: !isDesktop ? 10 : 11 },
                                                        color: '#4b5563',
                                                        callback: formatAxisRp,
                                                    },
                                                },
                                            },
                                        }}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {(dataSales.length > 0 || dataBrand.length > 0) && (
                    <div className={`grid grid-cols-1 ${dataSales.length > 0 && dataBrand.length > 0 ? 'lg:grid-cols-2' : ''} gap-5 sm:gap-6`}>
                        {dataSales.length > 0 && (
                            <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-gray-100 min-w-0">
                                <h4 className="font-bold text-sm sm:text-base text-gray-800 mb-4 flex items-center gap-2">
                                    <PieChart className="w-5 h-5 text-blue-600 shrink-0" />
                                    <span className="truncate">Top 10 Penjualan per Sales</span>
                                </h4>
                                <div className="h-80 sm:h-96 w-full flex items-center justify-center">
                                    <Pie
                                        data={{
                                            labels: dataSales.map((d) => d.name),
                                            datasets: [
                                                {
                                                    data: dataSales.map((d) => d.Penjualan),
                                                    backgroundColor: piePalette,
                                                    borderWidth: 2,
                                                    borderColor: '#ffffff',
                                                },
                                            ],
                                        }}
                                        options={pieOptions}
                                    />
                                </div>
                            </div>
                        )}

                        {dataBrand.length > 0 && (
                            <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-gray-100 min-w-0">
                                <h4 className="font-bold text-sm sm:text-base text-gray-800 mb-4 flex items-center gap-2">
                                    <Package className="w-5 h-5 text-emerald-600 shrink-0" />
                                    <span className="truncate">Penjualan per Brand</span>
                                </h4>
                                <div className="h-80 sm:h-96 w-full flex items-center justify-center">
                                    <Pie
                                        data={{
                                            labels: dataBrand.map((d) => d.name),
                                            datasets: [
                                                {
                                                    data: dataBrand.map((d) => d.Penjualan),
                                                    backgroundColor: dataBrand.map((d) => d.color),
                                                    borderWidth: 0,
                                                    hoverOffset: 4,
                                                },
                                            ],
                                        }}
                                        options={pieOptions}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    };

    const jenisBreakdown = summary?.jenis_breakdown || {
        all_count: summary?.total_transaksi || 0,
        all_total: summary?.total_pendapatan || 0,
        bmhp_count: 0,
        bmhp_total: summary?.pendapatan_bmhp || 0,
        alat_count: 0,
        alat_total: summary?.pendapatan_alat || 0,
    };

    const monthlyMeta = getProgressMeta(summary?.capaian_target);
    const annualMeta = getProgressMeta(summary?.capaian_tahunan);

    return (
        <ErrorBoundary>
            <AuthenticatedLayout
                user={auth.user}
                header={<h2 className="font-bold text-xl sm:text-2xl text-gray-800 leading-tight">Penjualan</h2>}
            >
                <Head title="Penjualan" />

                <div className="pb-6 pt-0 space-y-5 sm:space-y-6">
                    {/* Top Bar */}
                    <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 sm:gap-4">
                        <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-bold text-gray-800 flex items-center gap-2 min-w-0">
                                <BarChart2 className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 shrink-0" />
                                <span className="truncate">Ringkasan &amp; Data Penjualan</span>
                            </h3>
                        </div>

                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
                            <button
                                type="button"
                                onClick={() => setShowFilters((prev) => !prev)}
                                aria-expanded={showFilters}
                                aria-controls="penjualan-filter-panel"
                                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border shadow-sm transition-colors min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                                    showFilters
                                        ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                                        : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-100 hover:text-blue-700'
                                }`}
                            >
                                <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Filter</span>
                                {activeFilterCount > 0 && (
                                    <span
                                        className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums ${
                                            showFilters ? 'bg-white text-slate-900' : 'bg-blue-600 text-white'
                                        }`}
                                    >
                                        {activeFilterCount}
                                    </span>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowCharts((prev) => !prev)}
                                aria-expanded={showCharts}
                                aria-controls="penjualan-charts-panel"
                                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border shadow-sm transition-colors min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                                    showCharts
                                        ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                                        : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-100 hover:text-blue-700'
                                }`}
                            >
                                <BarChart2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Grafik</span>
                            </button>

                            <div className="w-full sm:w-auto [&>div]:w-full sm:[&>div]:w-auto">
                                <ExportDropdown
                                    pdfRoute={`${route('logistic-reports.export.pdf')}?${getQueryString()}`}
                                    excelRoute={`${route('logistic-reports.export.excel')}?${getQueryString()}`}
                                    availableColumns={EXPORT_COLUMNS}
                                    className="w-full sm:w-auto min-h-[44px]"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => openModal()}
                                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-colors min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600"
                            >
                                <Plus className="w-4 h-4 shrink-0" />
                                Tambah Data
                            </button>
                        </div>
                    </div>

                    {/* Filter Bar (Toggleable) */}
                    {showFilters && (
                    <div
                        id="penjualan-filter-panel"
                        className="bg-white p-3.5 sm:p-4 lg:p-5 rounded-2xl shadow-sm border border-gray-100 relative z-30 animate-panel-enter"
                    >
                        <form
                            onSubmit={handleSearchSubmit}
                            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3 items-start"
                        >
                            {/* Bulan */}
                            <div className="relative z-40 min-w-0 sm:col-span-1 lg:col-span-3">
                                <MultiSelect
                                    options={MONTH_OPTIONS}
                                    value={filterData.bulan}
                                    onChange={(val) => applyFilter('bulan', val)}
                                    icon={Calendar}
                                    placeholder="Semua Bulan"
                                />
                            </div>

                            {/* Tahun */}
                            <div className="relative z-30 min-w-0 sm:col-span-1 lg:col-span-2">
                                <CustomSelect
                                    value={filterData.tahun}
                                    onChange={(val) => applyFilter('tahun', val)}
                                    options={yearOptions}
                                    icon={Calendar}
                                    searchable={false}
                                    placeholder="Semua Tahun"
                                />
                            </div>

                            {/* Nama PT */}
                            <div className="relative z-20 min-w-0 sm:col-span-1 lg:col-span-4">
                                <MultiSelect
                                    options={(companies || []).map((c) => ({ value: String(c.id), label: c.name }))}
                                    value={filterData.company_id}
                                    onChange={(val) => applyFilter('company_id', val)}
                                    icon={Building2}
                                    placeholder="Semua PT"
                                />
                            </div>

                            {/* Nama Sales */}
                            <div className="relative z-20 min-w-0 sm:col-span-1 lg:col-span-3">
                                {isMarketingRestricted ? (
                                    <div className="flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-sm font-semibold text-slate-700 truncate">
                                        <UserIcon className="w-4 h-4 text-slate-500 shrink-0" />
                                        <span className="truncate">{lockedSalesName || auth?.user?.name || '-'}</span>
                                    </div>
                                ) : (
                                    <CustomSelect
                                        value={filterData.nama_sales}
                                        onChange={(val) => applyFilter('nama_sales', val)}
                                        options={[
                                            { value: '', label: 'Semua Sales' },
                                            ...(sales || []).map((s) => ({ value: s.name, label: s.name })),
                                        ]}
                                        icon={UserIcon}
                                        placeholder="Semua Sales"
                                    />
                                )}
                            </div>

                            {/* Pelanggan */}
                            <div className="relative z-10 min-w-0 sm:col-span-2 lg:col-span-3">
                                <CustomSelect
                                    value={filterData.outlet_id}
                                    onChange={(val) => applyFilter('outlet_id', val)}
                                    options={[
                                        { value: '', label: 'Semua Pelanggan' },
                                        ...(outlets || []).map((o) => ({ value: String(o.id), label: o.name })),
                                    ]}
                                    icon={Store}
                                    placeholder="Semua Pelanggan"
                                />
                            </div>

                            {/* Jenis Barang */}
                            <div className="relative z-10 min-w-0 sm:col-span-1 lg:col-span-2">
                                <CustomSelect
                                    value={filterData.jenis_barang}
                                    onChange={(val) => applyFilter('jenis_barang', val)}
                                    options={[
                                        { value: '', label: 'Semua Jenis' },
                                        { value: 'BMHP', label: 'BMHP' },
                                        { value: 'ALAT', label: 'ALAT' },
                                    ]}
                                    icon={Package}
                                    searchable={false}
                                    placeholder="Semua Jenis"
                                />
                            </div>

                            {/* Cash / Kredit */}
                            <div className="relative z-10 min-w-0 sm:col-span-1 lg:col-span-2">
                                <CustomSelect
                                    value={filterData.metode_pembayaran}
                                    onChange={(val) => applyFilter('metode_pembayaran', val)}
                                    options={[
                                        { value: '', label: 'Semua Bayar' },
                                        { value: 'Cash', label: 'Cash' },
                                        { value: 'Kredit', label: 'Kredit' },
                                    ]}
                                    icon={CreditCard}
                                    searchable={false}
                                    placeholder="Semua Bayar"
                                />
                            </div>

                            {/* Pencarian + Cari + Reset */}
                            <div className="flex items-center gap-2 min-w-0 sm:col-span-2 lg:col-span-5">
                                <div className="relative flex-1 min-w-0">
                                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <TextInput
                                        type="text"
                                        className="w-full min-h-[44px] pl-9 pr-3 rounded-xl text-sm"
                                        value={filterData.search}
                                        onChange={(e) => setFilterData((prev) => ({ ...prev, search: e.target.value }))}
                                        placeholder="Cari produk, pelanggan, sales, brand, faktur..."
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="bg-blue-600 text-white px-4 sm:px-5 py-2.5 min-h-[44px] rounded-xl hover:bg-blue-700 transition-colors shadow-sm flex items-center justify-center font-bold text-sm shrink-0 cursor-pointer"
                                >
                                    Cari
                                </button>
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={resetFilter}
                                        title="Reset semua filter"
                                        aria-label="Reset semua filter"
                                        className="min-w-[44px] min-h-[44px] px-3 bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 rounded-xl transition-colors flex items-center justify-center shrink-0 cursor-pointer"
                                    >
                                        <RefreshCw className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>
                    )}

                    {/* 4 Flagship KPI Cards (Mirroring Dashboard Laporan > Logistik) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
                        {/* Penjualan Bulanan */}
                        <div
                            role="button"
                            tabIndex={0}
                            onClick={openTargetMonthlyDetail}
                            onKeyDown={(e) => handleCardKeyDown(e, openTargetMonthlyDetail)}
                            className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200 flex flex-col justify-between transition-colors hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer min-w-0"
                        >
                            <div>
                                <div className="flex justify-between items-start gap-2">
                                    <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-semibold text-gray-600">Penjualan Bulanan</p>
                                        {summary?.monthly_period_label && (
                                            <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                                                {summary.monthly_period_label}
                                            </p>
                                        )}
                                    </div>
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md shrink-0 tabular-nums ${monthlyMeta.badgeColor}`}>
                                        {summary?.capaian_target || '-'}
                                    </span>
                                </div>
                                <div className="mt-2.5">
                                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mb-1">
                                        <span className="text-xs font-medium text-gray-500">Target:</span>
                                        <span className="text-xs sm:text-sm font-bold text-gray-700 tabular-nums">
                                            {summary?.target_bulanan || 'Tanpa Target'}
                                        </span>
                                    </div>
                                    <h4
                                        className="text-lg sm:text-xl xl:text-lg 2xl:text-xl leading-snug break-words font-extrabold text-blue-700 tabular-nums"
                                        title={summary?.total_penjualan_bulan_ini || 'Rp 0'}
                                    >
                                        {summary?.total_penjualan_bulan_ini || 'Rp 0'}
                                    </h4>
                                </div>
                            </div>
                            <div className="mt-3 w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                    className={`h-full transition-[width] duration-500 ${monthlyMeta.barColor}`}
                                    style={{ width: `${monthlyMeta.fillPerc}%` }}
                                />
                            </div>
                        </div>

                        {/* Penjualan Tahunan */}
                        <div
                            role="button"
                            tabIndex={0}
                            onClick={openTargetAnnualDetail}
                            onKeyDown={(e) => handleCardKeyDown(e, openTargetAnnualDetail)}
                            className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200 flex flex-col justify-between transition-colors hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer min-w-0"
                        >
                            <div>
                                <div className="flex justify-between items-start gap-2">
                                    <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-semibold text-gray-600">Penjualan Tahunan</p>
                                        {summary?.annual_period_label && (
                                            <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                                                {summary.annual_period_label}
                                            </p>
                                        )}
                                    </div>
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md shrink-0 tabular-nums ${annualMeta.badgeColor}`}>
                                        {summary?.capaian_tahunan || '-'}
                                    </span>
                                </div>
                                <div className="mt-2.5">
                                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mb-1">
                                        <span className="text-xs font-medium text-gray-500">Target:</span>
                                        <span className="text-xs sm:text-sm font-bold text-gray-700 tabular-nums">
                                            {summary?.target_tahunan || 'Tanpa Target'}
                                        </span>
                                    </div>
                                    <h4
                                        className="text-lg sm:text-xl xl:text-lg 2xl:text-xl leading-snug break-words font-extrabold text-slate-900 tabular-nums"
                                        title={summary?.total_penjualan || 'Rp 0'}
                                    >
                                        {summary?.total_penjualan || 'Rp 0'}
                                    </h4>
                                </div>
                            </div>
                            <div className="mt-3 w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                    className={`h-full transition-[width] duration-500 ${annualMeta.barColor}`}
                                    style={{ width: `${annualMeta.fillPerc}%` }}
                                />
                            </div>
                        </div>

                        {/* Top Outlet */}
                        <div
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                                setDetailModal({
                                    isOpen: true,
                                    title: 'Top Outlet',
                                    type: 'outlet',
                                    data: summary?.outlet_detail || {},
                                })
                            }
                            onKeyDown={(e) =>
                                handleCardKeyDown(e, () =>
                                    setDetailModal({
                                        isOpen: true,
                                        title: 'Top Outlet',
                                        type: 'outlet',
                                        data: summary?.outlet_detail || {},
                                    })
                                )
                            }
                            className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200 flex flex-col justify-between transition-colors cursor-pointer hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-600 min-w-0"
                        >
                            <div>
                                <p className="text-xs sm:text-sm font-semibold text-gray-600">Top Outlet</p>
                                <h4
                                    className="text-base sm:text-lg xl:text-base 2xl:text-lg leading-snug break-words font-bold text-gray-900 mt-1"
                                    title={summary?.top_outlet || '-'}
                                >
                                    {summary?.top_outlet || '-'}
                                </h4>
                            </div>
                        </div>

                        {/* Top Produk */}
                        <div
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                                setDetailModal({
                                    isOpen: true,
                                    title: 'Top Produk',
                                    type: 'produk',
                                    data: summary?.produk_detail || {},
                                })
                            }
                            onKeyDown={(e) =>
                                handleCardKeyDown(e, () =>
                                    setDetailModal({
                                        isOpen: true,
                                        title: 'Top Produk',
                                        type: 'produk',
                                        data: summary?.produk_detail || {},
                                    })
                                )
                            }
                            className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200 flex flex-col justify-between transition-colors cursor-pointer hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-600 min-w-0"
                        >
                            <div>
                                <p className="text-xs sm:text-sm font-semibold text-gray-600">Top Produk</p>
                                <h4
                                    className="text-base sm:text-lg xl:text-base 2xl:text-lg leading-snug break-words font-bold text-gray-900 mt-1"
                                    title={summary?.top_produk || '-'}
                                >
                                    {summary?.top_produk || '-'}
                                </h4>
                            </div>
                        </div>
                    </div>

                    {/* Quick-Filter Strip: Semua / BMHP / ALAT */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 items-stretch">
                        {[
                            {
                                key: '',
                                label: 'Semua',
                                count: jenisBreakdown.all_count,
                                total: jenisBreakdown.all_total,
                                pt: jenisBreakdown.all_pt || {},
                            },
                            {
                                key: 'BMHP',
                                label: 'Pendapatan BMHP',
                                count: jenisBreakdown.bmhp_count,
                                total: jenisBreakdown.bmhp_total,
                                pt: jenisBreakdown.bmhp_pt || {},
                            },
                            {
                                key: 'ALAT',
                                label: 'Pendapatan ALAT',
                                count: jenisBreakdown.alat_count,
                                total: jenisBreakdown.alat_total,
                                pt: jenisBreakdown.alat_pt || {},
                            },
                        ].map((seg) => {
                            const isActive = filterData.jenis_barang === seg.key;
                            const ptEntries = Object.entries(seg.pt || {});
                            return (
                                <button
                                    key={seg.key || 'all'}
                                    type="button"
                                    onClick={() => applyFilter('jenis_barang', seg.key)}
                                    className={`text-left bg-white rounded-xl px-4 py-3 border transition-colors min-h-[44px] flex flex-col justify-start cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600 ${isActive
                                            ? 'border-blue-600 ring-1 ring-blue-600'
                                            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                                        }`}
                                >
                                    <div className="flex items-center justify-between gap-3 w-full">
                                        <p className={`text-xs font-semibold truncate ${isActive ? 'text-blue-700' : 'text-gray-600'}`}>
                                            {seg.label}
                                        </p>
                                        <span className={`text-sm sm:text-base font-bold tabular-nums shrink-0 ${isActive ? 'text-blue-700' : 'text-gray-900'}`}>
                                            {formatRupiah(seg.total || 0)}
                                        </span>
                                    </div>
                                    {ptEntries.length > 0 && (
                                        <div className="mt-2.5 pt-2 border-t border-gray-100 w-full space-y-1">
                                            {ptEntries.map(([ptName, ptVal]) => (
                                                <div key={ptName} className="flex items-center justify-between gap-2 text-[11px]">
                                                    <span className="text-gray-600 truncate min-w-0">{ptName}</span>
                                                    <span className="font-semibold text-gray-800 tabular-nums shrink-0">
                                                        {formatRupiah(ptVal || 0)}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Desktop Detail Panel + Charts + Data Table */}
                    <DesktopDetailView
                        isDesktop={isDesktop}
                        detailModal={detailModal}
                        onClose={() => setDetailModal((prev) => ({ ...prev, isOpen: false }))}
                        renderDetailContent={renderDetailContent}
                    >
                        <div className="space-y-5 sm:space-y-6">
                            {showCharts && (
                                <div id="penjualan-charts-panel" className="animate-panel-enter">
                                    {renderLogistikCharts()}
                                </div>
                            )}

                            {/* Data Table & Mobile Cards */}
                            <div
                                id="data-table-container"
                                className={`bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden transition-opacity duration-200 ${isTableLoading ? 'opacity-60' : 'opacity-100'}`}
                            >
                                <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <ClipboardList className="w-5 h-5 text-blue-600 shrink-0" />
                                        <h4 className="text-sm sm:text-base font-bold text-gray-800 truncate">
                                            Data Penjualan
                                        </h4>
                                        {isTableLoading && (
                                            <RefreshCw className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2.5">
                                        <select
                                            value={filterData.per_page || 50}
                                            onChange={(e) => handlePerPageChange(e.target.value)}
                                            aria-label="Jumlah baris per halaman"
                                            className="min-h-[34px] rounded-lg border-gray-200 text-xs font-semibold text-gray-700 py-1 pl-2.5 pr-7 focus:border-blue-600 focus:ring-blue-600"
                                        >
                                            <option value={25}>25 / hal</option>
                                            <option value={50}>50 / hal</option>
                                            <option value={100}>100 / hal</option>
                                        </select>
                                        <span className="text-xs font-semibold text-gray-600 tabular-nums">
                                            {Number(items?.total ?? reportRows.length).toLocaleString('id-ID')} data
                                        </span>
                                    </div>
                                </div>

                                {/* Mobile Cards */}
                                <div className="md:hidden divide-y divide-gray-100">
                                    {reportRows.map((item) => {
                                        const outletLabel = item.outlet ? item.outlet.name : '-';
                                        const companyLabel = item.company ? item.company.name : '';
                                        const salesLabel = item.nama_sales || (companyLabel ? `KANTOR ${companyLabel}` : '-');
                                        return (
                                            <div
                                                key={item.id}
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => setSelectedRowDetail(item)}
                                                onKeyDown={(e) => handleCardKeyDown(e, () => setSelectedRowDetail(item))}
                                                className="p-4 space-y-2.5 hover:bg-slate-50 focus:outline-none focus:bg-slate-100 transition-colors cursor-pointer"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-xs font-bold text-gray-900 break-words flex items-start gap-1.5">
                                                            <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                                                            <span>{outletLabel}</span>
                                                        </p>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <span className="text-xs font-bold text-blue-700 tabular-nums block">
                                                            {formatRupiah(item.total || 0)}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="bg-gray-50 rounded-xl px-3 py-2 border border-gray-100 space-y-1">
                                                    <p className="text-xs font-medium text-gray-800 break-words leading-snug">
                                                        {item.nama_produk || '-'}
                                                    </p>
                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-gray-600 tabular-nums">
                                                        <span>
                                                            Qty: {item.qty || 0} {item.satuan || ''}
                                                        </span>
                                                        {item.warehouse_stock_id && (
                                                            <span className="text-blue-700 font-semibold">· Stok Gudang</span>
                                                        )}
                                                        {item.brand && <span>· {item.brand}</span>}
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-600 min-w-0">
                                                        <span className="inline-flex items-center gap-1 font-medium text-gray-700 min-w-0 break-words">
                                                            <UserIcon className="w-3 h-3 text-gray-400 shrink-0" /> {salesLabel}
                                                        </span>
                                                        <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                                                            <Calendar className="w-3 h-3 text-gray-400 shrink-0" /> {item.tanggal || '-'}
                                                        </span>
                                                    </div>
                                                    <div
                                                        className="inline-flex items-center gap-1.5 shrink-0"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                openModal(item);
                                                            }}
                                                            aria-label="Edit data penjualan"
                                                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-blue-700 bg-white hover:bg-gray-100 border border-gray-300 rounded-lg transition-colors cursor-pointer"
                                                        >
                                                            <Edit className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDelete(item.id);
                                                            }}
                                                            aria-label="Hapus data penjualan"
                                                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-red-700 bg-white hover:bg-red-600 hover:text-white border border-gray-300 hover:border-red-600 rounded-lg transition-colors cursor-pointer"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {reportRows.length === 0 && (
                                        <div className="px-4 py-10 text-center text-sm text-gray-500">
                                            Data penjualan kosong atau tidak ditemukan.
                                        </div>
                                    )}
                                </div>

                                {/* Desktop Table */}
                                <div className="hidden md:block overflow-x-auto">
                                    <table className="w-full text-sm text-left text-gray-600">
                                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-100">
                                            <tr>
                                                <th className="px-4 xl:px-5 py-3.5 whitespace-nowrap">Tanggal</th>
                                                <th className="px-4 xl:px-5 py-3.5">Nama Sales</th>
                                                <th className="px-4 xl:px-5 py-3.5">Pelanggan</th>
                                                <th className="px-4 xl:px-5 py-3.5">Produk</th>
                                                <th className="px-4 xl:px-5 py-3.5 whitespace-nowrap">Qty</th>
                                                <th className="px-4 xl:px-5 py-3.5 text-right whitespace-nowrap">Total (Rp)</th>
                                                <th className="px-4 xl:px-5 py-3.5 text-right whitespace-nowrap w-24">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {reportRows.map((item) => {
                                                const companyLabel = item.company ? item.company.name : '';
                                                const salesLabel = item.nama_sales || (companyLabel ? `KANTOR ${companyLabel}` : '-');
                                                return (
                                                    <tr
                                                        key={item.id}
                                                        tabIndex={0}
                                                        onClick={() => setSelectedRowDetail(item)}
                                                        onKeyDown={(e) => handleCardKeyDown(e, () => setSelectedRowDetail(item))}
                                                        className="bg-white border-b border-gray-50 hover:bg-slate-50 focus:outline-none focus:bg-slate-100 transition-colors cursor-pointer"
                                                    >
                                                        <td className="px-4 xl:px-5 py-3.5 whitespace-nowrap text-xs xl:text-sm tabular-nums">
                                                            <Calendar className="w-3.5 h-3.5 inline mr-1 text-gray-400" />
                                                            {item.tanggal || '-'}
                                                        </td>
                                                        <td className="px-4 xl:px-5 py-3.5 font-semibold text-gray-900 max-w-[170px] break-words">
                                                            <UserIcon className="w-3.5 h-3.5 inline mr-1 text-gray-400" />
                                                            {salesLabel}
                                                        </td>
                                                        <td className="px-4 xl:px-5 py-3.5 max-w-[220px] break-words">
                                                            <div className="font-medium text-gray-900">
                                                                <MapPin className="w-3.5 h-3.5 inline mr-1 text-gray-400" />
                                                                {item.outlet ? item.outlet.name : '-'}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 xl:px-5 py-3.5 max-w-[270px] break-words">
                                                            <div className="text-gray-900" title={item.nama_produk || ''}>
                                                                {item.nama_produk || '-'}
                                                            </div>
                                                            {(item.brand || item.warehouse_stock_id) && (
                                                                <div className="text-[11px] text-gray-500 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                                                    {item.warehouse_stock_id && (
                                                                        <span className="text-blue-700 font-semibold">Stok Gudang</span>
                                                                    )}
                                                                    {item.warehouse_stock_id && item.brand && <span>·</span>}
                                                                    {item.brand && <span>{item.brand}</span>}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="px-4 xl:px-5 py-3.5 whitespace-nowrap text-xs xl:text-sm">
                                                            <div className="font-medium text-gray-800 tabular-nums">
                                                                {item.qty || 0} {item.satuan || ''}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 xl:px-5 py-3.5 whitespace-nowrap text-right tabular-nums">
                                                            <div className="font-bold text-blue-600">
                                                                {formatRupiah(item.total || 0)}
                                                            </div>
                                                        </td>
                                                        <td
                                                            className="px-4 xl:px-5 py-3.5 whitespace-nowrap text-right"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        openModal(item);
                                                                    }}
                                                                    aria-label="Edit data logistik"
                                                                    className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-blue-700 bg-white hover:bg-gray-100 border border-gray-300 rounded-lg transition-colors cursor-pointer"
                                                                >
                                                                    <Edit className="w-4 h-4" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleDelete(item.id);
                                                                    }}
                                                                    aria-label="Hapus data logistik"
                                                                    className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-red-700 bg-white hover:bg-red-600 hover:text-white border border-gray-300 hover:border-red-600 rounded-lg transition-colors cursor-pointer"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {reportRows.length === 0 && (
                                                <tr>
                                                    <td colSpan="7" className="px-6 py-10 text-center text-gray-500">
                                                        Data penjualan kosong atau tidak ditemukan.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Pagination (Mobile + Desktop) */}
                                {items?.links && Array.isArray(items.links) && items.links.length > 3 && (
                                    <div className="px-4 sm:px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
                                        <span className="text-xs sm:text-sm text-gray-600 text-center sm:text-left">
                                            Menampilkan{' '}
                                            <span className="font-semibold text-gray-900">{items.from || 0}</span> -{' '}
                                            <span className="font-semibold text-gray-900">{items.to || 0}</span> dari{' '}
                                            <span className="font-semibold text-gray-900">{items.total || reportRows.length}</span> data
                                        </span>
                                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                                            {items.links.map((link, index) => {
                                                const labelStr = String(link.label || '');
                                                const isPrev = index === 0 || /previous|&laquo;|«/i.test(labelStr);
                                                const isNext = index === items.links.length - 1 || /next|&raquo;|»/i.test(labelStr);
                                                const navTitle = isPrev ? 'Halaman sebelumnya' : isNext ? 'Halaman selanjutnya' : undefined;
                                                const content = isPrev ? (
                                                    <ChevronLeft className="w-4 h-4" />
                                                ) : isNext ? (
                                                    <ChevronRight className="w-4 h-4" />
                                                ) : (
                                                    <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                                );

                                                return link.url ? (
                                                    <Link
                                                        key={index}
                                                        href={link.url}
                                                        only={['items']}
                                                        preserveState
                                                        preserveScroll
                                                        onStart={() => setIsTableLoading(true)}
                                                        onFinish={() => setIsTableLoading(false)}
                                                        aria-label={navTitle}
                                                        title={navTitle}
                                                        className={`inline-flex items-center justify-center text-xs sm:text-sm rounded-xl border min-h-[38px] min-w-[38px] ${isPrev || isNext ? 'px-2.5' : 'px-3'
                                                            } ${link.active
                                                                ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-sm'
                                                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                                            }`}
                                                    >
                                                        {content}
                                                    </Link>
                                                ) : (
                                                    <span
                                                        key={index}
                                                        aria-label={navTitle}
                                                        title={navTitle}
                                                        className={`inline-flex items-center justify-center text-xs sm:text-sm rounded-xl border min-h-[38px] min-w-[38px] bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed ${isPrev || isNext ? 'px-2.5' : 'px-3'
                                                            }`}
                                                    >
                                                        {content}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </DesktopDetailView>
                </div>

                {/* Detail Modal (Mobile Only) */}
                {!isDesktop && (
                    <Modal
                        show={detailModal.isOpen}
                        onClose={() => setDetailModal((prev) => ({ ...prev, isOpen: false }))}
                        maxWidth="md"
                    >
                        <div className="p-4 sm:p-6">
                            <div className="flex items-center gap-3 mb-4 border-b border-gray-100 pb-3.5">
                                <button
                                    type="button"
                                    onClick={() => setDetailModal((prev) => ({ ...prev, isOpen: false }))}
                                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2.5 bg-white text-gray-600 hover:text-blue-700 hover:bg-slate-100 rounded-xl shadow-sm transition-all border border-gray-200 shrink-0 cursor-pointer"
                                    title="Kembali"
                                    aria-label="Tutup detail"
                                >
                                    <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                                </button>
                                <h3 className="text-lg font-bold text-gray-800 min-w-0 break-words">
                                    Detail {detailModal.title}
                                </h3>
                            </div>

                            <div className="max-h-[68vh] overflow-y-auto pr-1 custom-scrollbar">
                                {renderDetailContent()}
                            </div>
                        </div>
                    </Modal>
                )}

                {/* Row Detail Popup */}
                <Modal
                    show={Boolean(selectedRowDetail)}
                    onClose={() => setSelectedRowDetail(null)}
                    maxWidth="2xl"
                >
                    {selectedRowDetail && (() => {
                        const row = selectedRowDetail;
                        const compName = row.company?.name || '-';
                        const outName = row.outlet?.name || '-';
                        const salesLbl = row.nama_sales || (row.company?.name ? `KANTOR ${row.company.name}` : '-');
                        const hasGrandDiff =
                            row.grand_total !== null &&
                            row.grand_total !== undefined &&
                            Math.abs(Number(row.grand_total) - Number(row.total || 0)) > 0.01;
                        return (
                            <div className="p-4 sm:p-6">
                                <div className="flex items-start justify-between gap-3 pb-4 border-b border-gray-200">
                                    <div className="min-w-0">
                                        <h3 className="text-base sm:text-lg font-bold text-gray-900">
                                            Detail Penjualan
                                        </h3>
                                        <p className="text-xs sm:text-sm text-gray-600 mt-0.5 break-words">
                                            {row.tanggal || '-'} · {compName}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedRowDetail(null)}
                                        aria-label="Tutup detail penjualan"
                                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-gray-300 text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600"
                                    >
                                        <X className="w-5 h-5" aria-hidden="true" />
                                    </button>
                                </div>

                                <div className="mt-4 max-h-[68vh] overflow-y-auto pr-1 custom-scrollbar space-y-4">
                                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold text-gray-600">Total Penjualan</p>
                                            <p className="text-xl sm:text-2xl font-extrabold text-blue-700 tabular-nums mt-0.5">
                                                {formatRupiah(row.total || 0)}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {row.metode_pembayaran && (
                                                <span
                                                    className={`inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold ${
                                                        row.metode_pembayaran === 'Cash'
                                                            ? 'bg-emerald-700 text-white'
                                                            : 'bg-amber-600 text-white'
                                                    }`}
                                                >
                                                    {row.metode_pembayaran}
                                                </span>
                                            )}
                                            {row.jenis_barang && (
                                                <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold bg-slate-800 text-white">
                                                    {row.jenis_barang}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Pelanggan</p>
                                            <p className="font-semibold text-gray-900 mt-1 break-words">{outName}</p>
                                        </div>
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Jenis Pelanggan</p>
                                            <p className="font-semibold text-gray-900 mt-1 break-words">{row.jenis_pelanggan || '-'}</p>
                                        </div>
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Nama PT</p>
                                            <p className="font-semibold text-gray-900 mt-1 break-words">{compName}</p>
                                        </div>
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Nama Sales</p>
                                            <p className="font-semibold text-gray-900 mt-1 break-words">{salesLbl}</p>
                                        </div>
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">No. Faktur</p>
                                            <p className="font-semibold text-gray-900 mt-1 break-words tabular-nums">{row.no_faktur || '-'}</p>
                                        </div>
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">ID Paket</p>
                                            <p className="font-semibold text-gray-900 mt-1 break-words tabular-nums">{row.id_paket || '-'}</p>
                                        </div>
                                        <div className="sm:col-span-2 bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Produk</p>
                                            <p className="font-semibold text-gray-900 mt-1 break-words">{row.nama_produk || '-'}</p>
                                            {row.warehouse_stock_id && (
                                                <p className="text-xs font-semibold text-blue-700 mt-1">
                                                    Terhubung Stok Gudang{row.warehouse_stock?.code ? ` (${row.warehouse_stock.code})` : ''}
                                                </p>
                                            )}
                                        </div>
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Brand</p>
                                            <p className="font-semibold text-gray-900 mt-1 break-words">{row.brand || '-'}</p>
                                        </div>
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Qty</p>
                                            <p className="font-semibold text-gray-900 mt-1 tabular-nums">
                                                {row.qty !== null && row.qty !== undefined && row.qty !== ''
                                                    ? `${row.qty} ${row.satuan || ''}`.trim()
                                                    : '-'}
                                            </p>
                                        </div>
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">HNA</p>
                                            <p className="font-semibold text-gray-900 mt-1 tabular-nums">
                                                {row.hna !== null && row.hna !== undefined && row.hna !== ''
                                                    ? formatRupiah(row.hna)
                                                    : '-'}
                                            </p>
                                        </div>
                                        <div className="bg-white border border-gray-200 rounded-xl p-3 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Cash / Kredit</p>
                                            <p className="font-semibold text-gray-900 mt-1">{row.metode_pembayaran || '-'}</p>
                                        </div>
                                    </div>

                                    <div className="bg-white border border-gray-200 rounded-xl p-3.5 space-y-2 text-sm">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-gray-600">Subtotal</span>
                                            <span className="font-semibold text-gray-900 tabular-nums">
                                                {formatRupiah(row.subtotal ?? row.total ?? 0)}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-gray-600">PPN</span>
                                            <span className="font-semibold text-gray-900 tabular-nums">
                                                {formatRupiah(row.ppn ?? 0)}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-200">
                                            <span className="font-bold text-gray-900">Total</span>
                                            <span className="font-extrabold text-blue-700 tabular-nums">
                                                {formatRupiah(row.total ?? 0)}
                                            </span>
                                        </div>
                                        {hasGrandDiff && (
                                            <div className="flex items-center justify-between gap-2 text-xs text-gray-600">
                                                <span>Total Faktur</span>
                                                <span className="font-semibold text-gray-800 tabular-nums">
                                                    {formatRupiah(row.grand_total)}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="mt-5 pt-4 border-t border-gray-200 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const idToDelete = row.id;
                                            setSelectedRowDetail(null);
                                            handleDelete(idToDelete);
                                        }}
                                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-red-700 bg-white border border-red-300 hover:bg-red-600 hover:text-white hover:border-red-600 transition-colors cursor-pointer"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                        Hapus
                                    </button>
                                    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
                                        <SecondaryButton
                                            type="button"
                                            onClick={() => setSelectedRowDetail(null)}
                                            className="w-full sm:w-auto justify-center min-h-[44px]"
                                        >
                                            Tutup
                                        </SecondaryButton>
                                        <PrimaryButton
                                            type="button"
                                            onClick={() => {
                                                const itemToEdit = row;
                                                setSelectedRowDetail(null);
                                                openModal(itemToEdit);
                                            }}
                                            className="w-full sm:w-auto justify-center min-h-[44px] gap-2"
                                        >
                                            <Edit className="w-4 h-4" />
                                            Edit Data
                                        </PrimaryButton>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}
                </Modal>

                {/* Add / Edit Modal */}
                <Modal show={isModalOpen} onClose={closeModal} maxWidth="4xl">
                    <form onSubmit={submit} className="p-4 sm:p-6">
                        <h2 className="text-lg font-bold text-gray-900 mb-5 pb-3 border-b border-gray-100">
                            {editingItem ? 'Edit Data Penjualan' : 'Tambah Data Penjualan'}
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="md:col-span-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                                <InputLabel htmlFor="warehouse_stock_id" value="Ambil dari Stok Gudang (Opsional, otomatis kurangi stok)" />
                                <div className="mt-1">
                                    <SearchableSelect
                                        options={warehouseStockOptions}
                                        value={data.warehouse_stock_id ? String(data.warehouse_stock_id) : ''}
                                        onChange={handleSelectWarehouseStock}
                                        placeholder="Pilih barang gudang agar stok otomatis berkurang..."
                                    />
                                </div>
                                <InputError message={errors.warehouse_stock_id} className="mt-1.5" />
                                {selectedWarehouseStock && (
                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <span className="text-slate-600">
                                            Stok tersedia:{' '}
                                            <strong className="text-slate-900 tabular-nums">
                                                {Number(selectedWarehouseStock.quantity || 0).toLocaleString('id-ID')}{' '}
                                                {selectedWarehouseStock.unit || ''}
                                            </strong>
                                        </span>
                                        <span
                                            className={`font-bold tabular-nums ${projectedStockAfterSale < 0 ? 'text-amber-700' : 'text-blue-700'
                                                }`}
                                        >
                                            {projectedStockAfterSale < 0
                                                ? `Qty melebihi stok (sisa akan jadi 0 ${selectedWarehouseStock.unit || ''})`
                                                : `Sisa stok setelah penjualan: ${projectedStockAfterSale.toLocaleString('id-ID')} ${selectedWarehouseStock.unit || ''}`}
                                        </span>
                                    </div>
                                )}
                            </div>
                            <div>
                                <InputLabel htmlFor="company_id" value="Nama PT" />
                                <SearchableSelect
                                    options={(companies || []).map((c) => ({ value: String(c.id), label: c.name }))}
                                    value={data.company_id ? String(data.company_id) : ''}
                                    onChange={(val) => setData('company_id', val)}
                                />
                                <InputError message={errors.company_id} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="outlet_name" value="Pelanggan" />
                                <TextInput
                                    id="outlet_name"
                                    list="logistic-outlets"
                                    className="mt-1 block w-full"
                                    value={data.outlet_name}
                                    onChange={(e) => setData('outlet_name', e.target.value)}
                                />
                                <InputError message={errors.outlet_name} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="jenis_pelanggan" value="Jenis Pelanggan" />
                                <SearchableSelect
                                    options={[
                                        { value: 'DINAS KESEHATAN', label: 'DINAS KESEHATAN' },
                                        { value: 'REKANAN', label: 'REKANAN' },
                                        { value: 'RS NEGERI', label: 'RS NEGERI' },
                                        { value: 'RS SWASTA', label: 'RS SWASTA' },
                                    ]}
                                    value={data.jenis_pelanggan}
                                    onChange={(val) => setData('jenis_pelanggan', val)}
                                />
                                <InputError message={errors.jenis_pelanggan} className="mt-2" />
                            </div>

                            <div>
                                <InputLabel htmlFor="tanggal" value="Tanggal" />
                                <CustomDatePicker value={data.tanggal} onChange={(val) => setData('tanggal', val)} />
                                <InputError message={errors.tanggal} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="nama_sales" value="Nama Sales" />
                                {isMarketingRestricted ? (
                                    <div className="mt-1 block w-full min-h-[44px] py-2.5 px-3.5 bg-slate-100 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800">
                                        {lockedSalesName || auth?.user?.name || '-'}
                                    </div>
                                ) : (
                                    <SearchableSelect
                                        options={(sales || []).map((s) => ({ value: s.name, label: s.name }))}
                                        value={data.nama_sales}
                                        onChange={(val) => setData('nama_sales', val)}
                                    />
                                )}
                                <InputError message={errors.nama_sales} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="no_faktur" value="No Faktur" />
                                <TextInput
                                    id="no_faktur"
                                    className="mt-1 block w-full"
                                    value={data.no_faktur}
                                    onChange={(e) => setData('no_faktur', e.target.value)}
                                />
                                <InputError message={errors.no_faktur} className="mt-2" />
                            </div>

                            <div>
                                <InputLabel htmlFor="id_paket" value="ID PAKET" />
                                <TextInput
                                    id="id_paket"
                                    className="mt-1 block w-full"
                                    value={data.id_paket}
                                    onChange={(e) => setData('id_paket', e.target.value)}
                                />
                                <InputError message={errors.id_paket} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="brand" value="BRAND" />
                                <TextInput
                                    id="brand"
                                    className="mt-1 block w-full"
                                    value={data.brand}
                                    onChange={(e) => setData('brand', e.target.value)}
                                />
                                <InputError message={errors.brand} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="nama_produk" value="Nama Produk" />
                                <TextInput
                                    id="nama_produk"
                                    className="mt-1 block w-full"
                                    value={data.nama_produk}
                                    onChange={(e) => setData('nama_produk', e.target.value)}
                                />
                                <InputError message={errors.nama_produk} className="mt-2" />
                            </div>

                            <div>
                                <InputLabel htmlFor="qty" value="Qty" />
                                <TextInput
                                    id="qty"
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0"
                                    className="mt-1 block w-full tabular-nums"
                                    value={data.qty}
                                    onChange={(e) => setData('qty', sanitizeNumericText(e.target.value))}
                                />
                                <InputError message={errors.qty} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="satuan" value="Satuan" />
                                <TextInput
                                    id="satuan"
                                    className="mt-1 block w-full"
                                    value={data.satuan}
                                    onChange={(e) => setData('satuan', e.target.value)}
                                />
                                <InputError message={errors.satuan} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="jenis_barang" value="Jenis (BMHP/ALAT)" />
                                <SearchableSelect
                                    options={[
                                        { value: 'BMHP', label: 'BMHP' },
                                        { value: 'ALAT', label: 'ALAT' },
                                    ]}
                                    value={data.jenis_barang}
                                    onChange={(val) => setData('jenis_barang', val)}
                                />
                                <InputError message={errors.jenis_barang} className="mt-2" />
                            </div>

                            <div>
                                <InputLabel htmlFor="hna" value="HNA (Rp)" />
                                <div className="relative w-full mt-1">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-medium pointer-events-none">
                                        Rp
                                    </span>
                                    <input
                                        id="hna"
                                        type="text"
                                        inputMode="decimal"
                                        placeholder="0"
                                        className="block w-full pl-10 pr-4 py-2.5 rounded-xl border-gray-300 focus:border-blue-600 focus:ring-blue-600 shadow-sm tabular-nums"
                                        value={data.hna}
                                        onChange={(e) => setData('hna', sanitizeNumericText(e.target.value))}
                                    />
                                </div>
                                <InputError message={errors.hna} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel value="Subtotal" />
                                <div className="mt-1 block w-full py-2.5 px-4 bg-gray-50 border border-gray-200 rounded-xl shadow-sm font-semibold text-gray-700 tabular-nums">
                                    {data.subtotal ? `Rp ${formatIdNumber(data.subtotal)}` : 'Rp 0'}
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <div className="w-1/3">
                                    <InputLabel htmlFor="ppn_percentage" value="PPN (%)" />
                                    <TextInput
                                        id="ppn_percentage"
                                        type="text"
                                        inputMode="decimal"
                                        className="mt-1 block w-full tabular-nums"
                                        value={data.ppn_percentage}
                                        onChange={(e) => setData('ppn_percentage', sanitizeNumericText(e.target.value))}
                                    />
                                </div>
                                <div className="w-2/3">
                                    <InputLabel htmlFor="ppn" value="PPN (Rp)" />
                                    <div className="mt-1 block w-full py-2.5 px-4 bg-gray-100 border border-gray-200 rounded-xl shadow-sm font-semibold text-gray-700 tabular-nums">
                                        {data.ppn ? `Rp ${formatIdNumber(data.ppn)}` : 'Rp 0'}
                                    </div>
                                    <InputError message={errors.ppn} className="mt-2" />
                                </div>
                            </div>

                            <div>
                                <InputLabel value="Total" />
                                <div className="mt-1 block w-full py-2.5 px-4 bg-gray-50 border border-gray-200 rounded-xl shadow-sm font-bold text-blue-700 tabular-nums">
                                    {data.total ? `Rp ${formatIdNumber(data.total)}` : 'Rp 0'}
                                </div>
                            </div>
                            <div>
                                <InputLabel value="Pembayaran (Cash / Kredit)" />
                                <div className="mt-1 grid grid-cols-2 gap-2">
                                    {['Cash', 'Kredit'].map((option) => {
                                        const isSelected = data.metode_pembayaran === option;
                                        return (
                                            <button
                                                key={option}
                                                type="button"
                                                onClick={() =>
                                                    setData('metode_pembayaran', isSelected ? '' : option)
                                                }
                                                aria-pressed={isSelected}
                                                className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${isSelected
                                                        ? option === 'Cash'
                                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                                            : 'bg-amber-600 text-white border-amber-600 shadow-sm'
                                                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                                                    }`}
                                            >
                                                {option}
                                            </button>
                                        );
                                    })}
                                </div>
                                <InputError message={errors.metode_pembayaran} className="mt-2" />
                            </div>
                        </div>

                        <div className="mt-6 pt-4 border-t border-gray-100 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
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
                                Simpan
                            </PrimaryButton>
                        </div>
                    </form>
                </Modal>

                <datalist id="logistic-outlets">
                    {(outlets || []).map((o) => (
                        <option key={o.id} value={o.name} />
                    ))}
                </datalist>
            </AuthenticatedLayout>
        </ErrorBoundary>
    );
}
