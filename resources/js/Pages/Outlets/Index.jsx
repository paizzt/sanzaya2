import ExportDropdown from '@/Components/ExportDropdown';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, usePage, router } from '@inertiajs/react';
import { Store, Plus, Edit, Trash2, X, MapPin, Phone, User as UserIcon, Briefcase, Search, GitMerge, RotateCcw } from 'lucide-react';
import Swal from 'sweetalert2';
import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import CustomSelect from '@/Components/CustomSelect';
import ClientPagination from '@/Components/ClientPagination';
import useEscapeKey from '@/Hooks/useEscapeKey';

export default function Index({ outlets, areas = [], areaProvinces = [] }) {
    const { flash } = usePage().props;
    const [isModalOpen, setIsModalOpen] = useState(false);
    useEscapeKey(isModalOpen, () => setIsModalOpen(false));
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingOutlet, setEditingOutlet] = useState(null);
    const [selectedIds, setSelectedIds] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterProvince, setFilterProvince] = useState('');
    const [filterCity, setFilterCity] = useState('');
    const [filterPareto, setFilterPareto] = useState(false);
    const [selectedProvince, setSelectedProvince] = useState('');
    const [clientErrors, setClientErrors] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50;

    useEffect(() => {
        if (!isModalOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, [isModalOpen]);

    const areaLookup = useMemo(() => {
        const byId = new Map();
        const byName = new Map();
        (areas || []).forEach((area) => {
            byId.set(String(area.id), area);
            if (area.name) {
                byName.set(String(area.name).trim().toUpperCase(), area);
            }
        });
        return { byId, byName };
    }, [areas]);

    const orderedProvinces = useMemo(() => {
        const set = new Set(areaProvinces || []);
        (areas || []).forEach((area) => {
            if (area.province && area.province !== 'LAINNYA') {
                set.add(area.province);
            }
        });
        const list = Array.from(set);
        if ((areas || []).some((area) => area.province === 'LAINNYA')) {
            list.push('LAINNYA');
        }
        return list;
    }, [areas, areaProvinces]);

    const resolveOutletArea = (outlet) => {
        if (!outlet) return null;
        if (outlet.marketing_area_id && areaLookup.byId.has(String(outlet.marketing_area_id))) {
            return areaLookup.byId.get(String(outlet.marketing_area_id));
        }
        const cityKey = String(outlet.city || outlet.marketing_area?.name || '').trim().toUpperCase();
        if (cityKey && areaLookup.byName.has(cityKey)) {
            return areaLookup.byName.get(cityKey);
        }
        return null;
    };

    const resolveOutletProvince = (outlet) => {
        const matched = resolveOutletArea(outlet);
        if (matched?.province) return matched.province;
        if (outlet?.marketing_area?.province) return outlet.marketing_area.province;
        return '';
    };

    const modalAreaOptions = useMemo(() => {
        if (!selectedProvince) return [];
        return (areas || [])
            .filter((area) => (area.province || 'LAINNYA') === selectedProvince)
            .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    }, [areas, selectedProvince]);

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredOutlets.map(o => o.id));
        } else {
            setSelectedIds([]);
        }
    };

    const handleSelectOne = (id) => {
        if (selectedIds.includes(id)) {
            setSelectedIds(selectedIds.filter(selectedId => selectedId !== id));
        } else {
            setSelectedIds([...selectedIds, id]);
        }
    };

    const handleBulkDelete = () => {
        Swal.fire({
            title: 'Hapus Outlet Terpilih?',
            text: `Anda akan menghapus ${selectedIds.length} outlet secara permanen!`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#9ca3af',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' }
        }).then((result) => {
            if (result.isConfirmed) {
                router.post(route('outlets.bulkDestroy'), {
                    ids: selectedIds
                }, {
                    preserveScroll: true,
                    onSuccess: () => {
                        setSelectedIds([]);
                    }
                });
            }
        });
    };

    const handleDeleteMapping = (mappingId, rawName) => {
        Swal.fire({
            title: 'Hapus Pemetaan?',
            text: `Typo "${rawName}" akan dihapus dari outlet ini.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#9ca3af',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' }
        }).then((result) => {
            if (result.isConfirmed) {
                router.delete(route('outlet-mappings.destroy', mappingId), {
                    preserveScroll: true,
                    onSuccess: () => {
                        setEditingOutlet(prev => ({
                            ...prev,
                            mappings: prev.mappings.filter(m => m.id !== mappingId)
                        }));
                        Swal.fire({
                            title: 'Berhasil!',
                            text: 'Pemetaan dihapus',
                            icon: 'success',
                            timer: 1500,
                            showConfirmButton: false,
                            toast: true,
                            position: 'top-end'
                        });
                    }
                });
            }
        });
    };

    const { data, setData, post, put, delete: destroy, processing, errors, reset, clearErrors } = useForm({
        name: '',
        type: '',
        marketing_area_id: '',
        pic_name: '',
        pic_position: '',
        phone: '',
        coordinates: '',
        is_pareto: false,
    });

    useEffect(() => {
        if (flash?.success) {
            Swal.fire({ title: 'Berhasil!', text: flash.success, icon: 'success', customClass: { popup: 'rounded-2xl' } });
            setIsModalOpen(false);
            setClientErrors({});
            reset();
        }
        if (flash?.error) {
            Swal.fire({ title: 'Gagal!', text: flash.error, icon: 'error', customClass: { popup: 'rounded-2xl' } });
        }
    }, [flash]);

    const openCreateModal = () => {
        setIsEditMode(false);
        setEditingOutlet(null);
        setSelectedProvince('');
        setClientErrors({});
        clearErrors();
        reset();
        setIsModalOpen(true);
    };

    const openEditModal = (outlet) => {
        setIsEditMode(true);
        setEditingOutlet(outlet);
        const resolvedArea = resolveOutletArea(outlet);
        const resolvedProv = resolvedArea?.province || outlet.marketing_area?.province || '';
        setSelectedProvince(resolvedProv);
        setClientErrors({});
        clearErrors();
        setData({
            name: (outlet.name || '').toUpperCase(),
            type: outlet.type || '',
            marketing_area_id: resolvedArea ? resolvedArea.id : (outlet.marketing_area_id || ''),
            pic_name: outlet.pic_name || '',
            pic_position: outlet.pic_position || '',
            phone: outlet.phone || '',
            coordinates: outlet.coordinates || '',
            is_pareto: !!outlet.is_pareto,
        });
        setIsModalOpen(true);
    };

    const handleModalProvinceChange = (province) => {
        setSelectedProvince(province);
        setClientErrors((prev) => ({ ...prev, province: undefined, marketing_area_id: undefined }));
        if (!province) {
            setData('marketing_area_id', '');
            return;
        }
        const currentArea = areaLookup.byId.get(String(data.marketing_area_id));
        if (!currentArea || (currentArea.province || 'LAINNYA') !== province) {
            setData('marketing_area_id', '');
        }
    };

    const handleFilterProvinceChange = (province) => {
        setFilterProvince(province);
        if (province && filterCity) {
            const matchedArea = areaLookup.byName.get(filterCity);
            if (!matchedArea || (matchedArea.province || 'LAINNYA') !== province) {
                setFilterCity('');
            }
        }
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Hapus Outlet?',
            text: "Data outlet ini akan dihapus secara permanen!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#9ca3af',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' }
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('outlets.destroy', id), { preserveScroll: true });
            }
        });
    };

    const submitForm = (e) => {
        e.preventDefault();
        const nextErrors = {};
        if (!String(data.name || '').trim()) {
            nextErrors.name = 'Nama outlet wajib diisi.';
        }
        if (!data.type) {
            nextErrors.type = 'Jenis outlet wajib dipilih.';
        }
        if (!selectedProvince) {
            nextErrors.province = 'Provinsi wajib dipilih terlebih dahulu.';
        }
        if (!data.marketing_area_id) {
            nextErrors.marketing_area_id = 'Kota / Kabupaten wajib dipilih.';
        }
        if (Object.keys(nextErrors).length > 0) {
            setClientErrors(nextErrors);
            return;
        }
        setClientErrors({});
        if (isEditMode) {
            put(route('outlets.update', editingOutlet.id), { preserveScroll: true });
        } else {
            post(route('outlets.store'), { preserveScroll: true });
        }
    };

    const cities = useMemo(() => {
        if (filterProvince) {
            return (areas || [])
                .filter((area) => (area.province || 'LAINNYA') === filterProvince)
                .map((area) => String(area.name).trim().toUpperCase())
                .sort();
        }
        return [...new Set(outlets.map(o => (o.city || o.marketing_area?.name || '').trim().toUpperCase()).filter(Boolean))].sort();
    }, [outlets, areas, filterProvince]);

    const filteredOutlets = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return outlets.filter((outlet) => {
            const outletCity = (outlet.city || outlet.marketing_area?.name || '').trim();
            const outletProvince = resolveOutletProvince(outlet);
            const matchSearch = !q
                || (outlet.name || '').toLowerCase().includes(q)
                || outletCity.toLowerCase().includes(q)
                || outletProvince.toLowerCase().includes(q)
                || (outlet.pic_name || '').toLowerCase().includes(q)
                || (outlet.phone || '').toLowerCase().includes(q);
            const matchType = !filterType
                ? true
                : filterType === 'LAINNYA'
                    ? !['RS', 'DINKES', 'KLINIK', 'APOTEK'].includes(outlet.type)
                    : outlet.type === filterType;
            const matchProvince = filterProvince ? outletProvince === filterProvince : true;
            const matchCity = filterCity ? outletCity.toUpperCase() === filterCity : true;
            const matchPareto = filterPareto ? !!outlet.is_pareto : true;
            return matchSearch && matchType && matchProvince && matchCity && matchPareto;
        });
    }, [outlets, searchTerm, filterType, filterProvince, filterCity, filterPareto, areaLookup]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, filterType, filterProvince, filterCity, filterPareto]);

    const currentOutlets = filteredOutlets.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const totalOutlet = outlets.length;
    const totalRS = outlets.filter(o => o.type === 'RS').length;
    const totalDinkes = outlets.filter(o => o.type === 'DINKES').length;
    const totalKlinik = outlets.filter(o => o.type === 'KLINIK').length;
    const totalApotek = outlets.filter(o => o.type === 'APOTEK').length;
    const totalLainnya = outlets.filter(o => !['RS', 'DINKES', 'KLINIK', 'APOTEK'].includes(o.type)).length;
    const totalPareto = outlets.filter(o => o.is_pareto).length;

    const hasActiveFilters = Boolean(searchTerm.trim() || filterType || filterProvince || filterCity || filterPareto);

    const exportQueryString = useMemo(() => {
        const params = new URLSearchParams();
        if (searchTerm.trim()) params.set('search', searchTerm.trim());
        if (filterProvince) params.set('province', filterProvince);
        if (filterCity) params.set('city', filterCity);
        if (filterType) params.set('type', filterType);
        if (filterPareto) params.set('pareto', '1');
        return params.toString();
    }, [searchTerm, filterProvince, filterCity, filterType, filterPareto]);

    const pdfRoute = exportQueryString
        ? `${route('outlets.export.pdf')}?${exportQueryString}`
        : route('outlets.export.pdf');
    const excelRoute = exportQueryString
        ? `${route('outlets.export.excel')}?${exportQueryString}`
        : route('outlets.export.excel');

    const resetFilters = () => {
        setSearchTerm('');
        setFilterType('');
        setFilterProvince('');
        setFilterCity('');
        setFilterPareto(false);
    };

    const getTypeBadgeClass = (type) => {
        switch (type) {
            case 'RS':
                return 'bg-blue-50 text-blue-700 border-blue-200';
            case 'DINKES':
                return 'bg-emerald-50 text-emerald-700 border-emerald-200';
            case 'KLINIK':
                return 'bg-violet-50 text-violet-700 border-violet-200';
            case 'APOTEK':
                return 'bg-cyan-50 text-cyan-700 border-cyan-200';
            default:
                return 'bg-slate-100 text-slate-700 border-slate-200';
        }
    };

    const categoryTabs = [
        { key: 'ALL', label: 'Semua', count: totalOutlet, active: !filterType && !filterPareto, onClick: () => { setFilterType(''); setFilterPareto(false); } },
        { key: 'RS', label: 'Rumah Sakit', count: totalRS, active: filterType === 'RS' && !filterPareto, onClick: () => { setFilterType(filterType === 'RS' ? '' : 'RS'); setFilterPareto(false); } },
        { key: 'DINKES', label: 'Dinas Kesehatan', count: totalDinkes, active: filterType === 'DINKES' && !filterPareto, onClick: () => { setFilterType(filterType === 'DINKES' ? '' : 'DINKES'); setFilterPareto(false); } },
        { key: 'KLINIK', label: 'Klinik', count: totalKlinik, active: filterType === 'KLINIK' && !filterPareto, onClick: () => { setFilterType(filterType === 'KLINIK' ? '' : 'KLINIK'); setFilterPareto(false); } },
        ...(totalApotek > 0 ? [{ key: 'APOTEK', label: 'Apotek', count: totalApotek, active: filterType === 'APOTEK' && !filterPareto, onClick: () => { setFilterType(filterType === 'APOTEK' ? '' : 'APOTEK'); setFilterPareto(false); } }] : []),
        ...(totalLainnya > 0 ? [{ key: 'LAINNYA', label: 'Lainnya', count: totalLainnya, active: filterType === 'LAINNYA' && !filterPareto, onClick: () => { setFilterType(filterType === 'LAINNYA' ? '' : 'LAINNYA'); setFilterPareto(false); } }] : []),
        { key: 'PARETO', label: 'Pareto', count: totalPareto, active: filterPareto, isPareto: true, onClick: () => { setFilterPareto(!filterPareto); setFilterType(''); } },
    ];

    const allFilteredSelected = filteredOutlets.length > 0 && selectedIds.length === filteredOutlets.length;

    return (
        <AuthenticatedLayout
            user={usePage().props.auth.user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">Data Outlet</h2>}
        >
            <Head title="Data Outlet" />

            <div className="pb-6 pt-0 space-y-4">
                {/* Header & Action Bar */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                            <Store className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                                Daftar Outlet
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
                                {hasActiveFilters
                                    ? `Menampilkan ${filteredOutlets.length} dari ${totalOutlet} outlet`
                                    : `${totalOutlet} outlet terdaftar`}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                        <ExportDropdown
                            pdfRoute={pdfRoute}
                            excelRoute={excelRoute}
                            className="min-h-[42px] px-3.5 text-sm"
                        />
                        <button
                            type="button"
                            onClick={() => router.get(route('outlet-mappings.index'))}
                            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-sm font-semibold transition-colors shadow-sm cursor-pointer"
                        >
                            <GitMerge className="w-4 h-4 text-slate-600" />
                            <span>Pemetaan</span>
                        </button>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-sm font-semibold transition-colors shadow-sm cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Outlet</span>
                        </button>
                    </div>
                </div>

                {/* Unified Filter + Data Card */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    {/* Category Tabs & Filters */}
                    <div className="p-3.5 sm:p-5 border-b border-slate-200 space-y-3.5">
                        {/* Category Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter jenis outlet">
                            {categoryTabs.map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab.active}
                                    onClick={tab.onClick}
                                    className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer tabular-nums ${tab.active
                                            ? tab.isPareto
                                                ? 'bg-amber-500 text-white shadow-sm'
                                                : 'bg-blue-600 text-white shadow-sm'
                                            : tab.isPareto
                                                ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                >
                                    <span>{tab.label}</span>
                                    <span className={`text-xs font-bold ${tab.active ? 'text-white/90' : tab.isPareto ? 'text-amber-700' : 'text-slate-500'}`}>
                                        ({tab.count})
                                    </span>
                                </button>
                            ))}
                        </div>

                        {/* Search + Provinsi + Kota/Kabupaten */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                            <div className={`relative ${hasActiveFilters ? 'sm:col-span-2 lg:col-span-5' : 'sm:col-span-2 lg:col-span-6'}`}>
                                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Cari nama outlet, kota, provinsi, atau PIC..."
                                    aria-label="Cari outlet"
                                    className="w-full min-h-[42px] pl-10 pr-9 py-2 border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 transition-colors"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchTerm('')}
                                        aria-label="Hapus pencarian"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                )}
                            </div>

                            <div className="lg:col-span-3">
                                <CustomSelect
                                    value={filterProvince}
                                    onChange={handleFilterProvinceChange}
                                    placeholder="Semua Provinsi"
                                    options={[
                                        { value: '', label: 'Semua Provinsi' },
                                        ...orderedProvinces.map((p) => ({ value: p, label: p })),
                                    ]}
                                />
                            </div>

                            <div className="lg:col-span-3">
                                <CustomSelect
                                    value={filterCity}
                                    onChange={setFilterCity}
                                    placeholder={filterProvince ? 'Semua Kota / Kab' : 'Semua Kota'}
                                    options={[
                                        { value: '', label: filterProvince ? 'Semua Kota / Kab' : 'Semua Kota' },
                                        ...cities.map((c) => ({ value: c, label: c })),
                                    ]}
                                />
                            </div>

                            {hasActiveFilters && (
                                <div className="sm:col-span-2 lg:col-span-1">
                                    <button
                                        type="button"
                                        onClick={resetFilters}
                                        title="Reset semua filter"
                                        className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span className="lg:hidden">Reset Filter</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Bulk Selection Bar */}
                    {selectedIds.length > 0 && (
                        <div className="px-4 sm:px-5 py-2.5 bg-blue-50 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-semibold text-blue-900 tabular-nums">
                                {selectedIds.length} outlet dipilih
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                                >
                                    Batalkan
                                </button>
                                <button
                                    type="button"
                                    onClick={handleBulkDelete}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Hapus Terpilih
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="pl-5 pr-2 py-3.5 w-11 text-center">
                                        <input
                                            type="checkbox"
                                            aria-label="Pilih semua outlet"
                                            onChange={handleSelectAll}
                                            checked={allFilteredSelected}
                                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                        />
                                    </th>
                                    <th className="px-4 py-3.5">Nama Outlet</th>
                                    <th className="px-4 py-3.5 w-32">Jenis</th>
                                    <th className="px-4 py-3.5 w-56">Wilayah</th>
                                    <th className="px-4 py-3.5 w-56">Kontak PIC</th>
                                    <th className="pl-4 pr-5 py-3.5 w-28 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {currentOutlets.map((outlet) => {
                                    const prov = resolveOutletProvince(outlet);
                                    const cityLabel = outlet.city || outlet.marketing_area?.name || '';
                                    return (
                                        <tr key={outlet.id} className="bg-white hover:bg-slate-50/80 transition-colors">
                                            <td className="pl-5 pr-2 py-3.5 text-center align-middle">
                                                <input
                                                    type="checkbox"
                                                    aria-label={`Pilih ${outlet.name}`}
                                                    checked={selectedIds.includes(outlet.id)}
                                                    onChange={() => handleSelectOne(outlet.id)}
                                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                />
                                            </td>
                                            <td className="px-4 py-3.5 align-middle">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-semibold text-slate-900 uppercase leading-snug">
                                                        {outlet.name}
                                                    </span>
                                                    {outlet.is_pareto ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold uppercase tracking-wide">
                                                            Pareto
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 align-middle">
                                                {outlet.type ? (
                                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${getTypeBadgeClass(outlet.type)}`}>
                                                        {outlet.type}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400 text-xs">-</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 align-middle">
                                                {cityLabel ? (
                                                    <div className="flex items-start gap-1.5">
                                                        <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                                                        <div className="leading-tight min-w-0">
                                                            <div className="font-medium text-slate-800 text-xs sm:text-sm truncate">
                                                                {cityLabel}
                                                            </div>
                                                            {prov && (
                                                                <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                                                    {prov}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400 text-xs">-</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 align-middle">
                                                {outlet.pic_name || outlet.phone ? (
                                                    <div className="space-y-0.5 text-xs">
                                                        {outlet.pic_name && (
                                                            <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                                                                <UserIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                                <span className="truncate">{outlet.pic_name}</span>
                                                            </div>
                                                        )}
                                                        {outlet.pic_position && (
                                                            <div className="text-slate-500 flex items-center gap-1.5">
                                                                <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                                <span className="truncate">{outlet.pic_position}</span>
                                                            </div>
                                                        )}
                                                        {outlet.phone && (
                                                            <div className="text-blue-600 font-medium flex items-center gap-1.5">
                                                                <Phone className="w-3.5 h-3.5 shrink-0" />
                                                                <span className="tabular-nums">{outlet.phone}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400 text-xs">-</span>
                                                )}
                                            </td>
                                            <td className="pl-4 pr-5 py-3.5 text-right align-middle">
                                                <div className="inline-flex items-center justify-end gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(outlet)}
                                                        aria-label={`Edit ${outlet.name}`}
                                                        title="Edit Outlet"
                                                        className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(outlet.id)}
                                                        aria-label={`Hapus ${outlet.name}`}
                                                        title="Hapus Outlet"
                                                        className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Stacked List (Zero Horizontal Scroll) */}
                    <div className="md:hidden divide-y divide-slate-100">
                        {currentOutlets.length > 0 && (
                            <div className="px-4 py-2.5 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        onChange={handleSelectAll}
                                        checked={allFilteredSelected}
                                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                                    />
                                    Pilih semua ({filteredOutlets.length})
                                </label>
                                <span className="tabular-nums text-slate-500">
                                    Hal. {currentPage}
                                </span>
                            </div>
                        )}
                        {currentOutlets.map((outlet) => {
                            const prov = resolveOutletProvince(outlet);
                            const cityLabel = outlet.city || outlet.marketing_area?.name || '';
                            return (
                                <div key={outlet.id} className="p-4 space-y-2.5 bg-white">
                                    <div className="flex items-start gap-3">
                                        <input
                                            type="checkbox"
                                            aria-label={`Pilih ${outlet.name}`}
                                            checked={selectedIds.includes(outlet.id)}
                                            onChange={() => handleSelectOne(outlet.id)}
                                            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 shrink-0"
                                        />
                                        <div className="min-w-0 flex-1 space-y-1.5">
                                            <div className="font-bold text-sm text-slate-900 uppercase leading-snug break-words">
                                                {outlet.name}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {outlet.type && (
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getTypeBadgeClass(outlet.type)}`}>
                                                        {outlet.type}
                                                    </span>
                                                )}
                                                {outlet.is_pareto ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-bold uppercase">
                                                        Pareto
                                                    </span>
                                                ) : null}
                                            </div>
                                            {cityLabel && (
                                                <div className="flex items-start gap-1.5 text-xs text-slate-600 pt-0.5">
                                                    <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                                                    <span className="leading-snug">
                                                        <span className="font-medium text-slate-800">{cityLabel}</span>
                                                        {prov ? ` - ${prov}` : ''}
                                                    </span>
                                                </div>
                                            )}
                                            {(outlet.pic_name || outlet.phone) && (
                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 pt-0.5">
                                                    {outlet.pic_name && (
                                                        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                                                            <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                                                            {outlet.pic_name}
                                                            {outlet.pic_position ? ` (${outlet.pic_position})` : ''}
                                                        </span>
                                                    )}
                                                    {outlet.phone && (
                                                        <span className="inline-flex items-center gap-1 text-blue-600 font-medium tabular-nums">
                                                            <Phone className="w-3.5 h-3.5" />
                                                            {outlet.phone}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 pt-1 pl-7">
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(outlet)}
                                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                                        >
                                            <Edit className="w-3.5 h-3.5" />
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(outlet.id)}
                                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition-colors cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            Hapus
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Empty State */}
                    {filteredOutlets.length === 0 && (
                        <div className="px-6 py-12 text-center space-y-3">
                            <p className="text-sm font-semibold text-slate-700">
                                {hasActiveFilters
                                    ? 'Tidak ada outlet yang cocok dengan pencarian atau filter.'
                                    : 'Belum ada data outlet.'}
                            </p>
                            {hasActiveFilters ? (
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                                >
                                    <RotateCcw className="w-4 h-4" />
                                    Reset Filter
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={openCreateModal}
                                    className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                                >
                                    <Plus className="w-4 h-4" />
                                    Tambah Outlet
                                </button>
                            )}
                        </div>
                    )}

                    {/* Pagination */}
                    {filteredOutlets.length > 0 && (
                        <div className="border-t border-slate-100 px-4 sm:px-5 py-3.5 bg-slate-50/50">
                            <ClientPagination
                                total={filteredOutlets.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                            />
                        </div>
                    )}
                </div>

                {/* MODAL FORM */}
                {isModalOpen && typeof document !== 'undefined' && createPortal(
                    <div
                        className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-gray-900/40 backdrop-blur-sm p-0 sm:p-4 animate-backdrop-enter"
                        onClick={(e) => {
                            if (e.target === e.currentTarget) setIsModalOpen(false);
                        }}
                        role="dialog"
                        aria-modal="true"
                        aria-label={isEditMode ? 'Edit Outlet' : 'Tambah Outlet Baru'}
                    >
                        <div
                            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-2xl w-full max-h-[92dvh] sm:max-h-[88dvh] flex flex-col shadow-2xl border border-gray-200 overflow-hidden animate-modal-enter"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Sticky Header */}
                            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-white border-b border-gray-200 shrink-0">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                        {isEditMode ? <Edit className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                                    </div>
                                    <h3 className="text-lg sm:text-xl font-bold text-gray-900 truncate">
                                        {isEditMode ? 'Edit Outlet' : 'Tambah Outlet Baru'}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    aria-label="Tutup form"
                                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] text-gray-500 hover:text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-xl transition-colors shrink-0 cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <form onSubmit={submitForm} className="flex flex-col flex-1 min-h-0">
                                {/* Scrollable Body */}
                                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6 custom-scrollbar">
                                    {/* Informasi Utama */}
                                    <div className="space-y-4">
                                        <h4 className="text-sm font-semibold text-gray-800 border-b border-gray-100 pb-2 flex items-center gap-2">
                                            <Store className="w-4 h-4 text-blue-600" />
                                            Informasi Utama
                                        </h4>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <InputLabel value="Nama Outlet *" />
                                                <TextInput
                                                    className="mt-1 block w-full text-sm min-h-[42px] uppercase"
                                                    placeholder="Contoh: RSUD DAYA MAKASSAR"
                                                    value={data.name}
                                                    onChange={(e) => {
                                                        setData('name', e.target.value.toUpperCase());
                                                        if (clientErrors.name) setClientErrors((prev) => ({ ...prev, name: undefined }));
                                                    }}
                                                    required
                                                />
                                                <InputError message={clientErrors.name || errors.name} className="mt-1" />
                                            </div>

                                            <div>
                                                <InputLabel value="Jenis Outlet *" />
                                                <div className="mt-1">
                                                    <CustomSelect
                                                        value={data.type}
                                                        onChange={(value) => {
                                                            setData('type', value);
                                                            if (clientErrors.type) setClientErrors((prev) => ({ ...prev, type: undefined }));
                                                        }}
                                                        placeholder="-- Pilih Jenis --"
                                                        options={[
                                                            { value: '', label: '-- Pilih Jenis --' },
                                                            { value: 'RS', label: 'Rumah Sakit (RS)' },
                                                            { value: 'DINKES', label: 'Dinas Kesehatan (DINKES)' },
                                                            { value: 'KLINIK', label: 'Klinik' },
                                                            { value: 'APOTEK', label: 'Apotek' },
                                                            { value: 'LAINNYA', label: 'Lainnya' },
                                                        ]}
                                                    />
                                                </div>
                                                <InputError message={clientErrors.type || errors.type} className="mt-1" />
                                            </div>

                                            <div>
                                                <InputLabel value="Provinsi *" />
                                                <div className="mt-1">
                                                    <CustomSelect
                                                        value={selectedProvince}
                                                        onChange={handleModalProvinceChange}
                                                        placeholder="-- Pilih Provinsi --"
                                                        options={[
                                                            { value: '', label: '-- Pilih Provinsi --' },
                                                            ...orderedProvinces.map((prov) => ({ value: prov, label: prov })),
                                                        ]}
                                                        icon={MapPin}
                                                    />
                                                </div>
                                                <InputError message={clientErrors.province} className="mt-1" />
                                            </div>

                                            <div>
                                                <InputLabel value="Kota / Kabupaten *" />
                                                <div className="mt-1">
                                                    <CustomSelect
                                                        value={data.marketing_area_id}
                                                        onChange={(value) => {
                                                            setData('marketing_area_id', value);
                                                            if (clientErrors.marketing_area_id) {
                                                                setClientErrors((prev) => ({ ...prev, marketing_area_id: undefined }));
                                                            }
                                                        }}
                                                        disabled={!selectedProvince}
                                                        placeholder={selectedProvince ? '-- Pilih Kota/Kabupaten --' : 'Pilih provinsi terlebih dahulu'}
                                                        options={
                                                            selectedProvince
                                                                ? [
                                                                    { value: '', label: '-- Pilih Kota/Kabupaten --' },
                                                                    ...modalAreaOptions.map((area) => ({
                                                                        value: area.id,
                                                                        label: String(area.name).toUpperCase(),
                                                                    })),
                                                                ]
                                                                : [{ value: '', label: 'Pilih provinsi terlebih dahulu' }]
                                                        }
                                                        icon={MapPin}
                                                    />
                                                </div>
                                                <InputError message={clientErrors.marketing_area_id || errors.marketing_area_id} className="mt-1" />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Data PIC */}
                                    <div className="space-y-4">
                                        <h4 className="text-sm font-semibold text-gray-800 border-b border-gray-100 pb-2 flex items-center gap-2">
                                            <UserIcon className="w-4 h-4 text-blue-600" />
                                            Data PIC (Opsional)
                                        </h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="sm:col-span-2">
                                                <InputLabel value="Nama PIC" />
                                                <TextInput
                                                    className="mt-1 block w-full text-sm min-h-[42px]"
                                                    placeholder="Nama lengkap PIC"
                                                    value={data.pic_name}
                                                    onChange={(e) => setData('pic_name', e.target.value)}
                                                />
                                                <InputError message={errors.pic_name} className="mt-1" />
                                            </div>
                                            <div>
                                                <InputLabel value="Jabatan PIC" />
                                                <TextInput
                                                    className="mt-1 block w-full text-sm min-h-[42px]"
                                                    placeholder="Contoh: Kepala Farmasi"
                                                    value={data.pic_position}
                                                    onChange={(e) => setData('pic_position', e.target.value)}
                                                />
                                                <InputError message={errors.pic_position} className="mt-1" />
                                            </div>
                                            <div>
                                                <InputLabel value="No. HP / WhatsApp" />
                                                <TextInput
                                                    className="mt-1 block w-full text-sm min-h-[42px]"
                                                    placeholder="Contoh: 0812xxxxxxxx"
                                                    value={data.phone}
                                                    onChange={(e) => setData('phone', e.target.value)}
                                                />
                                                <InputError message={errors.phone} className="mt-1" />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Pareto Checkbox */}
                                    <div>
                                        <label
                                            htmlFor="is_pareto"
                                            className="flex items-center gap-3 p-3.5 min-h-[48px] bg-amber-50/70 hover:bg-amber-50 rounded-xl border border-amber-300 cursor-pointer select-none transition-colors"
                                        >
                                            <input
                                                type="checkbox"
                                                id="is_pareto"
                                                className="rounded border-amber-400 text-amber-600 focus:ring-amber-500 w-5 h-5 cursor-pointer shrink-0"
                                                checked={data.is_pareto}
                                                onChange={(e) => setData('is_pareto', e.target.checked)}
                                            />
                                            <span className="text-sm font-semibold text-amber-900">
                                                Tandai sebagai Outlet Pareto
                                            </span>
                                        </label>
                                    </div>

                                    {/* Data Pemetaan Nama */}
                                    {isEditMode && editingOutlet?.mappings?.length > 0 && (
                                        <div className="pt-4 border-t border-gray-100">
                                            <h4 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
                                                <Store className="w-4 h-4 text-blue-600" />
                                                Daftar Typo yang Dipetakan ke Outlet ini
                                            </h4>
                                            <div className="flex flex-wrap gap-2">
                                                {editingOutlet.mappings.map((m) => (
                                                    <span
                                                        key={m.id}
                                                        className="inline-flex items-center gap-1.5 bg-emerald-600 text-white border border-emerald-700 pl-3 pr-1.5 py-1 rounded-lg text-xs sm:text-sm font-medium"
                                                    >
                                                        {m.raw_name}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteMapping(m.id, m.raw_name)}
                                                            aria-label={`Hapus pemetaan ${m.raw_name}`}
                                                            className="p-1 hover:bg-emerald-700 rounded text-white/90 hover:text-white transition-colors cursor-pointer"
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                        </button>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {isEditMode && (!editingOutlet?.mappings || editingOutlet.mappings.length === 0) && (
                                        <div className="pt-4 border-t border-gray-100">
                                            <p className="text-xs sm:text-sm text-gray-500">
                                                Belum ada nama typo yang dipetakan ke outlet ini.
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {/* Sticky Footer */}
                                <div className="px-4 sm:px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl border border-gray-300 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 transition-colors cursor-pointer"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl border border-transparent bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 active:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        {processing ? 'Menyimpan...' : 'Simpan'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}
            </div>
        </AuthenticatedLayout>
    );
}
