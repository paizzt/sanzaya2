export const DEFAULT_OPERATIONAL_GROUPS = [
    'PEMELIHARAAN KENDARAAN DAN ASET',
    'LEGAL DAN PROFESIONAL',
];

export const createTradingCashRow = (defaultDate = '') => ({
    tanggal_pengajuan: defaultDate,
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

export const createCnRow = (defaultDate = '') => ({
    nama_tujuan: '',
    nilai_inv: '',
    tanggal_bayar: defaultDate,
    nilai_cn: '',
    metode_bayar: 'TF',
    keterangan: '',
});

export const createPabrikanRow = () => ({
    penyedia: '',
    dp: '',
    pelunasan: '',
    keterangan: '',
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
    const cleaned = str.replace(/[^0-9,]/g, '');
    const [intPart, decPart] = cleaned.split(',');
    const normalized = `${intPart || '0'}${decPart !== undefined ? `.${decPart.slice(0, 2)}` : ''}`;
    return parseFloat(normalized) || 0;
};

export const formatRupiah = (value) => {
    const raw = Number(value) || 0;
    const rounded = Math.round(raw * 100) / 100;
    const abs = Math.abs(rounded);
    const hasFraction = abs - Math.floor(abs) > 0.0001;
    const prefix = rounded < 0 ? '-Rp ' : 'Rp ';
    return (
        prefix +
        new Intl.NumberFormat('id-ID', {
            minimumFractionDigits: hasFraction ? 2 : 0,
            maximumFractionDigits: hasFraction ? 2 : 0,
        }).format(abs)
    );
};

export const formatQty = (value) => {
    const num = Number(value) || 0;
    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    }).format(num);
};

export const itemIsApproved = (row, recordStatus = 'pending') => {
    if (row && Object.prototype.hasOwnProperty.call(row, 'approved')) {
        return Boolean(row.approved);
    }
    return recordStatus === 'approved';
};

export const computeDireksiTotals = ({
    tradingCashItems = [],
    supplierDebtItems = [],
    expeditionDebtItems = [],
    operationalGroups = [],
    cnItems = [],
    pabrikanItems = [],
    currentBalance = 0,
}) => {
    const round2 = (n) => Math.round(n * 100) / 100;
    const totalTradingCash = round2(
        tradingCashItems.reduce((sum, r) => sum + toNumber(r.total_pengajuan), 0)
    );
    const totalSupplierDebt = round2(
        supplierDebtItems.reduce((sum, r) => sum + toNumber(r.total_hutang), 0)
    );
    const totalSupplierRealization = round2(
        supplierDebtItems.reduce((sum, r) => sum + toNumber(r.rencana_realisasi), 0)
    );
    const totalExpeditionDebt = round2(
        expeditionDebtItems.reduce((sum, r) => sum + toNumber(r.total_hutang), 0)
    );
    const totalOperational = round2(
        operationalGroups.reduce(
            (gSum, group) => gSum + (group.items || []).reduce((sum, r) => sum + toNumber(r.nominal), 0),
            0
        )
    );
    const totalCnInvoice = round2(cnItems.reduce((sum, r) => sum + toNumber(r.nilai_inv), 0));
    const totalCn = round2(cnItems.reduce((sum, r) => sum + toNumber(r.nilai_cn), 0));
    const totalPabrikanDp = round2(pabrikanItems.reduce((sum, r) => sum + toNumber(r.dp), 0));
    const totalPabrikanPelunasan = round2(
        pabrikanItems.reduce((sum, r) => sum + toNumber(r.pelunasan), 0)
    );
    const totalPabrikan = round2(totalPabrikanDp + totalPabrikanPelunasan);
    const balance = round2(toNumber(currentBalance));
    const grandTotal = round2(
        totalTradingCash +
            totalSupplierRealization +
            totalExpeditionDebt +
            totalOperational +
            totalCn +
            totalPabrikan
    );
    const remainingBalance = round2(balance - grandTotal);

    return {
        totalTradingCash,
        totalSupplierDebt,
        totalSupplierRealization,
        totalExpeditionDebt,
        totalOperational,
        totalCnInvoice,
        totalCn,
        totalPabrikanDp,
        totalPabrikanPelunasan,
        totalPabrikan,
        currentBalance: balance,
        grandTotal,
        remainingBalance,
    };
};

export const computeDireksiRecordMetrics = (record) => {
    const recordStatus = String(record?.status || 'pending');
    const tcRows = Array.isArray(record?.trading_cash_items) ? record.trading_cash_items : [];
    const sdRows = Array.isArray(record?.supplier_debt_items) ? record.supplier_debt_items : [];
    const edRows = Array.isArray(record?.expedition_debt_items) ? record.expedition_debt_items : [];
    const opGroups = Array.isArray(record?.operational_groups) ? record.operational_groups : [];
    const cnRows = Array.isArray(record?.cn_items) ? record.cn_items : [];
    const pabRows = Array.isArray(record?.pabrikan_items) ? record.pabrikan_items : [];
    const round2 = (n) => Math.round(n * 100) / 100;

    let tcApproved = 0;
    let tcSubmittedAmt = 0;
    let tcApprovedAmt = 0;
    tcRows.forEach((row) => {
        const amt = toNumber(row?.total_pengajuan);
        tcSubmittedAmt += amt;
        if (itemIsApproved(row, recordStatus)) {
            tcApproved += 1;
            tcApprovedAmt += amt;
        }
    });

    let sdApproved = 0;
    let sdSubmittedDebt = 0;
    let sdApprovedDebt = 0;
    let sdSubmittedReal = 0;
    let sdApprovedReal = 0;
    sdRows.forEach((row) => {
        const debt = toNumber(row?.total_hutang);
        const real = toNumber(row?.rencana_realisasi);
        sdSubmittedDebt += debt;
        sdSubmittedReal += real;
        if (itemIsApproved(row, recordStatus)) {
            sdApproved += 1;
            sdApprovedDebt += debt;
            sdApprovedReal += real;
        }
    });

    let edApproved = 0;
    let edSubmittedAmt = 0;
    let edApprovedAmt = 0;
    edRows.forEach((row) => {
        const amt = toNumber(row?.total_hutang);
        edSubmittedAmt += amt;
        if (itemIsApproved(row, recordStatus)) {
            edApproved += 1;
            edApprovedAmt += amt;
        }
    });

    let opTotal = 0;
    let opApproved = 0;
    let opSubmittedAmt = 0;
    let opApprovedAmt = 0;
    opGroups.forEach((group) => {
        (group?.items || []).forEach((row) => {
            opTotal += 1;
            const amt = toNumber(row?.nominal);
            opSubmittedAmt += amt;
            if (itemIsApproved(row, recordStatus)) {
                opApproved += 1;
                opApprovedAmt += amt;
            }
        });
    });

    let cnApproved = 0;
    let cnSubmittedInv = 0;
    let cnApprovedInv = 0;
    let cnSubmittedAmt = 0;
    let cnApprovedAmt = 0;
    cnRows.forEach((row) => {
        const inv = toNumber(row?.nilai_inv);
        const cn = toNumber(row?.nilai_cn);
        cnSubmittedInv += inv;
        cnSubmittedAmt += cn;
        if (itemIsApproved(row, recordStatus)) {
            cnApproved += 1;
            cnApprovedInv += inv;
            cnApprovedAmt += cn;
        }
    });

    let pabApproved = 0;
    let pabSubmittedDp = 0;
    let pabApprovedDp = 0;
    let pabSubmittedPel = 0;
    let pabApprovedPel = 0;
    pabRows.forEach((row) => {
        const dp = toNumber(row?.dp);
        const pel = toNumber(row?.pelunasan);
        pabSubmittedDp += dp;
        pabSubmittedPel += pel;
        if (itemIsApproved(row, recordStatus)) {
            pabApproved += 1;
            pabApprovedDp += dp;
            pabApprovedPel += pel;
        }
    });
    const pabSubmittedAmt = round2(pabSubmittedDp + pabSubmittedPel);
    const pabApprovedAmt = round2(pabApprovedDp + pabApprovedPel);

    const totalItems =
        tcRows.length + sdRows.length + edRows.length + opTotal + cnRows.length + pabRows.length;
    const approvedItems =
        tcApproved + sdApproved + edApproved + opApproved + cnApproved + pabApproved;
    const submittedGrand = round2(
        tcSubmittedAmt +
            sdSubmittedReal +
            edSubmittedAmt +
            opSubmittedAmt +
            cnSubmittedAmt +
            pabSubmittedAmt
    );
    const approvedGrand = round2(
        tcApprovedAmt +
            sdApprovedReal +
            edApprovedAmt +
            opApprovedAmt +
            cnApprovedAmt +
            pabApprovedAmt
    );
    const balance = round2(toNumber(record?.current_balance));

    let derivedStatus = 'pending';
    if (totalItems > 0 && approvedItems === totalItems) {
        derivedStatus = 'approved';
    } else if (approvedItems > 0) {
        derivedStatus = 'partial';
    }

    return {
        total_items: totalItems,
        approved_items: approvedItems,
        sections: {
            trading_cash: {
                total: tcRows.length,
                approved: tcApproved,
                submitted_amount: tcSubmittedAmt,
                approved_amount: tcApprovedAmt,
            },
            supplier_debt: {
                total: sdRows.length,
                approved: sdApproved,
                submitted_debt: sdSubmittedDebt,
                approved_debt: sdApprovedDebt,
                submitted_amount: sdSubmittedReal,
                approved_amount: sdApprovedReal,
            },
            expedition_debt: {
                total: edRows.length,
                approved: edApproved,
                submitted_amount: edSubmittedAmt,
                approved_amount: edApprovedAmt,
            },
            operational: {
                total: opTotal,
                approved: opApproved,
                submitted_amount: round2(opSubmittedAmt),
                approved_amount: round2(opApprovedAmt),
            },
            cn: {
                total: cnRows.length,
                approved: cnApproved,
                submitted_invoice: round2(cnSubmittedInv),
                approved_invoice: round2(cnApprovedInv),
                submitted_amount: round2(cnSubmittedAmt),
                approved_amount: round2(cnApprovedAmt),
            },
            pabrikan: {
                total: pabRows.length,
                approved: pabApproved,
                submitted_dp: round2(pabSubmittedDp),
                approved_dp: round2(pabApprovedDp),
                submitted_pelunasan: round2(pabSubmittedPel),
                approved_pelunasan: round2(pabApprovedPel),
                submitted_amount: pabSubmittedAmt,
                approved_amount: pabApprovedAmt,
            },
        },
        submitted_grand_total: submittedGrand,
        approved_grand_total: approvedGrand,
        current_balance: balance,
        submitted_remaining_balance: round2(balance - submittedGrand),
        approved_remaining_balance: round2(balance - approvedGrand),
        derived_status: derivedStatus,
    };
};

export const getDireksiStatusMeta = (status) => {
    switch (status) {
        case 'approved':
            return { label: 'Disetujui Semua', badgeClass: 'bg-emerald-700 text-white', dotClass: 'bg-emerald-700' };
        case 'partial':
            return { label: 'Sebagian ACC', badgeClass: 'bg-blue-600 text-white', dotClass: 'bg-blue-600' };
        case 'pending':
        default:
            return { label: 'Belum Disetujui', badgeClass: 'bg-amber-700 text-white', dotClass: 'bg-amber-700' };
    }
};

export const getDireksiSectionCounts = (record) => {
    const metrics = computeDireksiRecordMetrics(record);
    return [
        {
            code: '01',
            name: 'Trading Cash',
            count: metrics.sections.trading_cash.total,
            approved: metrics.sections.trading_cash.approved,
        },
        {
            code: '02',
            name: 'Hutang Penyedia',
            count: metrics.sections.supplier_debt.total,
            approved: metrics.sections.supplier_debt.approved,
        },
        {
            code: '03',
            name: 'Ekspedisi',
            count: metrics.sections.expedition_debt.total,
            approved: metrics.sections.expedition_debt.approved,
        },
        {
            code: '04',
            name: 'Operasional',
            count: metrics.sections.operational.total,
            approved: metrics.sections.operational.approved,
        },
        {
            code: '05',
            name: 'Pengajuan CN',
            count: metrics.sections.cn.total,
            approved: metrics.sections.cn.approved,
        },
        {
            code: '06',
            name: 'Pabrikan',
            count: metrics.sections.pabrikan.total,
            approved: metrics.sections.pabrikan.approved,
        },
    ];
};

export const getLogActionMeta = (action) => {
    switch (action) {
        case 'item_approved':
        case 'all_approved':
        case 'approved':
            return { label: 'Disetujui (ON)', badgeClass: 'bg-emerald-700 text-white', dotClass: 'bg-emerald-700' };
        case 'item_unapproved':
        case 'all_unapproved':
            return { label: 'Dimatikan (OFF)', badgeClass: 'bg-slate-700 text-white', dotClass: 'bg-slate-600' };
        case 'updated':
            return { label: 'Diperbarui', badgeClass: 'bg-slate-700 text-white', dotClass: 'bg-slate-600' };
        case 'submitted':
        default:
            return { label: 'Diajukan', badgeClass: 'bg-blue-600 text-white', dotClass: 'bg-blue-600' };
    }
};
