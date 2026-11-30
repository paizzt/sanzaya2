import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, usePage } from '@inertiajs/react';
import {
    Users,
    Plus,
    Edit,
    Trash2,
    X,
    Lock,
    User,
    Briefcase,
    MapPin,
    Building,
    ShieldCheck,
    Mail,
    ToggleRight,
    QrCode,
    Sliders,
    FileText,
    Search,
    Eye,
    CreditCard,
    CheckCircle2,
    RotateCcw,
} from 'lucide-react';
import Swal from 'sweetalert2';
import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import CustomSelect from '@/Components/CustomSelect';
import CustomDatePicker from '@/Components/CustomDatePicker';
import CurrencyInput from '@/Components/CurrencyInput';

const MENU_PREFERENCE_OPTIONS = [
    { key: 'Dashboard', label: 'Dashboard' },
    { key: 'Ambil Absensi', label: 'Ambil Absensi' },
    { key: 'Izin/Sakit', label: 'Izin/Sakit' },
    { key: 'Form Marketing', label: 'Form Marketing' },
    { key: 'Rekap Marketing', label: 'Rekap Marketing' },
    { key: 'Cari Produk', label: 'Cari Produk' },
    { key: 'Form UC', label: 'Form UC' },
    { key: 'Riwayat UC', label: 'Riwayat UC' },
    { key: 'Persetujuan UC', label: 'Persetujuan UC' },
    { key: 'Input BHP', label: 'Input BHP' },
    { key: 'Rekap BHP', label: 'Rekap BHP' },
    { key: 'Pengajuan Pembayaran', label: 'Pengajuan Pembayaran' },
    { key: 'Data Hutang', label: 'Data Hutang' },
    { key: 'Data Piutang', label: 'Data Piutang' },
    { key: 'Persetujuan Pembayaran', label: 'Persetujuan Pembayaran' },
    { key: 'Laporan Logistik', label: 'Laporan Logistik' },
    { key: 'Surat Pesanan', label: 'Surat Pesanan' },
    { key: 'Data Penyedia', label: 'Data Penyedia' },
    { key: 'Data Produk', label: 'Data Produk' },
    { key: 'Kebutuhan Barang', label: 'Kebutuhan Barang' },
    { key: 'Data Outlet', label: 'Data Outlet' },
    { key: 'Pemetaan Outlet', label: 'Pemetaan Outlet' },
    { key: 'Data Armada', label: 'Data Armada' },
    { key: 'Data Perusahaan', label: 'Data Perusahaan' },
    { key: 'Data Pengguna', label: 'Data Pengguna' },
    { key: 'Manajemen Gaji', label: 'Manajemen Gaji' },
    { key: 'Manajemen SOP', label: 'Manajemen SOP' },
    { key: 'Rekap Absensi', label: 'Rekap Absensi' },
    { key: 'Slip Gaji', label: 'Slip Gaji' },
    { key: 'Lapor WBS', label: 'Lapor WBS' },
    { key: 'Riwayat Perubahan', label: 'Riwayat Perubahan' },
    { key: 'Notifikasi', label: 'Notifikasi' },
    { key: 'Profil & Akun', label: 'Profil & Akun' },
    { key: 'Stok Gudang', label: 'Stok Gudang' },
    { key: 'Penggunaan Kendaraan', label: 'Penggunaan Kendaraan' },
    { key: 'Dashboard Laporan', label: 'Dashboard Laporan' },
    { key: 'Data Laporan Tersinkronisasi', label: 'Data Laporan Tersinkronisasi' },
    { key: 'Laporan WBS', label: 'Laporan WBS' },
];

const FEATURE_GROUPS = {
    'Dokumen & Ekspor': [
        { label: 'Unduh PDF (Semua Halaman)', db: 'Unduh PDF' },
    ],
    Dashboard: [{ label: 'Dashboard', db: 'Dashboard' }],
    Absensi: [
        { label: 'Ambil Absensi', db: 'Ambil Absensi' },
        { label: 'Izin/Sakit', db: 'Izin / Sakit' },
    ],
    Marketing: [
        { label: 'Form Marketing', db: 'Form Marketing' },
        { label: 'Rekap Marketing', db: 'Rekap Marketing' },
        { label: 'Cari Produk', db: 'Cari Produk' },
    ],
    Pengajuan: [
        { label: 'Form UC', db: 'Menu Pengajuan UC' },
        { label: 'Riwayat UC', db: 'Riwayat UC' },
        { label: 'Input BHP', db: 'Menu Pengajuan BHP' },
        { label: 'Rekap BHP', db: 'Rekap BHP' },
        { label: 'Pengajuan Pembayaran', db: 'Menu Pengajuan Pembayaran' },
    ],
    Finance: [
        { label: 'Data Hutang', db: 'Data Hutang' },
        { label: 'Data Piutang', db: 'Data Piutang' },
        { label: 'Persetujuan Pembayaran', db: 'Persetujuan Pembayaran' },
        { label: 'Persetujuan UC', db: 'Menu Persetujuan UC' },
    ],
    Logistik: [
        { label: 'Laporan Logistik', db: 'Laporan Logistik' },
        { label: 'Surat Pesanan', db: 'Surat Pesanan' },
        { label: 'Data Penyedia', db: 'Data Penyedia' },
        { label: 'Data Produk', db: 'Data Produk' },
        { label: 'Kebutuhan Barang', db: 'Kebutuhan Barang' },
        { label: 'Stok Gudang', db: 'Stok Gudang' },
        { label: 'Data Outlet', db: 'Data Outlet' },
        { label: 'Pemetaan Outlet', db: 'Pemetaan Outlet' },
    ],
    Manajemen: [
        { label: 'Laporan WBS', db: 'Laporan WBS' },
        { label: 'Tombol WBS', db: 'Tombol WBS' },
        { label: 'Data Armada', db: 'Data Armada' },
        { label: 'Penggunaan Kendaraan', db: 'Penggunaan Kendaraan' },
        { label: 'Data Perusahaan', db: 'Data Perusahaan' },
        { label: 'Data Pengguna', db: 'Data Pengguna' },
        { label: 'Manajemen Gaji', db: 'Manajemen Gaji' },
        { label: 'Manajemen SOP', db: 'Manajemen SOP' },
        { label: 'Rekap Absensi', db: 'Rekap Absensi' },
    ],
    Sistem: [
        { label: 'Slip Gaji', db: 'Slip Gaji' },
        { label: 'Riwayat Perubahan', db: 'Riwayat Perubahan' },
        { label: 'Notifikasi', db: 'Notifikasi' },
        { label: 'Profil & Akun', db: 'Profil & Akun' },
        { label: 'Lapor WBS', db: 'Lapor WBS' },
        { label: 'Riwayat Laporan Saya', db: 'Riwayat Laporan Saya' },
    ],
    Spreadsheet: [
        { label: 'Data Laporan Tersinkronisasi', db: 'Data Laporan Tersinkronisasi' },
        { label: 'Dashboard Laporan', db: 'Dashboard Laporan' },
    ],
};

const SUPERADMIN_ROLE_NAMES = [
    'Super Admin',
    'super_admin',
    'super-admin',
    'Superadmin',
    'superadmin',
    'SUPERADMIN',
    'SUPER ADMIN',
];

const isSuperAdminRole = (user) =>
    Boolean(user?.roles?.some((r) => SUPERADMIN_ROLE_NAMES.includes(r.name)));

const TAB_FIELD_MAP = {
    akun: ['name', 'email', 'password', 'role', 'company_id', 'position_id', 'division_name', 'spreadsheet_sales_name', 'monthly_target', 'marketing_areas'],
    kepegawaian: ['nik', 'address', 'education', 'phone', 'emergency_contact', 'employee_id', 'start_date', 'employment_status', 'salary', 'operational_allowance', 'bank_name', 'bank_account_number', 'bpjs_kesehatan', 'bpjs_ketenagakerjaan', 'work_days_per_week'],
    akses: ['allowed_companies', 'feature_toggles', 'tanpa_keterlambatan', 'tanpa_lembur', 'tanpa_potongan_bpjs'],
    tampilan: ['preferences'],
};

function SolidSwitch({ checked }) {
    return (
        <span
            aria-hidden="true"
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                checked ? 'bg-blue-600' : 'bg-gray-300'
            }`}
        >
            <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    checked ? 'translate-x-5' : 'translate-x-0'
                }`}
            />
        </span>
    );
}

export default function Index({
    users = [],
    divisions = [],
    positions = [],
    areas = [],
    roles = [],
    companies = [],
    featureToggles = [],
    userFeatures = {},
    pdfFeatureId = null,
    spreadsheetSalesNames = [],
}) {
    const { auth, flash } = usePage().props;
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [activeFormTab, setActiveFormTab] = useState('akun');
    const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
    const [previewUser, setPreviewUser] = useState(null);
    const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
    const [barcodeUser, setBarcodeUser] = useState(null);

    const [searchTerm, setSearchTerm] = useState('');
    const [featureSearch, setFeatureSearch] = useState('');
    const [searchUserTerm, setSearchUserTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [companyFilter, setCompanyFilter] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50;

    const pdfFeature = featureToggles?.find((f) => f.name.toLowerCase().trim() === 'unduh pdf');
    const resolvedPdfFeatureId = pdfFeatureId || pdfFeature?.id;

    const isUserPdfEnabled = (userId) => {
        if (!resolvedPdfFeatureId) return true;
        if (userFeatures && userFeatures[userId] && userFeatures[userId][resolvedPdfFeatureId] !== undefined) {
            return userFeatures[userId][resolvedPdfFeatureId];
        }
        return true;
    };

    const { data, setData, post, put, delete: destroy, processing, errors, reset } = useForm({
        name: '',
        email: '',
        password: '',
        role: '',
        division_name: '',
        position_id: '',
        marketing_areas: [],
        company_id: '',
        allowed_companies: [],
        feature_toggles: [],
        spreadsheet_sales_name: '',
        monthly_target: '',

        // Employee Details
        nik: '',
        start_date: '',
        address: '',
        employee_id: '',
        phone: '',
        salary: '',
        operational_allowance: '',
        employment_status: '',
        education: '',
        emergency_contact: '',
        bpjs_kesehatan: '',
        bpjs_ketenagakerjaan: '',
        bank_name: '',
        bank_account_number: '',
        work_days_per_week: 6,
        tanpa_keterlambatan: false,
        tanpa_lembur: false,
        tanpa_potongan_bpjs: false,
        preferences: {
            bottom_nav: ['dashboard', 'absensi', 'marketing', 'izin'],
            dashboard: ['attendance', 'marketing', 'uc', 'bhp'],
        },
    });

    useEffect(() => {
        if (flash?.error) {
            Swal.fire({ title: 'Gagal!', text: flash.error, icon: 'error', customClass: { popup: 'rounded-2xl' } });
        }
    }, [flash?.error]);

    const anyModalOpen = isModalOpen || isPreviewModalOpen || barcodeModalOpen;
    useEffect(() => {
        if (!anyModalOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const handleEsc = (e) => {
            if (e.key !== 'Escape') return;
            if (document.body.classList.contains('swal2-shown')) return;
            if (barcodeModalOpen) setBarcodeModalOpen(false);
            else if (isPreviewModalOpen) setIsPreviewModalOpen(false);
            else if (isModalOpen) setIsModalOpen(false);
        };
        document.addEventListener('keydown', handleEsc);
        return () => {
            document.body.style.overflow = prevOverflow;
            document.removeEventListener('keydown', handleEsc);
        };
    }, [anyModalOpen, isModalOpen, isPreviewModalOpen, barcodeModalOpen]);

    const allResolvedFeatureIds = useMemo(() => {
        const ids = featureToggles.map((f) => f.id);
        if (resolvedPdfFeatureId && !ids.includes(resolvedPdfFeatureId)) {
            ids.push(resolvedPdfFeatureId);
        }
        return ids;
    }, [featureToggles, resolvedPdfFeatureId]);

    const openCreateModal = () => {
        setIsEditMode(false);
        setEditingUser(null);
        setActiveFormTab('akun');
        setFeatureSearch('');
        setSearchTerm('');
        reset();
        setData((prev) => ({
            ...prev,
            company_id: '',
            allowed_companies: companies.map((c) => Number(c.id)),
            feature_toggles: [...allResolvedFeatureIds],
            tanpa_keterlambatan: false,
            tanpa_lembur: false,
            tanpa_potongan_bpjs: false,
            preferences: {
                bottom_nav: ['dashboard', 'absensi', 'marketing', 'izin'],
                dashboard: ['attendance', 'marketing', 'uc', 'bhp'],
            },
        }));
        setIsModalOpen(true);
    };

    const openEditModal = (user) => {
        setIsEditMode(true);
        setEditingUser(user);
        setActiveFormTab('akun');
        setFeatureSearch('');
        setSearchTerm('');

        const enabledFeatureIds = [];
        featureToggles.forEach((f) => {
            if (userFeatures[user.id] && userFeatures[user.id][f.id]) {
                enabledFeatureIds.push(f.id);
            }
        });

        // Ensure Unduh PDF is enabled if not explicitly marked false
        if (resolvedPdfFeatureId && (!userFeatures[user.id] || userFeatures[user.id][resolvedPdfFeatureId] !== false)) {
            if (!enabledFeatureIds.includes(resolvedPdfFeatureId)) {
                enabledFeatureIds.push(resolvedPdfFeatureId);
            }
        }

        const allowedCompIds = Array.isArray(user.allowed_companies)
            ? user.allowed_companies.map(Number)
            : (user.company_id ? [Number(user.company_id)] : companies.map((c) => Number(c.id)));

        setData({
            name: user.name,
            email: user.email,
            password: '',
            role: user.roles && user.roles.length > 0 ? user.roles[0].name : '',
            division_name: user.division?.name || '',
            position_id: user.position_id || '',
            marketing_areas: user.marketing_areas ? user.marketing_areas.map((a) => a.id) : [],
            company_id: user.company_id || '',
            allowed_companies: allowedCompIds,
            feature_toggles: enabledFeatureIds,
            spreadsheet_sales_name: user.spreadsheet_sales_name || '',
            monthly_target: user.monthly_target || '',

            // Employee Details
            nik: user.nik || '',
            start_date: user.start_date || '',
            address: user.address || '',
            employee_id: user.employee_id || '',
            phone: user.phone || '',
            salary: user.salary || '',
            operational_allowance: user.operational_allowance || '',
            employment_status: user.employment_status || '',
            education: user.education || '',
            emergency_contact: user.emergency_contact || '',
            bpjs_kesehatan: user.bpjs_kesehatan || '',
            bpjs_ketenagakerjaan: user.bpjs_ketenagakerjaan || '',
            bank_name: user.bank_name || '',
            bank_account_number: user.bank_account_number || '',
            work_days_per_week: user.work_days_per_week || 6,
            tanpa_keterlambatan: Boolean(user.tanpa_keterlambatan),
            tanpa_lembur: Boolean(user.tanpa_lembur),
            tanpa_potongan_bpjs: Boolean(user.tanpa_potongan_bpjs),
            preferences: user.preferences || {
                bottom_nav: ['dashboard', 'absensi', 'marketing', 'izin'],
                dashboard: ['attendance', 'marketing', 'uc', 'bhp'],
            },
        });
        setIsModalOpen(true);
    };

    const openPreviewModal = (user) => {
        setPreviewUser(user);
        setIsPreviewModalOpen(true);
    };

    const openBarcodeModal = (user) => {
        setBarcodeUser(user);
        setBarcodeModalOpen(true);
    };

    const downloadImage = (format) => {
        if (!barcodeUser) return;

        const svgUrl = `/users/${barcodeUser.id}/download-barcode`;

        if (format === 'svg') {
            const a = document.createElement('a');
            a.href = svgUrl;
            a.download = `barcode-${barcodeUser.name}.svg`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            return;
        }

        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const padding = 20;
            canvas.width = img.width + padding * 2;
            canvas.height = img.height + padding * 2;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, padding, padding);

            const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
            const dataUrl = canvas.toDataURL(mimeType, 1.0);

            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = `barcode-${barcodeUser.name}.${format}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        };
        img.src = svgUrl;
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Hapus Pengguna?',
            text: 'Akun ini akan dihapus secara permanen dan tidak dapat dikembalikan!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#6b7280',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' },
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('users.destroy', id), {
                    preserveScroll: true,
                    onSuccess: (page) => {
                        const successMsg = page?.props?.flash?.success || 'Pengguna berhasil dihapus.';
                        Swal.fire({
                            title: 'Berhasil!',
                            text: successMsg,
                            icon: 'success',
                            customClass: { popup: 'rounded-2xl' },
                        });
                    },
                    onError: () => {
                        Swal.fire({
                            title: 'Gagal!',
                            text: 'Gagal menghapus pengguna.',
                            icon: 'error',
                            customClass: { popup: 'rounded-2xl' },
                        });
                    },
                });
            }
        });
    };

    const submitForm = (e) => {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: (page) => {
                setIsModalOpen(false);
                reset();
                const successMsg =
                    page?.props?.flash?.success ||
                    (isEditMode ? 'Data pengguna berhasil diperbarui.' : 'Pengguna berhasil ditambahkan.');
                Swal.fire({
                    title: 'Berhasil!',
                    text: successMsg,
                    icon: 'success',
                    customClass: { popup: 'rounded-2xl' },
                });
            },
            onError: (errs) => {
                const errKeys = Object.keys(errs || {});
                for (const [tabKey, fields] of Object.entries(TAB_FIELD_MAP)) {
                    if (errKeys.some((k) => fields.includes(k))) {
                        setActiveFormTab(tabKey);
                        break;
                    }
                }
                const errorList = Object.values(errs || {});
                const errorText =
                    errorList.length > 0
                        ? errorList.join('\n')
                        : 'Terjadi kesalahan saat menyimpan data. Periksa kembali form yang Anda isi.';
                Swal.fire({
                    title: 'Gagal Menyimpan!',
                    text: errorText,
                    icon: 'error',
                    customClass: { popup: 'rounded-2xl' },
                });
            },
        };

        if (isEditMode) {
            put(route('users.update', editingUser.id), options);
        } else {
            post(route('users.store'), options);
        }
    };

    const toggleFeature = (featureId) => {
        const currentToggles = [...data.feature_toggles];
        if (currentToggles.includes(featureId)) {
            setData('feature_toggles', currentToggles.filter((id) => id !== featureId));
        } else {
            setData('feature_toggles', [...currentToggles, featureId]);
        }
    };

    const selectAllFeatures = () => {
        setData('feature_toggles', [...allResolvedFeatureIds]);
    };

    const deselectAllFeatures = () => {
        setData('feature_toggles', []);
    };

    const toggleArea = (areaId) => {
        const currentAreas = [...data.marketing_areas];
        if (currentAreas.includes(areaId)) {
            setData('marketing_areas', currentAreas.filter((id) => id !== areaId));
        } else {
            setData('marketing_areas', [...currentAreas, areaId]);
        }
    };

    const toggleAllowedCompany = (companyId) => {
        const id = Number(companyId);
        const current = Array.isArray(data.allowed_companies) ? [...data.allowed_companies] : [];
        if (current.includes(id)) {
            setData('allowed_companies', current.filter((x) => x !== id));
        } else {
            setData('allowed_companies', [...current, id]);
        }
    };

    const selectAllAllowedCompanies = () => {
        setData('allowed_companies', companies.map((c) => Number(c.id)));
    };

    const deselectAllAllowedCompanies = () => {
        setData('allowed_companies', []);
    };

    const handleCompanyChange = (val) => {
        setData((prev) => {
            const nextAllowed = Array.isArray(prev.allowed_companies) ? [...prev.allowed_companies] : [];
            const numVal = Number(val);
            if (numVal && !nextAllowed.includes(numVal)) {
                nextAllowed.push(numVal);
            }
            return {
                ...prev,
                company_id: val,
                allowed_companies: nextAllowed,
            };
        });
    };

    const filteredAreas = useMemo(
        () => areas.filter((a) => (a.name || '').toLowerCase().includes(searchTerm.toLowerCase())),
        [areas, searchTerm]
    );

    const roleFilterOptions = useMemo(
        () => [
            { value: '', label: 'Semua Role' },
            ...roles.map((r) => ({ value: r.name, label: r.name })),
        ],
        [roles]
    );

    const companyFilterOptions = useMemo(
        () => [
            { value: '', label: 'Semua PT' },
            ...companies.map((c) => ({ value: String(c.id), label: c.name })),
        ],
        [companies]
    );

    const filteredUsers = useMemo(() => {
        const q = searchUserTerm.trim().toLowerCase();
        return users.filter((user) => {
            const roleName = user.roles && user.roles.length > 0 ? user.roles[0].name : '';
            if (roleFilter && roleName !== roleFilter) return false;
            if (companyFilter && String(user.company_id || '') !== String(companyFilter)) return false;
            if (!q) return true;
            return (
                (user.name || '').toLowerCase().includes(q) ||
                (user.email || '').toLowerCase().includes(q) ||
                roleName.toLowerCase().includes(q) ||
                (user.company?.name || '').toLowerCase().includes(q) ||
                (user.division?.name || '').toLowerCase().includes(q) ||
                (user.position?.name || '').toLowerCase().includes(q)
            );
        });
    }, [users, searchUserTerm, roleFilter, companyFilter]);

    const paginatedUsers = useMemo(
        () => filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
        [filteredUsers, currentPage]
    );

    const hasActiveFilter = Boolean(searchUserTerm || roleFilter || companyFilter);

    const resetListFilters = () => {
        setSearchUserTerm('');
        setRoleFilter('');
        setCompanyFilter('');
        setCurrentPage(1);
    };

    const getUserAllowedPtSummary = (user) => {
        if (isSuperAdminRole(user)) {
            return { label: 'Semua PT', tone: 'bg-emerald-600 text-white' };
        }
        if (Array.isArray(user.allowed_companies)) {
            if (user.allowed_companies.length === 0) {
                return { label: '0 PT', tone: 'bg-rose-600 text-white' };
            }
            if (companies.length > 0 && user.allowed_companies.length >= companies.length) {
                return { label: `Semua PT (${user.allowed_companies.length})`, tone: 'bg-blue-600 text-white' };
            }
            return { label: `${user.allowed_companies.length} PT`, tone: 'bg-blue-600 text-white' };
        }
        if (user.company_id) {
            return { label: '1 PT Utama', tone: 'bg-gray-700 text-white' };
        }
        return { label: 'Default', tone: 'bg-gray-600 text-white' };
    };

    const groupedFeatures = useMemo(() => {
        const grouped = {};
        const usedIds = new Set();

        Object.keys(FEATURE_GROUPS).forEach((groupName) => {
            grouped[groupName] = [];
            FEATURE_GROUPS[groupName].forEach((item) => {
                let f = featureToggles.find(
                    (x) =>
                        (x.name || '').toLowerCase().replace(/[^a-z0-9]/g, '') ===
                        item.db.toLowerCase().replace(/[^a-z0-9]/g, '')
                );
                if (!f && item.db.toLowerCase() === 'unduh pdf' && resolvedPdfFeatureId) {
                    f = { id: resolvedPdfFeatureId, name: 'Unduh PDF' };
                }
                if (f) {
                    grouped[groupName].push({ ...f, display_name: item.label });
                    usedIds.add(f.id);
                }
            });
        });

        const otherFeatures = featureToggles.filter((f) => !usedIds.has(f.id));
        if (otherFeatures.length > 0) {
            grouped['Lainnya'] = otherFeatures.map((f) => ({ ...f, display_name: f.name }));
        }

        return grouped;
    }, [featureToggles, resolvedPdfFeatureId]);

    const isSalesOrMarketing =
        data.role && (data.role.toLowerCase() === 'marketing' || data.role.toLowerCase() === 'sales');

    const tabHasError = (tabKey) => {
        const errKeys = Object.keys(errors || {});
        return errKeys.some((k) => (TAB_FIELD_MAP[tabKey] || []).includes(k));
    };

    const formTabs = [
        { id: 'akun', label: 'Akun & Pekerjaan', icon: User },
        { id: 'kepegawaian', label: 'Kepegawaian & Pribadi', icon: Briefcase },
        { id: 'akses', label: 'Akses PT & Fitur', icon: ToggleRight },
        { id: 'tampilan', label: 'Tampilan', icon: Sliders },
    ];

    const bottomNavCount = data.preferences?.bottom_nav?.length || 0;
    const dashboardWidgetCount = data.preferences?.dashboard?.length || 0;

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-gray-800 leading-tight">Manajemen Pengguna</h2>}
        >
            <Head title="Pengguna" />

            <div className="pb-6 pt-0 space-y-4 sm:space-y-6">
                {/* Header Section */}
                <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm border border-gray-200 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="min-w-0">
                            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2.5">
                                <span className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                                    <Users className="w-5 h-5" />
                                </span>
                                <span className="truncate">Daftar Karyawan &amp; Admin</span>
                            </h1>
                            <p className="mt-1.5 text-xs sm:text-sm text-gray-600">
                                Kelola akun, jabatan, divisi, akses perusahaan (PT), serta saklar fitur per pengguna.
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                            <div className="w-full sm:w-auto">
                                <ExportDropdown
                                    pdfRoute={route('users.export.pdf')}
                                    excelRoute={route('users.export.excel')}
                                    className="w-full justify-center"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={openCreateModal}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl font-bold text-xs sm:text-sm transition-colors shadow-sm w-full sm:w-auto whitespace-nowrap"
                            >
                                <Plus className="w-4 h-4 shrink-0" />
                                Tambah Pengguna
                            </button>
                        </div>
                    </div>

                    {/* Search & Filter Bar */}
                    <div className="pt-4 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                        <div className="sm:col-span-2 lg:col-span-5 relative min-w-0">
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Cari Pengguna</label>
                            <div className="relative">
                                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Nama, email, role, divisi, PT..."
                                    value={searchUserTerm}
                                    onChange={(e) => {
                                        setSearchUserTerm(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    className="w-full min-h-[44px] pl-10 pr-9 py-2 border border-gray-300 rounded-xl text-sm text-gray-900 bg-white focus:border-blue-600 focus:ring-blue-600"
                                />
                                {searchUserTerm && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchUserTerm('');
                                            setCurrentPage(1);
                                        }}
                                        aria-label="Hapus pencarian"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 rounded-lg"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-3 relative z-20 min-w-0">
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Filter Role</label>
                            <CustomSelect
                                value={roleFilter}
                                onChange={(val) => {
                                    setRoleFilter(val);
                                    setCurrentPage(1);
                                }}
                                options={roleFilterOptions}
                                icon={ShieldCheck}
                            />
                        </div>

                        <div className="lg:col-span-3 relative z-10 min-w-0">
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Filter PT Utama</label>
                            <CustomSelect
                                value={companyFilter}
                                onChange={(val) => {
                                    setCompanyFilter(val);
                                    setCurrentPage(1);
                                }}
                                options={companyFilterOptions}
                                icon={Building}
                            />
                        </div>

                        <div className="sm:col-span-2 lg:col-span-1 flex items-center justify-between lg:justify-end gap-2">
                            {hasActiveFilter ? (
                                <button
                                    type="button"
                                    onClick={resetListFilters}
                                    title="Reset filter"
                                    className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl text-xs font-bold transition-colors"
                                >
                                    <RotateCcw className="w-4 h-4 shrink-0" />
                                    <span className="lg:hidden">Reset Filter</span>
                                </button>
                            ) : (
                                <span className="inline-flex items-center justify-center px-3 py-2 min-h-[44px] w-full lg:w-auto rounded-xl bg-gray-100 border border-gray-200 text-xs font-bold text-gray-700 tabular-nums whitespace-nowrap">
                                    {filteredUsers.length} User
                                </span>
                            )}
                        </div>
                    </div>

                    {hasActiveFilter && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                            <span>
                                Menampilkan <strong className="text-gray-900 tabular-nums">{filteredUsers.length}</strong> dari{' '}
                                <strong className="text-gray-900 tabular-nums">{users.length}</strong> pengguna
                            </span>
                        </div>
                    )}
                </div>

                {/* User List Card Container */}
                <div className="bg-white rounded-2xl sm:rounded-3xl shadow-sm border border-gray-200 overflow-hidden">
                    {/* Mobile & Tablet Card List (< lg) */}
                    <div className="block lg:hidden divide-y divide-gray-200">
                        {paginatedUsers.length > 0 ? (
                            paginatedUsers.map((user) => {
                                const roleName = user.roles && user.roles.length > 0 ? user.roles[0].name : 'Tanpa Role';
                                const ptAccess = getUserAllowedPtSummary(user);
                                const isSuper = isSuperAdminRole(user);

                                return (
                                    <div key={user.id} className="p-4 bg-white space-y-3">
                                        {/* Top Row: Avatar, Name, Email & Role */}
                                        <div
                                            onClick={() => openPreviewModal(user)}
                                            className="flex items-start justify-between gap-3 cursor-pointer"
                                        >
                                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                                <div className="w-11 h-11 shrink-0 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-base">
                                                    {(user.name || '?').charAt(0).toUpperCase()}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="font-bold text-gray-900 text-sm sm:text-base truncate">
                                                        {user.name}
                                                    </h3>
                                                    <p className="text-xs text-gray-600 truncate">{user.email}</p>
                                                </div>
                                            </div>
                                            <span className="shrink-0 bg-indigo-600 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
                                                {roleName}
                                            </span>
                                        </div>

                                        {/* Info Grid */}
                                        <div
                                            onClick={() => openPreviewModal(user)}
                                            className="grid grid-cols-2 gap-2 bg-gray-100 p-3 rounded-xl border border-gray-200 text-xs cursor-pointer"
                                        >
                                            <div className="min-w-0">
                                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                                                    PT Utama
                                                </span>
                                                <span className="font-semibold text-gray-900 block truncate mt-0.5">
                                                    {user.company?.name || '-'}
                                                </span>
                                            </div>
                                            <div className="min-w-0">
                                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                                                    Jabatan &amp; Divisi
                                                </span>
                                                <span className="font-semibold text-gray-900 block truncate mt-0.5">
                                                    {isSuper
                                                        ? 'Semua Akses'
                                                        : `${user.position?.name || '-'} / ${user.division?.name || '-'}`}
                                                </span>
                                            </div>
                                            <div className="min-w-0">
                                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                                                    Rekening
                                                </span>
                                                <span className="font-semibold text-gray-900 block truncate mt-0.5 tabular-nums">
                                                    {user.bank_account_number
                                                        ? `${user.bank_name || 'Bank'} • ${user.bank_account_number}`
                                                        : '-'}
                                                </span>
                                            </div>
                                            <div className="min-w-0">
                                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                                                    Akses PT
                                                </span>
                                                <span
                                                    className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[11px] font-bold ${ptAccess.tone}`}
                                                >
                                                    {ptAccess.label}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="grid grid-cols-4 gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => openPreviewModal(user)}
                                                className="inline-flex items-center justify-center gap-1 py-2 min-h-[40px] bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl text-xs font-bold transition-colors"
                                            >
                                                <Eye className="w-3.5 h-3.5 shrink-0" />
                                                <span>Detail</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openBarcodeModal(user)}
                                                className="inline-flex items-center justify-center gap-1 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors"
                                            >
                                                <QrCode className="w-3.5 h-3.5 shrink-0" />
                                                <span>QR</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(user)}
                                                className={`inline-flex items-center justify-center gap-1 py-2 min-h-[40px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors ${
                                                    auth?.user?.id === user.id ? 'col-span-2' : ''
                                                }`}
                                            >
                                                <Edit className="w-3.5 h-3.5 shrink-0" />
                                                <span>Edit</span>
                                            </button>
                                            {auth?.user?.id !== user.id && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(user.id)}
                                                    className="inline-flex items-center justify-center gap-1 py-2 min-h-[40px] bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                                    <span>Hapus</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="p-8 text-center text-gray-500 text-sm">
                                {hasActiveFilter
                                    ? 'Tidak ada pengguna yang cocok dengan filter.'
                                    : 'Belum ada pengguna terdaftar.'}
                            </div>
                        )}
                    </div>

                    {/* Desktop Table (>= lg) */}
                    <div className="hidden lg:block overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-700 border-collapse">
                            <thead className="text-xs text-gray-700 uppercase tracking-wider bg-gray-100 border-b border-gray-200">
                                <tr>
                                    <th className="px-5 py-3.5 font-bold">Nama &amp; Akun</th>
                                    <th className="px-4 py-3.5 font-bold">Perusahaan &amp; Akses PT</th>
                                    <th className="px-4 py-3.5 font-bold">Role</th>
                                    <th className="px-4 py-3.5 font-bold">Jabatan &amp; Divisi</th>
                                    <th className="px-4 py-3.5 font-bold">Nomor Rekening</th>
                                    <th className="px-5 py-3.5 font-bold text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {paginatedUsers.map((user) => {
                                    const roleName = user.roles && user.roles.length > 0 ? user.roles[0].name : 'Tidak ada role';
                                    const ptAccess = getUserAllowedPtSummary(user);
                                    const isSuper = isSuperAdminRole(user);

                                    return (
                                        <tr
                                            key={user.id}
                                            onClick={() => openPreviewModal(user)}
                                            className="bg-white hover:bg-gray-100 transition-colors cursor-pointer"
                                        >
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-10 h-10 shrink-0 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                                                        {(user.name || '?').charAt(0).toUpperCase()}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-gray-900 truncate max-w-[220px]">
                                                            {user.name}
                                                        </div>
                                                        <div className="text-xs text-gray-600 truncate max-w-[220px]">
                                                            {user.email}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <div className="flex flex-col items-start gap-1">
                                                    <span className="text-xs font-semibold text-gray-800 inline-flex items-center gap-1">
                                                        <Building className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                                                        <span className="truncate max-w-[200px]">
                                                            {user.company?.name || '-'}
                                                        </span>
                                                    </span>
                                                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${ptAccess.tone}`}>
                                                        Akses: {ptAccess.label}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <span className="bg-indigo-600 text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                                                    {roleName}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                {!isSuper ? (
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold text-gray-900 text-xs sm:text-sm">
                                                            {user.position?.name || '-'}
                                                        </span>
                                                        <span className="text-xs text-gray-600">
                                                            {user.division?.name || '-'}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs font-semibold text-emerald-700">
                                                        Semua Akses
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                {user.bank_account_number ? (
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold text-gray-900 tabular-nums">
                                                            {user.bank_account_number}
                                                        </span>
                                                        <span className="text-xs text-gray-600">
                                                            {user.bank_name || 'Bank'}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-400 text-xs">-</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                <div
                                                    className="inline-flex items-center justify-end gap-1.5"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => openBarcodeModal(user)}
                                                        className="inline-flex items-center justify-center p-2 min-w-[36px] min-h-[36px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors"
                                                        title="Unduh Barcode (Tanda Tangan)"
                                                    >
                                                        <QrCode className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(user)}
                                                        className="inline-flex items-center justify-center p-2 min-w-[36px] min-h-[36px] bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                                                        title="Edit Pengguna"
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                    </button>
                                                    {auth?.user?.id !== user.id && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(user.id)}
                                                            className="inline-flex items-center justify-center p-2 min-w-[36px] min-h-[36px] bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors"
                                                            title="Hapus Pengguna"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {filteredUsers.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-10 text-center text-gray-500 text-sm">
                                            {hasActiveFilter
                                                ? 'Tidak ada pengguna yang cocok dengan pencarian atau filter.'
                                                : 'Belum ada pengguna terdaftar.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {filteredUsers.length > 0 && (
                        <div className="border-t border-gray-200">
                            <ClientPagination
                                total={filteredUsers.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                            />
                        </div>
                    )}
                </div>

                {/* MODAL FORM (TABBED, RESPONSIVE, SOLID) */}
                {isModalOpen && typeof document !== 'undefined' && createPortal(
                    <div
                        className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-gray-900/35 backdrop-blur-sm p-0 sm:p-4"
                        onClick={(e) => {
                            if (e.target === e.currentTarget) setIsModalOpen(false);
                        }}
                        role="dialog"
                        aria-modal="true"
                        aria-label={isEditMode ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
                    >
                        <div
                            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-5xl w-full max-h-[94dvh] sm:max-h-[90dvh] flex flex-col shadow-2xl border border-gray-200 overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Sticky Modal Header */}
                            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-gray-200 bg-white shrink-0">
                                <div className="flex items-center gap-3 min-w-0">
                                    <span className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                                        {isEditMode ? <Edit className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                                    </span>
                                    <div className="min-w-0">
                                        <h3 className="text-base sm:text-lg font-bold text-gray-900 truncate">
                                            {isEditMode ? `Edit Pengguna: ${editingUser?.name || ''}` : 'Tambah Pengguna Baru'}
                                        </h3>
                                        <p className="text-xs text-gray-500 truncate">
                                            Pilih tab di bawah untuk mengatur akun, kepegawaian, akses PT &amp; fitur, atau tampilan.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    aria-label="Tutup form"
                                    className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors shrink-0"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Sticky Form Navigation Tabs */}
                            <div className="px-4 sm:px-6 py-2.5 bg-gray-100 border-b border-gray-200 shrink-0">
                                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                                    {formTabs.map((tab) => {
                                        const TabIcon = tab.icon;
                                        const isActive = activeFormTab === tab.id;
                                        const hasErr = tabHasError(tab.id);
                                        return (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setActiveFormTab(tab.id)}
                                                className={`relative inline-flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-bold transition-colors ${
                                                    isActive
                                                        ? 'bg-blue-600 text-white shadow-sm'
                                                        : 'bg-white text-gray-700 hover:bg-gray-200 border border-gray-300'
                                                }`}
                                            >
                                                <TabIcon className="w-4 h-4 shrink-0" />
                                                <span className="truncate">{tab.label}</span>
                                                {hasErr && (
                                                    <span
                                                        className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                                                        title="Ada kolom yang perlu diperbaiki"
                                                    />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <form onSubmit={submitForm} className="flex flex-col flex-1 min-h-0" noValidate>
                                {/* Scrollable Tab Body */}
                                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 custom-scrollbar bg-white">
                                    {/* TAB 1: AKUN & PEKERJAAN */}
                                    {activeFormTab === 'akun' && (
                                        <div className={`grid grid-cols-1 ${isSalesOrMarketing ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-5 sm:gap-6`}>
                                            {/* Data Akun */}
                                            <div className="space-y-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                                                <h4 className="font-bold text-sm text-gray-900 border-b border-gray-200 pb-2.5 flex items-center gap-2">
                                                    <User className="w-4 h-4 text-blue-600" /> Data Akun
                                                </h4>
                                                <div>
                                                    <InputLabel value="Nama Lengkap *" />
                                                    <TextInput
                                                        className="mt-1 block w-full min-h-[42px]"
                                                        value={data.name}
                                                        onChange={(e) => setData('name', e.target.value)}
                                                        required
                                                    />
                                                    <InputError message={errors.name} className="mt-1" />
                                                </div>
                                                <div>
                                                    <InputLabel value="Username / Email (Tidak Wajib Email)" />
                                                    <div className="relative">
                                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                                                        <TextInput
                                                            type="text"
                                                            className="mt-1 block w-full pl-9 min-h-[42px]"
                                                            value={data.email}
                                                            onChange={(e) => setData('email', e.target.value)}
                                                            placeholder="Ketik username atau email..."
                                                        />
                                                    </div>
                                                    <p className="text-xs text-gray-500 mt-1">
                                                        Bisa diisi username singkat atau alamat email.
                                                    </p>
                                                    <InputError message={errors.email} className="mt-1" />
                                                </div>
                                                <div>
                                                    <InputLabel
                                                        value={isEditMode ? 'Password (Kosongkan jika tidak diubah)' : 'Password *'}
                                                    />
                                                    <div className="relative">
                                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                                                        <TextInput
                                                            type="text"
                                                            className="mt-1 block w-full pl-9 min-h-[42px]"
                                                            value={data.password}
                                                            onChange={(e) => setData('password', e.target.value)}
                                                            required={!isEditMode}
                                                        />
                                                    </div>
                                                    <InputError message={errors.password} className="mt-1" />
                                                </div>
                                                <div className="relative z-20">
                                                    <InputLabel value="Perusahaan (PT) Utama" />
                                                    <div className="mt-1">
                                                        <CustomSelect
                                                            icon={Building}
                                                            value={data.company_id}
                                                            onChange={handleCompanyChange}
                                                            options={companies.map((c) => ({ value: c.id, label: c.name }))}
                                                        />
                                                    </div>
                                                    <InputError message={errors.company_id} className="mt-1" />
                                                    <p className="text-xs text-gray-500 mt-1">
                                                        Perusahaan utama tempat pengguna bertugas.
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Pekerjaan & Akses */}
                                            <div className="space-y-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                                                <h4 className="font-bold text-sm text-gray-900 border-b border-gray-200 pb-2.5 flex items-center gap-2">
                                                    <Briefcase className="w-4 h-4 text-blue-600" /> Pekerjaan &amp; Role
                                                </h4>
                                                <div className="relative z-30">
                                                    <InputLabel value="Akses (Role) *" />
                                                    <div className="mt-1">
                                                        <CustomSelect
                                                            icon={ShieldCheck}
                                                            value={data.role}
                                                            onChange={(val) => setData('role', val)}
                                                            options={roles.map((r) => ({ value: r.name, label: r.name }))}
                                                        />
                                                    </div>
                                                    <InputError message={errors.role} className="mt-1" />
                                                </div>

                                                {isSalesOrMarketing && (
                                                    <>
                                                        <div className="relative z-20">
                                                            <InputLabel value="Tautkan ke Nama Sales Spreadsheet (Opsional)" />
                                                            <div className="mt-1">
                                                                <CustomSelect
                                                                    value={data.spreadsheet_sales_name}
                                                                    onChange={(val) => setData('spreadsheet_sales_name', val)}
                                                                    options={spreadsheetSalesNames.map((name) => ({
                                                                        value: name,
                                                                        label: name,
                                                                    }))}
                                                                />
                                                            </div>
                                                            <InputError message={errors.spreadsheet_sales_name} className="mt-1" />
                                                            <p className="text-xs text-gray-500 mt-1">
                                                                Mengaitkan akun dengan data logistik di spreadsheet.
                                                            </p>
                                                        </div>

                                                        <div>
                                                            <InputLabel value="Target Bulanan (Rp) (Opsional)" />
                                                            <CurrencyInput
                                                                className="mt-1 block w-full min-h-[42px]"
                                                                value={data.monthly_target}
                                                                onChange={(val) => setData('monthly_target', val)}
                                                            />
                                                            <InputError message={errors.monthly_target} className="mt-1" />
                                                            <p className="text-xs text-gray-500 mt-1">
                                                                Isi hanya angka, tanpa titik atau koma.
                                                            </p>
                                                        </div>
                                                    </>
                                                )}

                                                <div className="relative z-10">
                                                    <InputLabel value="Jabatan" />
                                                    <div className="mt-1">
                                                        <CustomSelect
                                                            value={data.position_id}
                                                            onChange={(val) => setData('position_id', val)}
                                                            options={positions.map((p) => ({ value: p.id, label: p.name }))}
                                                        />
                                                    </div>
                                                    <InputError message={errors.position_id} className="mt-1" />
                                                </div>

                                                <div>
                                                    <InputLabel value="Divisi" />
                                                    <TextInput
                                                        className="mt-1 block w-full min-h-[42px]"
                                                        value={data.division_name}
                                                        onChange={(e) => setData('division_name', e.target.value)}
                                                        placeholder="Ketik nama divisi..."
                                                    />
                                                    <InputError message={errors.division_name} className="mt-1" />
                                                </div>
                                            </div>

                                            {/* Area Marketing (khusus Sales / Marketing) */}
                                            {isSalesOrMarketing && (
                                                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 flex flex-col">
                                                    <div className="flex items-center justify-between gap-2 border-b border-gray-200 pb-2.5 mb-3">
                                                        <h4 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                                                            <MapPin className="w-4 h-4 text-blue-600" /> Area Marketing
                                                        </h4>
                                                        <span className="bg-blue-600 text-white text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums">
                                                            {data.marketing_areas.length} Dipilih
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-gray-600 mb-3">
                                                        Centang kota/kabupaten yang menjadi area tugas pengguna ini.
                                                    </p>
                                                    <TextInput
                                                        type="text"
                                                        className="w-full text-sm mb-3 min-h-[40px]"
                                                        placeholder="Cari kota/kabupaten..."
                                                        value={searchTerm}
                                                        onChange={(e) => setSearchTerm(e.target.value)}
                                                    />
                                                    <div className="flex-1 min-h-[220px] max-h-[340px] overflow-y-auto border border-gray-200 rounded-xl bg-white p-2 space-y-1 custom-scrollbar">
                                                        {filteredAreas.map((area) => {
                                                            const checked = data.marketing_areas.includes(area.id);
                                                            return (
                                                                <label
                                                                    key={area.id}
                                                                    className={`flex items-center gap-2.5 p-2 rounded-lg cursor-pointer transition-colors ${
                                                                        checked ? 'bg-gray-100 font-semibold text-gray-900' : 'text-gray-700 hover:bg-gray-50'
                                                                    }`}
                                                                >
                                                                    <input
                                                                        type="checkbox"
                                                                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-600 w-4 h-4 cursor-pointer"
                                                                        checked={checked}
                                                                        onChange={() => toggleArea(area.id)}
                                                                    />
                                                                    <span className="text-sm">{area.name}</span>
                                                                </label>
                                                            );
                                                        })}
                                                        {filteredAreas.length === 0 && (
                                                            <div className="text-center p-4 text-xs text-gray-500">
                                                                Kota tidak ditemukan.
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* TAB 2: KEPEGAWAIAN & DATA PRIBADI */}
                                    {activeFormTab === 'kepegawaian' && (
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
                                            {/* Data Pribadi */}
                                            <div className="space-y-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                                                <h4 className="font-bold text-sm text-gray-900 border-b border-gray-200 pb-2.5 flex items-center gap-2">
                                                    <User className="w-4 h-4 text-blue-600" /> Data Pribadi
                                                </h4>
                                                <div>
                                                    <InputLabel value="NIK (KTP)" />
                                                    <TextInput
                                                        className="mt-1 block w-full min-h-[42px]"
                                                        value={data.nik}
                                                        onChange={(e) => setData('nik', e.target.value)}
                                                    />
                                                    <InputError message={errors.nik} className="mt-1" />
                                                </div>
                                                <div>
                                                    <InputLabel value="Alamat Domisili" />
                                                    <TextInput
                                                        className="mt-1 block w-full min-h-[42px]"
                                                        value={data.address}
                                                        onChange={(e) => setData('address', e.target.value)}
                                                    />
                                                    <InputError message={errors.address} className="mt-1" />
                                                </div>
                                                <div>
                                                    <InputLabel value="Pendidikan Terakhir" />
                                                    <TextInput
                                                        className="mt-1 block w-full min-h-[42px]"
                                                        value={data.education}
                                                        onChange={(e) => setData('education', e.target.value)}
                                                    />
                                                    <InputError message={errors.education} className="mt-1" />
                                                </div>
                                                <div>
                                                    <InputLabel value="No. HP / WhatsApp" />
                                                    <TextInput
                                                        className="mt-1 block w-full min-h-[42px]"
                                                        value={data.phone}
                                                        onChange={(e) => setData('phone', e.target.value)}
                                                    />
                                                    <InputError message={errors.phone} className="mt-1" />
                                                </div>
                                                <div>
                                                    <InputLabel value="Kontak Darurat (Nama & No HP)" />
                                                    <TextInput
                                                        className="mt-1 block w-full min-h-[42px]"
                                                        value={data.emergency_contact}
                                                        onChange={(e) => setData('emergency_contact', e.target.value)}
                                                    />
                                                    <InputError message={errors.emergency_contact} className="mt-1" />
                                                </div>
                                            </div>

                                            {/* Kepegawaian & Finansial */}
                                            <div className="space-y-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                                                <h4 className="font-bold text-sm text-gray-900 border-b border-gray-200 pb-2.5 flex items-center gap-2">
                                                    <CreditCard className="w-4 h-4 text-blue-600" /> Kepegawaian &amp; Finansial
                                                </h4>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                                    <div>
                                                        <InputLabel value="No. Karyawan" />
                                                        <TextInput
                                                            className="mt-1 block w-full min-h-[42px]"
                                                            value={data.employee_id}
                                                            onChange={(e) => setData('employee_id', e.target.value)}
                                                        />
                                                        <InputError message={errors.employee_id} className="mt-1" />
                                                    </div>
                                                    <div>
                                                        <InputLabel value="Tanggal Masuk" />
                                                        <div className="mt-1">
                                                            <CustomDatePicker
                                                                value={data.start_date}
                                                                onChange={(val) => setData('start_date', val)}
                                                            />
                                                        </div>
                                                        <InputError message={errors.start_date} className="mt-1" />
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                                    <div className="relative z-20">
                                                        <InputLabel value="Status Karyawan" />
                                                        <div className="mt-1">
                                                            <CustomSelect
                                                                value={data.employment_status}
                                                                onChange={(val) => setData('employment_status', val)}
                                                                options={[
                                                                    { value: 'PKWT', label: 'PKWT (Kontrak)' },
                                                                    { value: 'PKWTT', label: 'PKWTT (Tetap)' },
                                                                    { value: 'Probation', label: 'Probation' },
                                                                ]}
                                                            />
                                                        </div>
                                                        <InputError message={errors.employment_status} className="mt-1" />
                                                    </div>
                                                    <div className="relative z-10">
                                                        <InputLabel value="Hari Kerja / Minggu" />
                                                        <div className="mt-1">
                                                            <CustomSelect
                                                                value={data.work_days_per_week}
                                                                onChange={(val) => setData('work_days_per_week', val)}
                                                                options={[
                                                                    { value: 6, label: '6 Hari Kerja' },
                                                                    { value: 5, label: '5 Hari Kerja' },
                                                                ]}
                                                            />
                                                        </div>
                                                        <InputError message={errors.work_days_per_week} className="mt-1" />
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                                    <div>
                                                        <InputLabel value="Gaji Pokok (Rp)" />
                                                        <CurrencyInput
                                                            className="mt-1 block w-full min-h-[42px]"
                                                            value={data.salary}
                                                            onChange={(val) => setData('salary', val)}
                                                        />
                                                        <InputError message={errors.salary} className="mt-1" />
                                                    </div>
                                                    <div>
                                                        <InputLabel value="Operasional (Rp)" />
                                                        <CurrencyInput
                                                            className="mt-1 block w-full min-h-[42px]"
                                                            value={data.operational_allowance}
                                                            onChange={(val) => setData('operational_allowance', val)}
                                                        />
                                                        <InputError message={errors.operational_allowance} className="mt-1" />
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                                    <div>
                                                        <InputLabel value="Nama Bank" />
                                                        <TextInput
                                                            className="mt-1 block w-full min-h-[42px]"
                                                            value={data.bank_name}
                                                            onChange={(e) => setData('bank_name', e.target.value)}
                                                            placeholder="Contoh: BCA, Mandiri, BRI"
                                                        />
                                                        <InputError message={errors.bank_name} className="mt-1" />
                                                    </div>
                                                    <div>
                                                        <InputLabel value="Nomor Rekening" />
                                                        <TextInput
                                                            className="mt-1 block w-full min-h-[42px]"
                                                            value={data.bank_account_number}
                                                            onChange={(e) => setData('bank_account_number', e.target.value)}
                                                            placeholder="Contoh: 1234567890"
                                                        />
                                                        <InputError message={errors.bank_account_number} className="mt-1" />
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                                    <div>
                                                        <InputLabel value="BPJS Kesehatan" />
                                                        <TextInput
                                                            className="mt-1 block w-full min-h-[42px]"
                                                            value={data.bpjs_kesehatan}
                                                            onChange={(e) => setData('bpjs_kesehatan', e.target.value)}
                                                        />
                                                        <InputError message={errors.bpjs_kesehatan} className="mt-1" />
                                                    </div>
                                                    <div>
                                                        <InputLabel value="BPJS Ketenagakerjaan" />
                                                        <TextInput
                                                            className="mt-1 block w-full min-h-[42px]"
                                                            value={data.bpjs_ketenagakerjaan}
                                                            onChange={(e) => setData('bpjs_ketenagakerjaan', e.target.value)}
                                                        />
                                                        <InputError message={errors.bpjs_ketenagakerjaan} className="mt-1" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* TAB 3: AKSES PT, POTONGAN & SAKLAR FITUR */}
                                    {activeFormTab === 'akses' && (
                                        <div className="space-y-5">
                                            {/* Grup Saklar Akses Perusahaan (PT) */}
                                            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4 pb-3 border-b border-gray-200">
                                                    <div className="min-w-0">
                                                        <h5 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                                                            <Building className="w-4 h-4 text-blue-600 shrink-0" />
                                                            Akses Data Perusahaan (PT)
                                                        </h5>
                                                        <p className="text-xs text-gray-600 mt-0.5">
                                                            Menentukan PT mana saja yang dapat dilihat &amp; disetujui oleh akun ini.
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={selectAllAllowedCompanies}
                                                            className="px-3 py-1.5 min-h-[36px] bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors"
                                                        >
                                                            Aktifkan Semua PT
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={deselectAllAllowedCompanies}
                                                            className="px-3 py-1.5 min-h-[36px] bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg text-xs font-bold transition-colors"
                                                        >
                                                            Nonaktifkan Semua
                                                        </button>
                                                    </div>
                                                </div>
                                                {companies.length > 0 ? (
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                                        {companies.map((comp) => {
                                                            const isAllowed =
                                                                Array.isArray(data.allowed_companies) &&
                                                                data.allowed_companies.includes(Number(comp.id));
                                                            const isPrimary = Number(data.company_id) === Number(comp.id);
                                                            return (
                                                                <button
                                                                    key={comp.id}
                                                                    type="button"
                                                                    onClick={() => toggleAllowedCompany(comp.id)}
                                                                    className={`flex items-center justify-between gap-2 p-3 min-h-[48px] rounded-xl border text-left transition-colors ${
                                                                        isAllowed
                                                                            ? 'bg-white border-blue-600 ring-1 ring-blue-600 text-gray-900'
                                                                            : 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-white'
                                                                    }`}
                                                                >
                                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                                        <span className="text-xs sm:text-sm font-semibold truncate">
                                                                            {comp.name}
                                                                        </span>
                                                                        {isPrimary && (
                                                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-600 text-white font-bold uppercase shrink-0">
                                                                                Utama
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <SolidSwitch checked={isAllowed} />
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <p className="text-sm text-gray-500">Belum ada data perusahaan.</p>
                                                )}
                                                {errors.allowed_companies && (
                                                    <p className="text-xs text-red-600 mt-2">{errors.allowed_companies}</p>
                                                )}
                                            </div>

                                            {/* Grup Tanpa Potongan Keterlambatan, Lembur & BPJS */}
                                            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200">
                                                <h5 className="font-bold text-sm text-gray-900 mb-3 pb-2.5 border-b border-gray-200 flex items-center gap-2">
                                                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                                                    Tanpa Potongan Keterlambatan, Lembur &amp; Potongan BPJS
                                                </h5>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setData('tanpa_keterlambatan', !data.tanpa_keterlambatan)}
                                                        className={`flex items-center justify-between gap-2 p-3 min-h-[48px] rounded-xl border text-left transition-colors ${
                                                            data.tanpa_keterlambatan
                                                                ? 'bg-white border-blue-600 ring-1 ring-blue-600 text-gray-900'
                                                                : 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-white'
                                                        }`}
                                                    >
                                                        <span className="text-xs sm:text-sm font-semibold">Keterlambatan</span>
                                                        <SolidSwitch checked={data.tanpa_keterlambatan} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setData('tanpa_lembur', !data.tanpa_lembur)}
                                                        className={`flex items-center justify-between gap-2 p-3 min-h-[48px] rounded-xl border text-left transition-colors ${
                                                            data.tanpa_lembur
                                                                ? 'bg-white border-blue-600 ring-1 ring-blue-600 text-gray-900'
                                                                : 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-white'
                                                        }`}
                                                    >
                                                        <span className="text-xs sm:text-sm font-semibold">Lembur</span>
                                                        <SolidSwitch checked={data.tanpa_lembur} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setData('tanpa_potongan_bpjs', !data.tanpa_potongan_bpjs)}
                                                        className={`flex items-center justify-between gap-2 p-3 min-h-[48px] rounded-xl border text-left transition-colors ${
                                                            data.tanpa_potongan_bpjs
                                                                ? 'bg-white border-blue-600 ring-1 ring-blue-600 text-gray-900'
                                                                : 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-white'
                                                        }`}
                                                    >
                                                        <span className="text-xs sm:text-sm font-semibold">Potongan BPJS</span>
                                                        <SolidSwitch checked={data.tanpa_potongan_bpjs} />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Header & Search untuk Saklar Menu / Fitur */}
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-100 p-3.5 rounded-2xl border border-gray-200">
                                                <div className="relative flex-1 min-w-0">
                                                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                    <input
                                                        type="text"
                                                        value={featureSearch}
                                                        onChange={(e) => setFeatureSearch(e.target.value)}
                                                        placeholder="Cari nama menu atau fitur..."
                                                        className="w-full min-h-[40px] pl-9 pr-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm text-gray-900 focus:border-blue-600 focus:ring-blue-600"
                                                    />
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={selectAllFeatures}
                                                        className="flex-1 sm:flex-initial px-3 py-2 min-h-[40px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors"
                                                    >
                                                        Aktifkan Semua Fitur
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={deselectAllFeatures}
                                                        className="flex-1 sm:flex-initial px-3 py-2 min-h-[40px] bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl text-xs font-bold transition-colors"
                                                    >
                                                        Matikan Semua
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Grup Saklar Fitur */}
                                            <div className="space-y-4">
                                                {Object.entries(groupedFeatures).map(([groupName, features]) => {
                                                    const q = featureSearch.trim().toLowerCase();
                                                    const visibleFeatures = q
                                                        ? features.filter(
                                                              (f) =>
                                                                  f.display_name.toLowerCase().includes(q) ||
                                                                  groupName.toLowerCase().includes(q)
                                                          )
                                                        : features;

                                                    if (
                                                        visibleFeatures.length === 0 &&
                                                        (q || (groupName !== 'Spreadsheet' && groupName !== 'Absensi'))
                                                    ) {
                                                        return null;
                                                    }

                                                    return (
                                                        <div
                                                            key={groupName}
                                                            className="bg-gray-50 p-4 rounded-2xl border border-gray-200"
                                                        >
                                                            <h5 className="font-bold text-sm text-gray-900 mb-3 pb-2 border-b border-gray-200 flex items-center justify-between gap-2">
                                                                <span>{groupName}</span>
                                                                <span className="text-xs font-semibold text-gray-500 tabular-nums">
                                                                    {visibleFeatures.filter((f) => data.feature_toggles.includes(f.id)).length} / {visibleFeatures.length} aktif
                                                                </span>
                                                            </h5>
                                                            {visibleFeatures.length > 0 ? (
                                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                                                    {visibleFeatures.map((feature) => {
                                                                        const isEnabled = data.feature_toggles.includes(feature.id);
                                                                        return (
                                                                            <button
                                                                                key={feature.id}
                                                                                type="button"
                                                                                onClick={() => toggleFeature(feature.id)}
                                                                                className={`flex items-center justify-between gap-2 p-3 min-h-[48px] rounded-xl border text-left transition-colors ${
                                                                                    isEnabled
                                                                                        ? 'bg-white border-blue-600 ring-1 ring-blue-600 text-gray-900'
                                                                                        : 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-white'
                                                                                }`}
                                                                            >
                                                                                <span className="text-xs sm:text-sm font-semibold leading-snug">
                                                                                    {feature.display_name}
                                                                                </span>
                                                                                <SolidSwitch checked={isEnabled} />
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            ) : (
                                                                <p className="text-xs text-gray-500">
                                                                    Belum ada menu / fitur untuk kategori {groupName}.
                                                                </p>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {/* TAB 4: PREFERENSI TAMPILAN */}
                                    {activeFormTab === 'tampilan' && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                                            {/* Navigasi Bawah Mobile */}
                                            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                                                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-200">
                                                    <div>
                                                        <h5 className="font-bold text-sm text-gray-900">Navigasi Bawah (Mobile)</h5>
                                                        <p className="text-xs text-gray-600">Pilih maksimal 4 pintasan menu bawah.</p>
                                                    </div>
                                                    <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold tabular-nums shrink-0">
                                                        {bottomNavCount} / 4
                                                    </span>
                                                </div>
                                                <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
                                                    {MENU_PREFERENCE_OPTIONS.map((opt) => {
                                                        const isChecked =
                                                            data.preferences?.bottom_nav?.includes(opt.key) ||
                                                            (opt.key === 'Dashboard' && data.preferences?.bottom_nav?.includes('dashboard')) ||
                                                            (opt.key === 'Ambil Absensi' && data.preferences?.bottom_nav?.includes('absensi')) ||
                                                            (opt.key === 'Form Marketing' && data.preferences?.bottom_nav?.includes('marketing')) ||
                                                            (opt.key === 'Izin/Sakit' && data.preferences?.bottom_nav?.includes('izin'));

                                                        const isDisabled = !isChecked && bottomNavCount >= 4;

                                                        return (
                                                            <label
                                                                key={opt.key}
                                                                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-colors ${
                                                                    isChecked
                                                                        ? 'bg-white border-blue-600 text-gray-900 font-semibold'
                                                                        : isDisabled
                                                                            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                                                                            : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100 cursor-pointer'
                                                                }`}
                                                            >
                                                                <input
                                                                    type="checkbox"
                                                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-600 w-4 h-4"
                                                                    checked={isChecked}
                                                                    disabled={isDisabled}
                                                                    onChange={(e) => {
                                                                        const current = data.preferences?.bottom_nav || [];
                                                                        const currentClean = current.filter(
                                                                            (k) =>
                                                                                !['dashboard', 'absensi', 'marketing', 'izin'].includes(k) ||
                                                                                (k === 'dashboard' && opt.key !== 'Dashboard') ||
                                                                                (k === 'absensi' && opt.key !== 'Ambil Absensi') ||
                                                                                (k === 'marketing' && opt.key !== 'Form Marketing') ||
                                                                                (k === 'izin' && opt.key !== 'Izin/Sakit')
                                                                        );
                                                                        const updated = e.target.checked
                                                                            ? [...currentClean, opt.key]
                                                                            : currentClean.filter((k) => k !== opt.key);
                                                                        setData('preferences', { ...data.preferences, bottom_nav: updated });
                                                                    }}
                                                                />
                                                                <span className="text-sm">{opt.label}</span>
                                                            </label>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Widget Dashboard */}
                                            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                                                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-200">
                                                    <div>
                                                        <h5 className="font-bold text-sm text-gray-900">Widget Dashboard</h5>
                                                        <p className="text-xs text-gray-600">Pilih maksimal 10 widget pada halaman utama.</p>
                                                    </div>
                                                    <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold tabular-nums shrink-0">
                                                        {dashboardWidgetCount} / 10
                                                    </span>
                                                </div>
                                                <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
                                                    {MENU_PREFERENCE_OPTIONS.map((opt) => {
                                                        const isChecked =
                                                            data.preferences?.dashboard?.includes(opt.key) ||
                                                            (opt.key === 'Ambil Absensi' && data.preferences?.dashboard?.includes('attendance')) ||
                                                            (opt.key === 'Form Marketing' && data.preferences?.dashboard?.includes('marketing')) ||
                                                            (opt.key === 'Form UC' && data.preferences?.dashboard?.includes('uc')) ||
                                                            (opt.key === 'Input BHP' && data.preferences?.dashboard?.includes('bhp'));

                                                        const isDisabled = !isChecked && dashboardWidgetCount >= 10;

                                                        return (
                                                            <label
                                                                key={opt.key}
                                                                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-colors ${
                                                                    isChecked
                                                                        ? 'bg-white border-blue-600 text-gray-900 font-semibold'
                                                                        : isDisabled
                                                                            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                                                                            : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100 cursor-pointer'
                                                                }`}
                                                            >
                                                                <input
                                                                    type="checkbox"
                                                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-600 w-4 h-4"
                                                                    checked={isChecked}
                                                                    disabled={isDisabled}
                                                                    onChange={(e) => {
                                                                        const current = data.preferences?.dashboard || [];
                                                                        const currentClean = current.filter(
                                                                            (k) =>
                                                                                !['attendance', 'marketing', 'uc', 'bhp'].includes(k) ||
                                                                                (k === 'attendance' && opt.key !== 'Ambil Absensi') ||
                                                                                (k === 'marketing' && opt.key !== 'Form Marketing') ||
                                                                                (k === 'uc' && opt.key !== 'Form UC') ||
                                                                                (k === 'bhp' && opt.key !== 'Input BHP')
                                                                        );
                                                                        const updated = e.target.checked
                                                                            ? [...currentClean, opt.key]
                                                                            : currentClean.filter((k) => k !== opt.key);
                                                                        setData('preferences', { ...data.preferences, dashboard: updated });
                                                                    }}
                                                                />
                                                                <span className="text-sm">{opt.label}</span>
                                                            </label>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Sticky Modal Footer */}
                                <div className="px-4 sm:px-6 py-3.5 border-t border-gray-200 bg-gray-100 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
                                    <span className="text-xs text-gray-600 hidden sm:inline">
                                        Semua perubahan di seluruh tab akan tersimpan bersamaan saat menekan Simpan.
                                    </span>
                                    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                                        <SecondaryButton
                                            type="button"
                                            onClick={() => setIsModalOpen(false)}
                                            className="w-full sm:w-auto justify-center min-h-[44px] rounded-xl px-5"
                                        >
                                            Batal
                                        </SecondaryButton>
                                        <PrimaryButton
                                            disabled={processing}
                                            className="w-full sm:w-auto justify-center min-h-[44px] rounded-xl px-6"
                                        >
                                            {processing ? 'Menyimpan...' : 'Simpan'}
                                        </PrimaryButton>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}

                {/* MODAL PREVIEW DETAIL KARYAWAN (SOLID, RESPONSIVE) */}
                {isPreviewModalOpen && previewUser && typeof document !== 'undefined' && createPortal(
                    <div
                        className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-gray-900/35 backdrop-blur-sm p-0 sm:p-4"
                        onClick={(e) => {
                            if (e.target === e.currentTarget) setIsPreviewModalOpen(false);
                        }}
                        role="dialog"
                        aria-modal="true"
                        aria-label={`Detail Karyawan ${previewUser.name}`}
                    >
                        <div
                            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-4xl w-full max-h-[92dvh] flex flex-col shadow-2xl border border-gray-200 overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-gray-200 bg-white shrink-0">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shrink-0">
                                        {(previewUser.name || '?').charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="text-base sm:text-lg font-bold text-gray-900 truncate">
                                            {previewUser.name}
                                        </h3>
                                        <p className="text-xs text-gray-600 truncate">{previewUser.email}</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsPreviewModalOpen(false)}
                                    aria-label="Tutup detail"
                                    className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors shrink-0"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 custom-scrollbar">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    {/* Kiri: Info Akun & Hak Akses */}
                                    <div className="bg-gray-50 p-4 sm:p-5 rounded-2xl border border-gray-200 space-y-4">
                                        <h4 className="font-bold text-sm text-gray-900 border-b border-gray-200 pb-2 flex items-center gap-2">
                                            <ShieldCheck className="w-4 h-4 text-blue-600" /> Informasi Akun &amp; Akses
                                        </h4>

                                        <div>
                                            <p className="text-xs text-gray-500 font-semibold">Perusahaan (PT) Utama</p>
                                            <p className="font-bold text-sm text-gray-900 mt-0.5">
                                                {previewUser.company?.name || '-'}
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-xs text-gray-500 font-semibold mb-1.5">
                                                Akses Data PT yang Diizinkan
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {(() => {
                                                    if (isSuperAdminRole(previewUser)) {
                                                        return (
                                                            <span className="text-xs bg-emerald-600 text-white font-bold px-2.5 py-1 rounded-lg">
                                                                Semua PT (Akses Penuh Superadmin)
                                                            </span>
                                                        );
                                                    }
                                                    if (Array.isArray(previewUser.allowed_companies)) {
                                                        if (previewUser.allowed_companies.length === 0) {
                                                            return (
                                                                <span className="text-xs bg-rose-600 text-white font-bold px-2.5 py-1 rounded-lg">
                                                                    Tidak ada PT aktif (Semua saklar nonaktif)
                                                                </span>
                                                            );
                                                        }
                                                        const matchedComps = companies.filter((c) =>
                                                            previewUser.allowed_companies.map(Number).includes(Number(c.id))
                                                        );
                                                        if (matchedComps.length > 0) {
                                                            return matchedComps.map((c) => (
                                                                <span
                                                                    key={c.id}
                                                                    className="text-xs bg-blue-600 text-white font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
                                                                >
                                                                    <Building className="w-3 h-3 shrink-0" /> {c.name}
                                                                </span>
                                                            ));
                                                        }
                                                    }
                                                    if (previewUser.company?.name) {
                                                        return (
                                                            <span className="text-xs bg-blue-600 text-white font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1">
                                                                <Building className="w-3 h-3 shrink-0" /> {previewUser.company.name}
                                                            </span>
                                                        );
                                                    }
                                                    return (
                                                        <span className="text-xs bg-gray-700 text-white font-bold px-2.5 py-1 rounded-lg">
                                                            Semua PT (Default)
                                                        </span>
                                                    );
                                                })()}
                                            </div>
                                        </div>

                                        <div>
                                            <p className="text-xs text-gray-500 font-semibold">Role Sistem</p>
                                            <span className="inline-block bg-indigo-600 text-white text-xs font-bold px-2.5 py-1 rounded-lg mt-1">
                                                {previewUser.roles && previewUser.roles.length > 0 ? previewUser.roles[0].name : '-'}
                                            </span>
                                        </div>

                                        {!isSuperAdminRole(previewUser) && (
                                            <>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">Jabatan &amp; Divisi</p>
                                                    <p className="font-bold text-sm text-gray-900 mt-0.5">
                                                        {previewUser.position?.name || '-'} / {previewUser.division?.name || '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">Area Marketing</p>
                                                    <div className="flex flex-wrap gap-1.5 mt-1">
                                                        {previewUser.marketing_areas && previewUser.marketing_areas.length > 0 ? (
                                                            previewUser.marketing_areas.map((area) => (
                                                                <span
                                                                    key={area.id}
                                                                    className="text-xs bg-white text-gray-800 font-medium px-2.5 py-1 rounded-lg border border-gray-300"
                                                                >
                                                                    {area.name}
                                                                </span>
                                                            ))
                                                        ) : (
                                                            <span className="text-sm text-gray-500">-</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        <div className="pt-3 border-t border-gray-200">
                                            <p className="text-xs text-gray-500 font-semibold mb-1.5">Saklar Unduh PDF</p>
                                            <span
                                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold ${
                                                    isUserPdfEnabled(previewUser.id)
                                                        ? 'bg-emerald-600 text-white'
                                                        : 'bg-rose-600 text-white'
                                                }`}
                                            >
                                                <FileText className="w-3.5 h-3.5" />
                                                {isUserPdfEnabled(previewUser.id)
                                                    ? 'Aktif (Diizinkan Unduh PDF)'
                                                    : 'Nonaktif (Dilarang Unduh PDF)'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Kanan: Data Pribadi & Kepegawaian */}
                                    <div className="space-y-4">
                                        <div className="bg-gray-50 p-4 sm:p-5 rounded-2xl border border-gray-200">
                                            <h4 className="font-bold text-sm text-gray-900 border-b border-gray-200 pb-2 mb-3.5 flex items-center gap-2">
                                                <User className="w-4 h-4 text-blue-600" /> Data Pribadi
                                            </h4>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">NIK (KTP)</p>
                                                    <p className="font-bold text-gray-900 tabular-nums break-words">
                                                        {previewUser.nik || '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">No. HP / WhatsApp</p>
                                                    <p className="font-bold text-gray-900 tabular-nums break-words">
                                                        {previewUser.phone || '-'}
                                                    </p>
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <p className="text-xs text-gray-500 font-semibold">Alamat Domisili</p>
                                                    <p className="font-bold text-gray-900 break-words">
                                                        {previewUser.address || '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">Pendidikan Terakhir</p>
                                                    <p className="font-bold text-gray-900 break-words">
                                                        {previewUser.education || '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">Kontak Darurat</p>
                                                    <p className="font-bold text-gray-900 break-words">
                                                        {previewUser.emergency_contact || '-'}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-gray-50 p-4 sm:p-5 rounded-2xl border border-gray-200">
                                            <h4 className="font-bold text-sm text-gray-900 border-b border-gray-200 pb-2 mb-3.5 flex items-center gap-2">
                                                <Briefcase className="w-4 h-4 text-blue-600" /> Kepegawaian &amp; Finansial
                                            </h4>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">No. Karyawan</p>
                                                    <p className="font-bold text-gray-900 tabular-nums">
                                                        {previewUser.employee_id || '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">Tanggal Masuk</p>
                                                    <p className="font-bold text-gray-900 tabular-nums">
                                                        {previewUser.start_date || '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">Status Karyawan</p>
                                                    <p className="font-bold text-gray-900">
                                                        {previewUser.employment_status || '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">Hari Kerja / Minggu</p>
                                                    <p className="font-bold text-gray-900">
                                                        {previewUser.work_days_per_week || 6} Hari
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">Gaji Pokok</p>
                                                    <p className="font-bold text-gray-900 tabular-nums">
                                                        {previewUser.salary
                                                            ? `Rp ${new Intl.NumberFormat('id-ID').format(previewUser.salary)}`
                                                            : '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">Operasional</p>
                                                    <p className="font-bold text-gray-900 tabular-nums">
                                                        {previewUser.operational_allowance
                                                            ? `Rp ${new Intl.NumberFormat('id-ID').format(previewUser.operational_allowance)}`
                                                            : '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">BPJS Kesehatan</p>
                                                    <p className="font-bold text-gray-900 tabular-nums break-words">
                                                        {previewUser.bpjs_kesehatan || '-'}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500 font-semibold">BPJS Ketenagakerjaan</p>
                                                    <p className="font-bold text-gray-900 tabular-nums break-words">
                                                        {previewUser.bpjs_ketenagakerjaan || '-'}
                                                    </p>
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <p className="text-xs text-gray-500 font-semibold">Nomor Rekening</p>
                                                    <p className="font-bold text-gray-900 tabular-nums break-words">
                                                        {previewUser.bank_account_number
                                                            ? `${previewUser.bank_account_number} (${previewUser.bank_name || 'Bank'})`
                                                            : '-'}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Preview Footer */}
                            <div className="px-4 sm:px-6 py-3.5 border-t border-gray-200 bg-gray-100 flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setIsPreviewModalOpen(false)}
                                    className="px-4 py-2.5 min-h-[42px] bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl text-xs sm:text-sm font-bold transition-colors"
                                >
                                    Tutup
                                </button>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const u = previewUser;
                                            setIsPreviewModalOpen(false);
                                            openBarcodeModal(u);
                                        }}
                                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors"
                                    >
                                        <QrCode className="w-4 h-4" /> Unduh Barcode
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const u = previewUser;
                                            setIsPreviewModalOpen(false);
                                            openEditModal(u);
                                        }}
                                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors"
                                    >
                                        <Edit className="w-4 h-4" /> Edit Pengguna
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

                {/* MODAL BARCODE (SOLID, RESPONSIVE) */}
                {barcodeModalOpen && barcodeUser && typeof document !== 'undefined' && createPortal(
                    <div
                        className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-gray-900/35 backdrop-blur-sm p-0 sm:p-4"
                        onClick={(e) => {
                            if (e.target === e.currentTarget) setBarcodeModalOpen(false);
                        }}
                        role="dialog"
                        aria-modal="true"
                        aria-label={`Unduh Barcode ${barcodeUser.name}`}
                    >
                        <div
                            className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-gray-200 w-full sm:max-w-sm overflow-hidden flex flex-col max-h-[90dvh]"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="px-5 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-100 shrink-0">
                                <div className="min-w-0">
                                    <h3 className="text-base font-bold text-gray-900">Unduh Barcode</h3>
                                    <p className="text-xs text-gray-600 truncate">{barcodeUser.name}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setBarcodeModalOpen(false)}
                                    aria-label="Tutup barcode"
                                    className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] p-2 bg-white hover:bg-gray-200 text-gray-700 rounded-xl border border-gray-200 transition-colors shrink-0"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="p-5 sm:p-6 overflow-y-auto flex flex-col items-center">
                                <div className="bg-gray-100 p-4 rounded-2xl mb-5 border border-gray-200">
                                    <img
                                        src={`/users/${barcodeUser.id}/download-barcode?format=svg`}
                                        alt="QR Code"
                                        className="w-48 h-48 mx-auto bg-white p-2 rounded-xl"
                                    />
                                </div>

                                <p className="text-xs sm:text-sm text-gray-600 text-center mb-5">
                                    Pilih format file untuk mengunduh QR Code Tanda Tangan Digital:
                                </p>

                                <div className="grid grid-cols-1 gap-2.5 w-full">
                                    <button
                                        type="button"
                                        onClick={() => downloadImage('svg')}
                                        className="flex items-center justify-center gap-2 w-full py-2.5 min-h-[44px] px-4 bg-gray-900 text-white hover:bg-gray-800 rounded-xl text-sm font-bold transition-colors"
                                    >
                                        Unduh format SVG
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => downloadImage('png')}
                                        className="flex items-center justify-center gap-2 w-full py-2.5 min-h-[44px] px-4 bg-blue-600 text-white hover:bg-blue-700 rounded-xl text-sm font-bold transition-colors"
                                    >
                                        Unduh format PNG
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => downloadImage('jpg')}
                                        className="flex items-center justify-center gap-2 w-full py-2.5 min-h-[44px] px-4 bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl text-sm font-bold transition-colors"
                                    >
                                        Unduh format JPG
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
            </div>
        </AuthenticatedLayout>
    );
}
