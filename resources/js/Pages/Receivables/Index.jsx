import ExportDropdown from '@/Components/ExportDropdown';
import React, { useState, useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, router } from '@inertiajs/react';
import { Wallet, Plus, Edit, Trash2, ClipboardList } from 'lucide-react';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import Modal from '@/Components/Modal';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import SearchableSelect from '@/Components/SearchableSelect';
import CustomSelect from '@/Components/CustomSelect';
import ClientPagination from '@/Components/ClientPagination';
import MultiSelect from '@/Components/MultiSelect';
import Swal from 'sweetalert2';

export default function Index({ auth, items = [], outlets, companies, filters, dailyReports = [], users = [], totalAll, lastUpdated }) {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [activeTab, setActiveTab] = useState('data');

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50;

    // PHP empty arrays `[]` from `$request->only()` can be passed here instead of `{}`.
    // If filters is `[]`, `filters.sort` evaluates to `Array.prototype.sort`, crashing useState!
    const safeFilters = (filters && typeof filters === 'object' && !Array.isArray(filters)) ? filters : {};

    const [filterSearch, setFilterSearch] = useState(safeFilters.search || '');
    const [filterPt, setFilterPt] = useState(safeFilters.pt ? (Array.isArray(safeFilters.pt) ? safeFilters.pt : String(safeFilters.pt).split(',')).map(s => String(s).trim()).filter(Boolean) : []);
    const [filterYear, setFilterYear] = useState(safeFilters.year ? (Array.isArray(safeFilters.year) ? safeFilters.year : String(safeFilters.year).split(',')).map(s => String(s).trim()).filter(Boolean) : []);
    const [filterSort, setFilterSort] = useState(typeof safeFilters.sort === 'string' ? safeFilters.sort : '');

    const applyFilter = () => {
        setCurrentPage(1);
        router.get(route('receivables.index'), {
            search: filterSearch,
            pt: Array.isArray(filterPt) ? filterPt.join(',') : filterPt,
            year: Array.isArray(filterYear) ? filterYear.join(',') : filterYear,
            sort: filterSort
        }, { preserveState: true, replace: true });
    };

    const resetFilter = () => {
        setCurrentPage(1);
        setFilterSearch('');
        setFilterPt([]);
        setFilterYear([]);
        setFilterSort('');
        router.get(route('receivables.index'), {}, { preserveState: true, replace: true });
    };

    const getFilteredDetails = (details) => {
        let detailsArray = details;
        if (typeof details === 'string') {
            try {
                detailsArray = JSON.parse(details);
            } catch {
                detailsArray = [];
            }
        }
        if (!Array.isArray(detailsArray)) return [];
        if (filterYear.length === 0) return detailsArray;
        return detailsArray.filter(d => filterYear.includes(String(d.year)));
    };

    const getFilteredTotal = (details) => {
        return getFilteredDetails(details).reduce((sum, d) => sum + Number(d.amount || 0), 0);
    };

    const { yearEntries, ptEntries, totalOutlets, totalPiutangKeseluruhan } = useMemo(() => {
        const safeItemsArr = Array.isArray(items) ? items : [];
        try {
            const summaryByYear = safeItemsArr.reduce((acc, item) => {
                const filteredDetails = getFilteredDetails(item.details);
                if (Array.isArray(filteredDetails)) {
                    filteredDetails.forEach(d => {
                        if (d && d.year && d.year !== 'Total') {
                            acc[d.year] = (acc[d.year] || 0) + Number(d.amount || 0);
                        }
                    });
                }
                return acc;
            }, {});

            const summaryByPT = safeItemsArr.reduce((acc, item) => {
                const companyName = item.company && item.company.name ? item.company.name : '-';
                if (companyName) {
                    acc[companyName] = (acc[companyName] || 0) + getFilteredTotal(item.details);
                }
                return acc;
            }, {});

            const safeSummaryByYear = (summaryByYear && typeof summaryByYear === 'object') ? summaryByYear : {};
            const safeSummaryByPT = (summaryByPT && typeof summaryByPT === 'object') ? summaryByPT : {};

            return {
                yearEntries: Object.entries(safeSummaryByYear).sort(([a], [b]) => Number(b) - Number(a)),
                ptEntries: Object.entries(safeSummaryByPT),
                totalOutlets: new Set(safeItemsArr.filter(item => getFilteredTotal(item.details) > 0).map(item => item.outlet && item.outlet.name ? item.outlet.name : '').filter(Boolean)).size,
                totalPiutangKeseluruhan: safeItemsArr.reduce((sum, item) => sum + getFilteredTotal(item.details), 0),
            };
        } catch (e) {
            console.error('Summary computation error:', e);
            return { yearEntries: [], ptEntries: [], totalOutlets: 0, totalPiutangKeseluruhan: 0 };
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [items, filterYear]);


    const formatRupiah = (number) => {
        return new Intl.NumberFormat('id-ID', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        }).format(number);
    };

    const formatInputCurrency = (val) => {
        if (!val) return '';
        const parts = val.toString().split('.');
        let intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return parts.length > 1 ? intPart + ',' + parts[1] : intPart;
    };

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('id-ID', {
            day: 'numeric', month: 'long', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        }) + ' WIB';
    };

    const { data, setData, post, processing, errors, reset } = useForm({
        id: '',
        company_id: '',
        outlet_name: '',
        details: [{ year: new Date().getFullYear().toString(), amount: '' }]
    });

    const openModal = (item = null) => {
        if (item) {
            setEditingItem(item);
            let parsedDetails = item.details;
            if (typeof parsedDetails === 'string') {
                try {
                    parsedDetails = JSON.parse(parsedDetails);
                } catch {
                    parsedDetails = [];
                }
            }
            const safeDetails = Array.isArray(parsedDetails) && parsedDetails.length > 0
                ? parsedDetails.map(d => ({ ...d }))
                : [{ year: new Date().getFullYear().toString(), amount: '' }];
            setData({
                id: item.id,
                company_id: item.company_id || '',
                outlet_name: item.outlet ? item.outlet.name : '',
                details: safeDetails
            });
        } else {
            setEditingItem(null);
            reset();
            setData('details', [{ year: new Date().getFullYear().toString(), amount: '' }]);
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        reset();
        setEditingItem(null);
    };

    const submit = (e) => {
        e.preventDefault();
        post(route('receivables.store'), {
            preserveScroll: true,
            onSuccess: () => {
                closeModal();
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil',
                    text: 'Data piutang berhasil disimpan',
                    toast: true,
                    position: 'top-end',
                    showConfirmButton: false,
                    timer: 3000
                });
            }
        });
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Hapus Data?',
            text: "Data yang dihapus tidak dapat dikembalikan!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#9ca3af',
            confirmButtonText: 'Ya, Hapus!'
        }).then((result) => {
            if (result.isConfirmed) {
                router.delete(route('receivables.destroy', id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        Swal.fire({
                            icon: 'success',
                            title: 'Terhapus',
                            text: 'Data berhasil dihapus.',
                            toast: true,
                            position: 'top-end',
                            showConfirmButton: false,
                            timer: 3000
                        });
                    }
                });
            }
        });
    };

    const getLocalToday = () => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const dailyForm = useForm({
        billing_date: getLocalToday(),
        user_id: auth.user.id.toString(),
        outlet_name: '',
        result: ''
    });

    const submitDaily = (e) => {
        e.preventDefault();
        dailyForm.post(route('receivables.dailyReport.store'), {
            preserveScroll: true,
            onSuccess: () => {
                dailyForm.reset('outlet_name', 'result');
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil',
                    text: 'Laporan harian berhasil disimpan',
                    toast: true,
                    position: 'top-end',
                    showConfirmButton: false,
                    timer: 3000
                });
            }
        });
    };

    // Generate year options from 2020 to 2030
    const yearOptions = Array.from({ length: 11 }, (_, i) => {
        const y = (2020 + i).toString();
        return { value: y, label: y };
    });

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">Data Piutang</h2>}
        >
            <Head title="Data Piutang" />

            <div className="">
                <div className="">
                    
                    {/* Tab Navigation */}
                    <div className="mb-6 border-b border-gray-200">
                        <nav className="-mb-px flex space-x-8">
                            <button
                                onClick={() => setActiveTab('data')}
                                className={`${activeTab === 'data' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                            >
                                <Wallet className="w-4 h-4" />
                                Data Piutang
                            </button>
                            <button
                                onClick={() => setActiveTab('daily')}
                                className={`${activeTab === 'daily' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
                            >
                                <ClipboardList className="w-4 h-4" />
                                Laporan Harian
                            </button>
                        </nav>
                    </div>

                    {activeTab === 'data' && (
                    <div className="bg-white shadow-sm sm:rounded-lg">
                        <div className="p-6 bg-white border-b border-gray-200">
                            
                            <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-6 gap-4">
                                <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                                    <Wallet className="w-5 h-5 text-blue-500" />
                                    Data Piutang
                                </h3>
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                                    <div className="w-full">
                                        <ExportDropdown 
                                            pdfRoute={route('receivables.export.pdf', { search: filterSearch, pt: Array.isArray(filterPt) ? filterPt.join(',') : filterPt, year: Array.isArray(filterYear) ? filterYear.join(',') : filterYear, sort: filterSort })} 
                                            excelRoute={route('receivables.export.excel', { search: filterSearch, pt: Array.isArray(filterPt) ? filterPt.join(',') : filterPt, year: Array.isArray(filterYear) ? filterYear.join(',') : filterYear, sort: filterSort })} 
                                            className="w-full justify-center" 
                                        />
                                    </div>
                                    <PrimaryButton onClick={() => openModal()} className="w-full justify-center h-[42px] whitespace-nowrap">
                                        <Plus className="w-4 h-4 mr-2" />
                                        Tambah
                                    </PrimaryButton>
                                </div>
                            </div>

                            {/* Summary Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                                <div className="bg-white border border-gray-200 p-4 rounded-2xl shadow-sm flex flex-col justify-center items-center">
                                    <h4 className="text-sm font-semibold text-amber-800 mb-2">Total Semua Piutang</h4>
                                    <span className="text-lg xl:text-xl font-extrabold text-amber-600 break-words text-center">Rp {formatRupiah(totalPiutangKeseluruhan)}</span>
                                    <span className="text-xs text-amber-700 mt-2 text-center">
                                        Terakhir diupdate pada tanggal {formatDate(lastUpdated)}
                                    </span>
                                </div>

                                <div className="bg-white border border-gray-200 p-4 rounded-2xl shadow-sm">
                                    <h4 className="text-sm font-semibold text-blue-800 mb-2">Piutang Berdasarkan Tahun</h4>
                                    <div className="space-y-1">
                                        {yearEntries.map(([year, amount]) => (
                                            <div key={year} className="flex flex-col items-start text-sm gap-0.5 mb-2 pb-2 border-b border-blue-100 last:border-0 last:pb-0">
                                                <span className="text-blue-700 font-medium">{year}</span>
                                                <span className="font-bold text-blue-900 break-words">Rp {formatRupiah(amount)}</span>
                                            </div>
                                        ))}
                                        {yearEntries.length === 0 && <div className="text-sm text-blue-600">Tidak ada data</div>}
                                    </div>
                                </div>
                                
                                <div className="bg-white border border-gray-200 p-4 rounded-2xl shadow-sm">
                                    <h4 className="text-sm font-semibold text-indigo-800 mb-2">Piutang Berdasarkan PT</h4>
                                    <div className="space-y-1">
                                        {ptEntries.map(([pt, amount]) => (
                                            <div key={pt} className="flex flex-col items-start text-sm gap-0.5 mb-2 pb-2 border-b border-indigo-100 last:border-0 last:pb-0">
                                                <span className="text-indigo-700 leading-tight font-medium">{pt}</span>
                                                <span className="font-bold text-indigo-900 break-words">Rp {formatRupiah(amount)}</span>
                                            </div>
                                        ))}
                                        {ptEntries.length === 0 && <div className="text-sm text-indigo-600">Tidak ada data</div>}
                                    </div>
                                </div>

                                <div className="bg-white border border-gray-200 p-4 rounded-2xl shadow-sm flex flex-col justify-center items-center">
                                    <h4 className="text-sm font-semibold text-emerald-800 mb-2">Total Outlet yang Punya Piutang</h4>
                                    <span className="text-4xl font-extrabold text-emerald-600">{totalOutlets}</span>
                                    <span className="text-emerald-700 text-sm mt-1">Outlet</span>
                                </div>
                            </div>

                            <div className="bg-gray-50 p-4 rounded-lg mb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 items-end">
                                <div>
                                    <InputLabel value="Cari Outlet, PT, Nominal, Tahun..." />
                                    <TextInput 
                                        type="text" 
                                        className="w-full mt-1" 
                                        value={filterSearch} 
                                        onChange={e => setFilterSearch(e.target.value)} 
                                        onKeyPress={e => e.key === 'Enter' && applyFilter()}
                                    />
                                </div>
                                <div>
                                    <InputLabel value="Filter PT" />
                                    <div className="mt-1">
                                        <MultiSelect
                                            options={companies ? companies.map(c => ({ value: c.id.toString(), label: c.name })) : []}
                                            value={filterPt}
                                            onChange={setFilterPt}
                                            placeholder="Semua PT"
                                        />
                                    </div>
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
                                    <InputLabel value="Urutkan Nominal" />
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={filterSort}
                                            onChange={(val) => setFilterSort(val)}
                                            searchable={false}
                                            options={[
                                                { value: '', label: 'Terbaru (Default)' },
                                                { value: 'terbesar', label: 'Terbesar' },
                                                { value: 'terkecil', label: 'Terkecil' },
                                            ]}
                                        />
                                    </div>
                                </div>
                                <div className="flex gap-2 w-full md:col-span-2 lg:col-span-3 xl:col-span-1 justify-start xl:justify-end mt-2 xl:mt-0">
                                    <PrimaryButton onClick={applyFilter} type="button">Filter</PrimaryButton>
                                    <SecondaryButton onClick={resetFilter} type="button">Reset</SecondaryButton>
                                </div>
                            </div>
                            

                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nama PT</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nama Outlet</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tahun</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nominal Piutang</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Piutang</th>
                                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {(() => {
                                            let processedItems = Array.isArray(items) ? [...items] : [];
                                            if (filterSort === 'terbesar') {
                                                processedItems.sort((a, b) => getFilteredTotal(b.details) - getFilteredTotal(a.details));
                                            } else if (filterSort === 'terkecil') {
                                                processedItems.sort((a, b) => getFilteredTotal(a.details) - getFilteredTotal(b.details));
                                            }
                                            return processedItems.length > 0 ? processedItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((item) => (
                                            <tr key={item.id}>
                                                <td className="px-6 py-4 whitespace-nowrap">{item.company ? item.company.name : '-'}</td>
                                                <td className="px-6 py-4 whitespace-normal break-words max-w-xs md:max-w-md">{item.outlet ? item.outlet.name : '-'}</td>
                                                <td className="px-6 py-4">
                                                    {getFilteredDetails(item.details).map((d, i) => (
                                                        <div key={i} className="text-sm font-semibold mb-1">
                                                            {d.year}
                                                        </div>
                                                    ))}
                                                </td>
                                                <td className="px-6 py-4">
                                                    {getFilteredDetails(item.details).map((d, i) => (
                                                        <div key={i} className="text-sm mb-1 whitespace-nowrap">
                                                            Rp {formatRupiah(d.amount || 0)}
                                                        </div>
                                                    ))}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap font-bold text-green-600">
                                                    Rp {formatRupiah(getFilteredTotal(item.details))}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                    <button onClick={() => openModal(item)} className="text-blue-600 hover:text-blue-900 mr-4">
                                                        <Edit className="w-4 h-4" />
                                                    </button>
                                                    <button onClick={() => handleDelete(item.id)} className="text-red-600 hover:text-red-900">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                            )) : (
                                            <tr>
                                                <td colSpan="6" className="px-6 py-12 text-center text-gray-500">
                                                    Belum ada data piutang.
                                                </td>
                                            </tr>
                                            );
                                        })()}
                                    </tbody>
                                </table>
                            </div>
                            
                            {Array.isArray(items) && items.length > 0 && (
                                <div className="mt-4 border-t">
                                    <ClientPagination 
                                        total={items.length} 
                                        itemsPerPage={itemsPerPage} 
                                        currentPage={currentPage} 
                                        onPageChange={setCurrentPage} 
                                    />
                                </div>
                            )}

                        </div>
                    </div>
                    )}

                    {activeTab === 'daily' && (
                        <div className="bg-white shadow-sm sm:rounded-lg mb-6">
                            <div className="p-6 bg-white border-b border-gray-200">
                                <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2 mb-6">
                                    <ClipboardList className="w-5 h-5 text-blue-500" />
                                    Form Laporan Harian Penagihan
                                </h3>

                                <form onSubmit={submitDaily} className="space-y-6 max-w-3xl">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <InputLabel value="Tanggal Penagihan" />
                                            <TextInput 
                                                type="date"
                                                className="mt-1 block w-full"
                                                value={dailyForm.data.billing_date}
                                                onChange={e => dailyForm.setData('billing_date', e.target.value)}
                                            />
                                            <InputError message={dailyForm.errors.billing_date} className="mt-2" />
                                        </div>
                                        <div>
                                            <InputLabel value="Nama Penagih" />
                                            <div className="mt-1">
                                                <SearchableSelect 
                                                    options={users ? users.map(u => ({ value: u.id.toString(), label: u.name })) : []}
                                                    value={dailyForm.data.user_id}
                                                    onChange={val => dailyForm.setData('user_id', val)}
                                                    />
                                            </div>
                                            <InputError message={dailyForm.errors.user_id} className="mt-2" />
                                        </div>
                                    </div>
                                    <div>
                                        <InputLabel value="Nama Outlet" />
                                        <div className="mt-1">
                                            <TextInput 
                                                className="w-full"
                                                value={dailyForm.data.outlet_name}
                                                onChange={e => dailyForm.setData('outlet_name', e.target.value)}
                                            />
                                        </div>
                                        <InputError message={dailyForm.errors.outlet_name} className="mt-2" />
                                    </div>
                                    <div>
                                        <InputLabel value="Hasil" />
                                        <textarea
                                            className="mt-1 block w-full border-gray-300 focus:border-indigo-500 focus:ring-indigo-500 rounded-md shadow-sm"
                                            rows="3"
                                            value={dailyForm.data.result}
                                            onChange={e => dailyForm.setData('result', e.target.value)}
                                        />
                                        <InputError message={dailyForm.errors.result} className="mt-2" />
                                    </div>
                                    <div className="flex justify-end">
                                        <PrimaryButton type="submit" disabled={dailyForm.processing}>
                                            Simpan
                                        </PrimaryButton>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}

                    {activeTab === 'daily' && (
                        <div className="bg-white shadow-sm sm:rounded-lg">
                            <div className="p-6 bg-white border-b border-gray-200">
                                <h3 className="text-lg font-medium text-gray-900 mb-6">Riwayat Penagihan</h3>
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tanggal</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Penagih</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Outlet</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Hasil</th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {dailyReports.length > 0 ? dailyReports.map((report) => (
                                                <tr key={report.id}>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        {report.billing_date ? (() => {
                                                            const m = String(report.billing_date).match(/^(\d{4})-(\d{2})-(\d{2})/);
                                                            const dt = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(report.billing_date);
                                                            return Number.isNaN(dt.getTime()) ? '-' : dt.toLocaleDateString('id-ID');
                                                        })() : '-'}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">{report.user?.name}</td>
                                                    <td className="px-6 py-4 whitespace-nowrap">{report.outlet?.name}</td>
                                                    <td className="px-6 py-4 text-sm text-gray-900">{report.result}</td>
                                                </tr>
                                            )) : (
                                                <tr>
                                                    <td colSpan="4" className="px-6 py-12 text-center text-gray-500">
                                                        Belum ada laporan harian.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </div>

            <Modal show={isModalOpen} onClose={closeModal}>
                <form onSubmit={submit} className="p-6">
                    <h2 className="text-lg font-medium text-gray-900 mb-6">
                        {editingItem ? 'Edit Data Piutang' : 'Tambah Piutang'}
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-96 overflow-y-auto pr-2">
                        <div className="md:col-span-2">
                            <InputLabel htmlFor="company_id" value="Nama PT (Perusahaan)" />
                            <div className="mt-1">
                                <CustomSelect
                                    value={data.company_id}
                                    onChange={(val) => setData('company_id', val)}
                                    placeholder="Pilih PT..."
                                    options={[
                                        { value: '', label: 'Pilih PT...' },
                                        ...(companies || []).map((c) => ({ value: c.id, label: c.name })),
                                    ]}
                                />
                            </div>
                            <InputError message={errors.company_id} className="mt-2" />
                        </div>

                        <div className="md:col-span-2">
                            <InputLabel htmlFor="outlet_name" value="Nama Outlet" />
                            <TextInput 
                                id="outlet_name"
                                className="mt-1 block w-full"
                                value={data.outlet_name}
                                onChange={e => setData('outlet_name', e.target.value)}
                            />
                            <InputError message={errors.outlet_name} className="mt-2" />
                        </div>

                        <div className="md:col-span-2 mt-4">
                            <div className="flex justify-between items-center mb-2">
                                <h4 className="font-semibold text-gray-700">Daftar Piutang per Tahun</h4>
                                <button type="button" onClick={() => setData('details', [...data.details, { year: new Date().getFullYear().toString(), amount: '' }])} className="text-sm font-semibold bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 flex items-center gap-1 transition-colors">
                                    <Plus className="w-3 h-3 mr-2" /> Tambah Tahun
                                </button>
                            </div>

                            {data.details.map((detail, index) => (
                                <div key={index} className="flex items-center gap-4 mb-3">
                                    <div className="w-1/3">
                                        <TextInput
                                            type="number"
                                            className="w-full"
                                            value={detail.year}
                                            onChange={e => {
                                                const newDetails = data.details.map((item, i) =>
                                                    i === index ? { ...item, year: e.target.value } : item
                                                );
                                                setData('details', newDetails);
                                            }}
                                        />
                                    </div>
                                    <div className="w-full flex-1">
                                        <div className="relative">
                                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                <span className="text-gray-500 sm:text-sm">Rp</span>
                                            </div>
                                            <TextInput
                                                type="text"
                                                className="w-full pl-9 font-mono text-right"
                                                value={detail.amount !== undefined && detail.amount !== null ? formatInputCurrency(detail.amount) : ''}
                                                onChange={e => {
                                                    let rawStr = e.target.value.split('.').join('').replace(',', '.').replace(/[^0-9.]/g, '');
                                                    let parts = rawStr.split('.');
                                                    if (parts.length > 2) rawStr = parts[0] + '.' + parts.slice(1).join('');
                                                    parts = rawStr.split('.');
                                                    if (parts.length > 1) rawStr = parts[0] + '.' + parts[1].substring(0, 2);
                                                    
                                                    const newDetails = data.details.map((item, i) =>
                                                        i === index ? { ...item, amount: rawStr } : item
                                                    );
                                                    setData('details', newDetails);
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <button type="button" onClick={() => {
                                        const newDetails = data.details.filter((_, i) => i !== index);
                                        setData('details', newDetails);
                                    }} className="text-red-500 hover:text-red-700 p-2">
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </div>
                            ))}

                            <div className="mt-4 p-4 bg-gray-50 rounded-xl border border-gray-200 flex justify-between items-center">
                                <span className="font-semibold text-gray-700">Total Piutang:</span>
                                <span className="text-xl font-bold text-green-700">
                                    Rp {formatRupiah(data.details.reduce((sum, d) => sum + (parseFloat(d.amount) || 0), 0))}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="mt-6 flex justify-end gap-3 pt-4 border-t">
                        <SecondaryButton onClick={closeModal}>Batal</SecondaryButton>
                        <PrimaryButton disabled={processing}>Simpan</PrimaryButton>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}



