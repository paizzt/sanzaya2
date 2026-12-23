import ExportDropdown from '@/Components/ExportDropdown';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, usePage, router } from '@inertiajs/react';
import { Store, Plus, Edit, Trash2, X, MapPin, Phone, User as UserIcon, Building, Briefcase, Search } from 'lucide-react';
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

    const types = [...new Set(outlets.map(o => o.type).filter(Boolean))].sort();
    const cities = useMemo(() => {
        if (filterProvince) {
            return (areas || [])
                .filter((area) => (area.province || 'LAINNYA') === filterProvince)
                .map((area) => String(area.name).trim().toUpperCase())
                .sort();
        }
        return [...new Set(outlets.map(o => (o.city || o.marketing_area?.name || '').trim().toUpperCase()).filter(Boolean))].sort();
    }, [outlets, areas, filterProvince]);

    const filteredOutlets = outlets.filter(outlet => {
        const outletCity = (outlet.city || outlet.marketing_area?.name || '').trim();
        const outletProvince = resolveOutletProvince(outlet);
        const matchSearch = outlet.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            outletCity.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            outletProvince.toLowerCase().includes(searchTerm.toLowerCase());
        const matchType = filterType ? outlet.type === filterType : true;
        const matchProvince = filterProvince ? outletProvince === filterProvince : true;
        const matchCity = filterCity ? outletCity.toUpperCase() === filterCity : true;
        const matchPareto = filterPareto ? !!outlet.is_pareto : true;
        return matchSearch && matchType && matchProvince && matchCity && matchPareto;
    });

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
    const totalPareto = outlets.filter(o => o.is_pareto).length;

    return (
        <AuthenticatedLayout
            user={usePage().props.auth.user}
            header={<h2 className="font-bold text-2xl text-gray-800 leading-tight">Data Outlet</h2>}
        >
            <Head title="Data Outlet" />

            <div className="pb-6 pt-0 space-y-6">
                
                {/* Cards Statistik */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4 mb-6">
                    <div 
                        onClick={() => { setFilterType(''); setFilterPareto(false); }}
                        className={`bg-white rounded-2xl p-4 sm:p-5 border shadow-sm flex items-center gap-3.5 cursor-pointer transition-all ${(!filterType && !filterPareto) ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className={`p-3 rounded-xl transition-colors shrink-0 ${(!filterType && !filterPareto) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                            <Store className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-slate-500 font-semibold truncate">Total Outlet</p>
                            <h4 className="text-2xl font-bold text-slate-900 tabular-nums">{totalOutlet}</h4>
                        </div>
                    </div>
                    <div 
                        onClick={() => { setFilterType(filterType === 'RS' ? '' : 'RS'); setFilterPareto(false); }}
                        className={`bg-white rounded-2xl p-4 sm:p-5 border shadow-sm flex items-center gap-3.5 cursor-pointer transition-all ${filterType === 'RS' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className={`p-3 rounded-xl transition-colors shrink-0 ${filterType === 'RS' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                            <Building className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-slate-500 font-semibold truncate">Rumah Sakit (RS)</p>
                            <h4 className="text-2xl font-bold text-slate-900 tabular-nums">{totalRS}</h4>
                        </div>
                    </div>
                    <div 
                        onClick={() => { setFilterType(filterType === 'DINKES' ? '' : 'DINKES'); setFilterPareto(false); }}
                        className={`bg-white rounded-2xl p-4 sm:p-5 border shadow-sm flex items-center gap-3.5 cursor-pointer transition-all ${filterType === 'DINKES' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className={`p-3 rounded-xl transition-colors shrink-0 ${filterType === 'DINKES' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                            <Store className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-slate-500 font-semibold truncate">Dinas Kesehatan</p>
                            <h4 className="text-2xl font-bold text-slate-900 tabular-nums">{totalDinkes}</h4>
                        </div>
                    </div>
                    <div 
                        onClick={() => { setFilterType(filterType === 'KLINIK' ? '' : 'KLINIK'); setFilterPareto(false); }}
                        className={`bg-white rounded-2xl p-4 sm:p-5 border shadow-sm flex items-center gap-3.5 cursor-pointer transition-all ${filterType === 'KLINIK' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className={`p-3 rounded-xl transition-colors shrink-0 ${filterType === 'KLINIK' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                            <Store className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-slate-500 font-semibold truncate">Klinik</p>
                            <h4 className="text-2xl font-bold text-slate-900 tabular-nums">{totalKlinik}</h4>
                        </div>
                    </div>
                    <div 
                        onClick={() => { setFilterPareto(!filterPareto); setFilterType(''); }}
                        className={`col-span-2 md:col-span-1 bg-white rounded-2xl p-4 sm:p-5 border shadow-sm flex items-center gap-3.5 cursor-pointer transition-all ${filterPareto ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className={`p-3 rounded-xl transition-colors shrink-0 ${filterPareto ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                            <Store className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-slate-500 font-semibold truncate">Pareto</p>
                            <h4 className="text-2xl font-bold text-slate-900 tabular-nums">{totalPareto}</h4>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col 2xl:flex-row justify-between items-start 2xl:items-center gap-4 mb-8">
                    <div className="shrink-0">
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
                            <Store className="w-8 h-8 text-blue-600" />
                            Daftar Outlet
                        </h1>
                        <p className="mt-2 text-sm text-gray-500 max-w-2xl">
                            Kelola data outlet, rumah sakit, dinas kesehatan, dan klinik.
                        </p>
                    </div>
                    <div className="flex flex-col md:flex-row flex-wrap items-center gap-3 w-full 2xl:w-auto justify-end">
                        <div className="relative w-full md:w-56 shrink-0">
                            <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                className="w-full pl-9 pr-4 py-2 border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-xl shadow-sm text-sm"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="w-full md:w-44 shrink-0 relative z-20">
                            <CustomSelect
                                value={filterType}
                                onChange={setFilterType}
                                options={[
                                    { value: '', label: 'Semua Jenis' },
                                    ...types.map(t => ({ value: t, label: t }))
                                ]}
                            />
                        </div>
                        <div className="w-full md:w-48 shrink-0 relative z-20">
                            <CustomSelect
                                value={filterProvince}
                                onChange={handleFilterProvinceChange}
                                options={[
                                    { value: '', label: 'Semua Provinsi' },
                                    ...orderedProvinces.map(p => ({ value: p, label: p }))
                                ]}
                            />
                        </div>
                        <div className="w-full md:w-48 shrink-0 relative z-10">
                            <CustomSelect
                                value={filterCity}
                                onChange={setFilterCity}
                                options={[
                                    { value: '', label: filterProvince ? 'Semua Kota/Kab' : 'Semua Kota' },
                                    ...cities.map(c => ({ value: c, label: c }))
                                ]}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto shrink-0">
                            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                                <ExportDropdown pdfRoute={route('outlets.export.pdf')} excelRoute={route('outlets.export.excel')} />
                                <button 
                                onClick={() => router.get(route('outlet-mappings.index'))}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-semibold flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap text-sm"
                            >
                                <Store className="w-4 h-4" /> Pemetaan
                            </button>
                            {selectedIds.length > 0 && (
                                <button 
                                    onClick={handleBulkDelete}
                                    className="bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl font-semibold flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap text-sm"
                                >
                                    <Trash2 className="w-4 h-4" /> Hapus ({selectedIds.length})
                                </button>
                            )}
                            <button 
                                onClick={openCreateModal}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 border border-transparent rounded-xl font-semibold text-xs text-white tracking-wide hover:bg-blue-700 active:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all shadow-md hover:shadow-lg shrink-0"
                            >
                                <Plus className="w-4 h-4" /> Tambah
                            </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    {filteredOutlets.length > 0 && (
                        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4 bg-gray-50">
                            <div className="text-sm font-medium text-gray-500 bg-white px-4 py-2 rounded-xl border border-gray-200 shadow-sm">
                                Total Data: <span className="text-gray-900 font-bold">{filteredOutlets.length}</span>
                            </div>

                        </div>
                    )}
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-500">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-100">
                                <tr>
                                    <th className="px-6 py-4 w-12 text-center">
                                        <input type="checkbox" onChange={handleSelectAll} checked={selectedIds.length === filteredOutlets.length && filteredOutlets.length > 0} className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-300 focus:ring focus:ring-blue-200 focus:ring-opacity-50" />
                                    </th>
                                    <th className="px-6 py-4">Nama Outlet</th>
                                    <th className="px-6 py-4">Jenis</th>
                                    <th className="px-6 py-4">Kota/Kabupaten</th>
                                    <th className="px-6 py-4">Data PIC</th>
                                    <th className="px-6 py-4 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {currentOutlets.map((outlet) => (
                                    <tr key={outlet.id} className="bg-white border-b border-gray-50 hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4 text-center">
                                            <input type="checkbox" checked={selectedIds.includes(outlet.id)} onChange={() => handleSelectOne(outlet.id)} className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-300 focus:ring focus:ring-blue-200 focus:ring-opacity-50" />
                                        </td>
                                        <td className="px-6 py-4 font-semibold text-gray-900 uppercase">
                                            <div className="flex items-center gap-2">
                                                {outlet.name}
                                                {outlet.is_pareto ? (
                                                    <span className="bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">Pareto</span>
                                                ) : null}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="bg-blue-600 text-white text-xs font-bold px-2.5 py-0.5 rounded">
                                                {outlet.type}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-start gap-1.5 text-gray-700">
                                                <MapPin className="w-4 h-4 text-gray-500 mt-0.5 shrink-0" />
                                                <div className="leading-tight">
                                                    <div className="font-medium text-gray-800">{outlet.city || outlet.marketing_area?.name || '-'}</div>
                                                    {resolveOutletProvince(outlet) && (
                                                        <div className="text-[11px] text-gray-500 mt-0.5">{resolveOutletProvince(outlet)}</div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {outlet.pic_name ? (
                                                <div className="flex flex-col gap-1">
                                                    <span className="font-semibold text-gray-800 flex items-center gap-1">
                                                        <UserIcon className="w-3 h-3 text-gray-500" /> {outlet.pic_name}
                                                    </span>
                                                    {outlet.pic_position && (
                                                        <span className="text-xs text-gray-500 flex items-center gap-1">
                                                            <Briefcase className="w-3 h-3 text-gray-500" /> {outlet.pic_position}
                                                        </span>
                                                    )}
                                                    {outlet.phone && (
                                                        <span className="text-xs text-blue-600 flex items-center gap-1 mt-1">
                                                            <Phone className="w-3 h-3" /> {outlet.phone}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-gray-500 italic">Tidak ada data PIC</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <div className="flex justify-center gap-2">
                                                <button onClick={() => openEditModal(outlet)} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit Outlet"><Edit className="w-4 h-4" /></button>
                                                <button onClick={() => handleDelete(outlet.id)} className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Hapus Outlet"><Trash2 className="w-4 h-4" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredOutlets.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-8 text-center text-gray-500 font-medium">Belum ada data outlet.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    {filteredOutlets.length > 0 && (
                        <div className="mt-4 border-t border-gray-100 p-4">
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
