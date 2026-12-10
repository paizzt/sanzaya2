export const DEFAULT_OPERATIONAL_GROUPS = [
    'PEMELIHARAAN KENDARAAN DAN ASET',
    'LEGAL DAN PROFESIONAL',
];

export const createTradingCashRow = (defaultDate = '') => ({
    tanggal_pengajuan: defaultDate,
    no_pesanan: '',
    nama_outlet: '',
    nama_produk: '',
    qty: '',
    satuan: '',
    penyedia: '',
    total_pengajuan: '',
});

export const createSupplierDebtRow = () => ({
    nama_penyedia: '',
    total_hutang: '',
    rencana_realisasi: '',
    keterangan: '',
});

export const createExpeditionDebtRow = () => ({
    nama_ekspedisi: '',
    total_hutang: '',
});

export const createOperationalRow = () => ({
    keterangan: '',
    nominal: '',
    keterangan_tambahan: '',
});

export const createOperationalGroup = (title = '', withEmptyRow = true) => ({
    title,
    items: withEmptyRow ? [createOperationalRow()] : [],
});

export const toNumber = (value) => {
    if (value === null || value === undefined || value === '') {
        return 0;
    }
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : 0;
    }
    const str = String(value).trim();
    if (/^\d+(\.\d+)?$/.test(str)) {
        return parseFloat(str) || 0;
    }
    const cleaned = str.replace(/[^0-9,]/g, '').replace(',', '.');
    return parseFloat(cleaned) || 0;
};

export const formatRupiah = (value) => {
    const num = Number(value) || 0;
    const prefix = num < 0 ? '-Rp ' : 'Rp ';
    return (
        prefix +
        new Intl.NumberFormat('id-ID', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(Math.abs(Math.round(num)))
    );
};

export const formatQty = (value) => {
    const num = Number(value) || 0;
    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    }).format(num);
};

export const computeDireksiTotals = ({
    tradingCashItems = [],
    supplierDebtItems = [],
    expeditionDebtItems = [],
    operationalGroups = [],
    currentBalance = 0,
}) => {
    const totalTradingCash = tradingCashItems.reduce((sum, r) => sum + toNumber(r.total_pengajuan), 0);
    const totalSupplierDebt = supplierDebtItems.reduce((sum, r) => sum + toNumber(r.total_hutang), 0);
    const totalSupplierRealization = supplierDebtItems.reduce((sum, r) => sum + toNumber(r.rencana_realisasi), 0);
    const totalExpeditionDebt = expeditionDebtItems.reduce((sum, r) => sum + toNumber(r.total_hutang), 0);
    const totalOperational = operationalGroups.reduce(
        (gSum, group) => gSum + (group.items || []).reduce((sum, r) => sum + toNumber(r.nominal), 0),
        0
    );
    const balance = toNumber(currentBalance);
    const grandTotal = totalTradingCash + totalSupplierRealization + totalExpeditionDebt + totalOperational;
    const remainingBalance = balance - grandTotal;

    return {
        totalTradingCash,
        totalSupplierDebt,
        totalSupplierRealization,
        totalExpeditionDebt,
        totalOperational,
        currentBalance: balance,
        grandTotal,
        remainingBalance,
    };
};

export const getDireksiStatusMeta = (status) => {
    switch (status) {
        case 'approved':
            return { label: 'Disetujui', badgeClass: 'bg-emerald-700 text-white', dotClass: 'bg-emerald-700' };
        case 'revision':
            return { label: 'Perlu Revisi', badgeClass: 'bg-amber-700 text-white', dotClass: 'bg-amber-700' };
        case 'rejected':
            return { label: 'Ditolak', badgeClass: 'bg-red-600 text-white', dotClass: 'bg-red-600' };
        case 'pending':
        default:
            return { label: 'Menunggu ACC', badgeClass: 'bg-amber-700 text-white', dotClass: 'bg-amber-700' };
    }
};

export const getDireksiSectionCounts = (record) => {
    const c1 = Array.isArray(record?.trading_cash_items) ? record.trading_cash_items.length : 0;
    const c2 = Array.isArray(record?.supplier_debt_items) ? record.supplier_debt_items.length : 0;
    const c3 = Array.isArray(record?.expedition_debt_items) ? record.expedition_debt_items.length : 0;
    const c4 = Array.isArray(record?.operational_groups)
        ? record.operational_groups.reduce((acc, g) => acc + (Array.isArray(g.items) ? g.items.length : 0), 0)
        : 0;

    return [
        { code: '01', name: 'Trading Cash', count: c1 },
        { code: '02', name: 'Hutang Penyedia', count: c2 },
        { code: '03', name: 'Ekspedisi', count: c3 },
        { code: '04', name: 'Operasional', count: c4 },
    ];
};

export const getLogActionMeta = (action) => {
    switch (action) {
        case 'approved':
            return { label: 'Disetujui Direksi', badgeClass: 'bg-emerald-700 text-white', dotClass: 'bg-emerald-700' };
        case 'revision':
            return { label: 'Diminta Revisi', badgeClass: 'bg-amber-700 text-white', dotClass: 'bg-amber-700' };
        case 'rejected':
            return { label: 'Ditolak', badgeClass: 'bg-red-600 text-white', dotClass: 'bg-red-600' };
        case 'resubmitted':
            return { label: 'Diajukan Kembali', badgeClass: 'bg-blue-600 text-white', dotClass: 'bg-blue-600' };
        case 'updated':
            return { label: 'Diperbarui', badgeClass: 'bg-slate-700 text-white', dotClass: 'bg-slate-600' };
        case 'submitted':
        default:
            return { label: 'Diajukan', badgeClass: 'bg-blue-600 text-white', dotClass: 'bg-blue-600' };
    }
};
