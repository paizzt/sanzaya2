import React, { useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import CustomSelect from '@/Components/CustomSelect';
import CustomDatePicker from '@/Components/CustomDatePicker';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import {
    computeDireksiTotals,
    createCnRow,
    createExpeditionDebtRow,
    createOperationalGroup,
    createOperationalRow,
    createPabrikanRow,
    createSupplierDebtRow,
    createTradingCashRow,
    DEFAULT_OPERATIONAL_GROUPS,
    formatQty,
    formatRupiah,
    resolveSupplierDebtFromComparisons,
    toNumber,
} from '@/Utils/direksiFormat';
import { ArrowLeft, Calendar, ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

function formatDigitsId(raw, allowDecimal = false) {
    if (raw === null || raw === undefined || raw === '') {
        return '';
    }
    let str = String(raw).trim();
    if (allowDecimal) {
        if (/^\d+\.\d+$/.test(str)) {
            str = str.replace('.', ',');
        }
        const hasComma = str.includes(',');
        const [intRaw, decRaw = ''] = str.split(',', 2);
        const intDigits = intRaw.replace(/[^0-9]/g, '');
        const decDigits = decRaw.replace(/[^0-9]/g, '').slice(0, 2);
        if (!intDigits && !hasComma) {
            return '';
        }
        const formattedInt = (intDigits || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return hasComma ? `${formattedInt},${decDigits}` : formattedInt;
    }
    if (/^\d+\.\d+$/.test(str)) {
        str = str.split('.')[0];
    } else if (str.includes(',')) {
        str = str.split(',')[0];
    }
    const digits = str.replace(/[^0-9]/g, '');
    if (!digits) {
        return '';
    }
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function toInitialDecimalField(raw) {
    const num = Number(raw);
    if (!raw || !Number.isFinite(num) || num === 0) {
        return '';
    }
    const rounded = Math.round(num * 100) / 100;
    if (Math.abs(rounded - Math.trunc(rounded)) > 0.0001) {
        return rounded.toFixed(2).replace('.', ',');
    }
    return String(Math.round(rounded));
}

function RupiahField({
    value,
    onChange,
    placeholder = '0',
    ariaLabel,
    id,
    compact = false,
    allowDecimal = false,
}) {
    const handleChange = (e) => {
        const raw = e.target.value;
        if (allowDecimal) {
            const hasComma = raw.includes(',');
            const [intRaw, decRaw = ''] = raw.split(',', 2);
            const intDigits = intRaw.replace(/[^0-9]/g, '');
            const decDigits = decRaw.replace(/[^0-9]/g, '').slice(0, 2);
            if (!intDigits && !hasComma) {
                onChange('');
                return;
            }
            onChange(hasComma ? `${intDigits || '0'},${decDigits}` : intDigits);
            return;
        }
        const digits = raw.split(',')[0].replace(/[^0-9]/g, '');
        onChange(digits);
    };

    return (
        <div className="relative w-full">
            <span
                className={`absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-600 font-semibold pointer-events-none select-none ${
                    compact ? 'text-xs' : 'text-xs sm:text-sm'
                }`}
            >
                Rp
            </span>
            <input
                id={id}
                type="text"
                inputMode={allowDecimal ? 'decimal' : 'numeric'}
                aria-label={ariaLabel}
                value={formatDigitsId(value, allowDecimal)}
                onChange={handleChange}
                placeholder={placeholder}
                className={`w-full text-right tabular-nums bg-white text-slate-900 border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600 ${
                    compact ? 'pl-8 pr-2.5 py-1.5 text-xs min-h-[36px]' : 'pl-9 pr-3 py-2 text-sm min-h-[44px]'
                }`}
            />
        </div>
    );
}

const inputCls =
    'w-full min-h-[44px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600';
const cellInputCls =
    'w-full min-h-[36px] px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600';

const isBlankTradingCashRow = (row) =>
    !row?.draft_item_id &&
    !String(row?.nama_outlet || '').trim() &&
    !String(row?.nama_produk || '').trim() &&
    !String(row?.penyedia || '').trim() &&
    !String(row?.satuan || '').trim() &&
    !String(row?.qty || '').trim() &&
    !String(row?.total_pengajuan || '').trim();

const isBlankSupplierDebtRow = (row) =>
    !row?.draft_item_id &&
    !String(row?.nama_penyedia || '').trim() &&
    !String(row?.total_hutang || '').trim() &&
    !String(row?.rencana_realisasi || '').trim() &&
    !String(row?.keterangan || '').trim();

const isBlankExpeditionDebtRow = (row) =>
    !row?.draft_item_id &&
    !String(row?.nama_ekspedisi || '').trim() &&
    !String(row?.total_hutang || '').trim();

const isBlankPabrikanRow = (row) =>
    !row?.draft_item_id &&
    !String(row?.penyedia || '').trim() &&
    !String(row?.dp || '').trim() &&
    !String(row?.pelunasan || '').trim() &&
    !String(row?.keterangan || '').trim();

const isBlankCnRow = (row) =>
    !row?.draft_item_id &&
    !String(row?.nama_tujuan || '').trim() &&
    !String(row?.nilai_inv || '').trim() &&
    !String(row?.nilai_cn || '').trim() &&
    !String(row?.keterangan || '').trim();

function draftToFormRow(draft, hutangComparisons, fallbackDate) {
    const p = draft?.payload || {};
    const draftId = Number(draft.id);
    if (draft.section === 'trading_cash') {
        return {
            draft_item_id: draftId,
            tanggal_pengajuan: p.tanggal_pengajuan || draft.draft_date || fallbackDate || '',
            nama_outlet: p.nama_outlet || '',
            nama_produk: p.nama_produk || '',
            qty: p.qty !== null && p.qty !== undefined && Number(p.qty) !== 0 ? String(p.qty) : '',
            satuan: p.satuan || '',
            penyedia: p.penyedia || '',
            total_pengajuan: p.total_pengajuan ? String(Math.round(Number(p.total_pengajuan))) : '',
        };
    }
    if (draft.section === 'supplier_debt') {
        const resolved = resolveSupplierDebtFromComparisons(p, hutangComparisons);
        return {
            draft_item_id: draftId,
            nama_penyedia: p.nama_penyedia || '',
            total_hutang: toInitialDecimalField(resolved.totalHutang),
            rencana_realisasi: toInitialDecimalField(p.rencana_realisasi),
            keterangan: p.keterangan || '',
        };
    }
    if (draft.section === 'expedition_debt') {
        return {
            draft_item_id: draftId,
            nama_ekspedisi: p.nama_ekspedisi || '',
            total_hutang: p.total_hutang ? String(Math.round(Number(p.total_hutang))) : '',
        };
    }
    if (draft.section === 'pabrikan') {
        return {
            draft_item_id: draftId,
            penyedia: p.penyedia || '',
            dp: toInitialDecimalField(p.dp),
            pelunasan: toInitialDecimalField(p.pelunasan),
            keterangan: p.keterangan || '',
        };
    }
    return {
        draft_item_id: draftId,
        nama_tujuan: p.nama_tujuan || '',
        nilai_inv: toInitialDecimalField(p.nilai_inv),
        tanggal_bayar: p.tanggal_bayar || draft.draft_date || '',
        nilai_cn: toInitialDecimalField(p.nilai_cn),
        metode_bayar: p.metode_bayar === 'CASH' ? 'CASH' : 'TF',
        keterangan: p.keterangan || '',
    };
}

export default function Form({
    auth,
    mode = 'create',
    direksiRequest = null,
    draftItems = [],
    canAccessPurchase = false,
    canAccessMarketingSupport = false,
    companies = [],
    providers = [],
    outlets = [],
    products = [],
    hutangComparisons = [],
    defaultCompany = 'PT Sanzaya Medika Pratama',
    defaultBudgetDate = '',
    defaultOperationalGroups = DEFAULT_OPERATIONAL_GROUPS,
}) {
    const currentAuth = auth || usePage().props.auth;
    const isEdit = mode === 'edit' && Boolean(direksiRequest?.id);
    const [draftFilter, setDraftFilter] = useState('all');
    const [showDraftPicker, setShowDraftPicker] = useState(draftItems.length > 0);
    const [draftDateToggles, setDraftDateToggles] = useState({});
    const [activeSections, setActiveSections] = useState(() => {
        if (isEdit && direksiRequest) {
            const map = {
                trading_cash:
                    Array.isArray(direksiRequest.trading_cash_items) &&
                    direksiRequest.trading_cash_items.length > 0,
                supplier_debt:
                    Array.isArray(direksiRequest.supplier_debt_items) &&
                    direksiRequest.supplier_debt_items.length > 0,
                expedition_debt:
                    Array.isArray(direksiRequest.expedition_debt_items) &&
                    direksiRequest.expedition_debt_items.length > 0,
                operational:
                    Array.isArray(direksiRequest.operational_groups) &&
                    direksiRequest.operational_groups.length > 0,
                cn:
                    Array.isArray(direksiRequest.cn_items) &&
                    direksiRequest.cn_items.length > 0,
                pabrikan:
                    Array.isArray(direksiRequest.pabrikan_items) &&
                    direksiRequest.pabrikan_items.length > 0,
            };
            if (Object.values(map).some(Boolean)) {
                return map;
            }
        }
        return {
            trading_cash: true,
            supplier_debt: true,
            expedition_debt: true,
            operational: true,
            cn: true,
            pabrikan: true,
        };
    });

    const buildInitialOperationalGroups = () => {
        const saved = Array.isArray(direksiRequest?.operational_groups)
            ? direksiRequest.operational_groups
            : [];
        if (saved.length > 0) {
            return saved.map((g) => ({
                title: g.title || '',
                items:
                    Array.isArray(g.items) && g.items.length > 0
                        ? g.items.map((r) => ({
                              keterangan: r.keterangan || '',
                              nominal: r.nominal ? String(Math.round(Number(r.nominal))) : '',
                              keterangan_tambahan: r.keterangan_tambahan || '',
                          }))
                        : [createOperationalRow()],
            }));
        }
        if (isEdit) {
            return [];
        }
        return (defaultOperationalGroups || DEFAULT_OPERATIONAL_GROUPS).map((title) =>
            createOperationalGroup(title, true)
        );
    };

    const { data, setData, post, put, processing, errors } = useForm({
        company_name: direksiRequest?.company_name || defaultCompany,
        budget_date: direksiRequest?.budget_date || defaultBudgetDate || dayjs().format('YYYY-MM-DD'),
        current_balance: direksiRequest?.current_balance
            ? String(Math.round(Number(direksiRequest.current_balance)))
            : '',
        notes: direksiRequest?.notes || '',
        trading_cash_items:
            Array.isArray(direksiRequest?.trading_cash_items) && direksiRequest.trading_cash_items.length > 0
                ? direksiRequest.trading_cash_items.map((r) => ({
                      draft_item_id: r.draft_item_id ? Number(r.draft_item_id) : null,
                      tanggal_pengajuan: r.tanggal_pengajuan || '',
                      nama_outlet: r.nama_outlet || '',
                      nama_produk: r.nama_produk || '',
                      qty: r.qty !== null && r.qty !== undefined && r.qty !== 0 ? String(r.qty) : '',
                      satuan: r.satuan || '',
                      penyedia: r.penyedia || '',
                      total_pengajuan: r.total_pengajuan ? String(Math.round(Number(r.total_pengajuan))) : '',
                  }))
                : isEdit
                  ? []
                  : [createTradingCashRow(defaultBudgetDate || dayjs().format('YYYY-MM-DD'))],
        supplier_debt_items:
            Array.isArray(direksiRequest?.supplier_debt_items) && direksiRequest.supplier_debt_items.length > 0
                ? direksiRequest.supplier_debt_items.map((r) => {
                      const resolved = resolveSupplierDebtFromComparisons(r, hutangComparisons);
                      return {
                          draft_item_id: r.draft_item_id ? Number(r.draft_item_id) : null,
                          nama_penyedia: r.nama_penyedia || '',
                          total_hutang: toInitialDecimalField(resolved.totalHutang),
                          rencana_realisasi: toInitialDecimalField(r.rencana_realisasi),
                          keterangan: r.keterangan || '',
                      };
                  })
                : isEdit
                  ? []
                  : [createSupplierDebtRow()],
        expedition_debt_items:
            Array.isArray(direksiRequest?.expedition_debt_items) && direksiRequest.expedition_debt_items.length > 0
                ? direksiRequest.expedition_debt_items.map((r) => ({
                      draft_item_id: r.draft_item_id ? Number(r.draft_item_id) : null,
                      nama_ekspedisi: r.nama_ekspedisi || '',
                      total_hutang: r.total_hutang ? String(Math.round(Number(r.total_hutang))) : '',
                  }))
                : isEdit
                  ? []
                  : [createExpeditionDebtRow()],
        operational_groups: buildInitialOperationalGroups(),
        cn_items:
            Array.isArray(direksiRequest?.cn_items) && direksiRequest.cn_items.length > 0
                ? direksiRequest.cn_items.map((r) => ({
                      draft_item_id: r.draft_item_id ? Number(r.draft_item_id) : null,
                      nama_tujuan: r.nama_tujuan || '',
                      nilai_inv: toInitialDecimalField(r.nilai_inv),
                      tanggal_bayar: r.tanggal_bayar || '',
                      nilai_cn: toInitialDecimalField(r.nilai_cn),
                      metode_bayar: r.metode_bayar === 'CASH' ? 'CASH' : 'TF',
                      keterangan: r.keterangan || '',
                  }))
                : isEdit
                  ? []
                  : [createCnRow()],
        pabrikan_items:
            Array.isArray(direksiRequest?.pabrikan_items) && direksiRequest.pabrikan_items.length > 0
                ? direksiRequest.pabrikan_items.map((r) => ({
                      draft_item_id: r.draft_item_id ? Number(r.draft_item_id) : null,
                      penyedia: r.penyedia || '',
                      dp: toInitialDecimalField(r.dp),
                      pelunasan: toInitialDecimalField(r.pelunasan),
                      keterangan: r.keterangan || '',
                  }))
                : isEdit
                  ? []
                  : [createPabrikanRow()],
    });

    const resolvedSupplierDebtItems = useMemo(
        () =>
            data.supplier_debt_items.map((row) => {
                const resolved = resolveSupplierDebtFromComparisons(row, hutangComparisons);
                return resolved.fromComparison
                    ? { ...row, total_hutang: resolved.totalHutang }
                    : row;
            }),
        [data.supplier_debt_items, hutangComparisons]
    );

    const totals = useMemo(
        () =>
            computeDireksiTotals({
                tradingCashItems: data.trading_cash_items,
                supplierDebtItems: resolvedSupplierDebtItems,
                expeditionDebtItems: data.expedition_debt_items,
                operationalGroups: data.operational_groups,
                cnItems: data.cn_items,
                pabrikanItems: data.pabrikan_items,
                currentBalance: data.current_balance,
            }),
        [
            data.trading_cash_items,
            resolvedSupplierDebtItems,
            data.expedition_debt_items,
            data.operational_groups,
            data.cn_items,
            data.pabrikan_items,
            data.current_balance,
        ]
    );

    const companyOptions = useMemo(() => {
        const list = Array.from(new Set([data.company_name, ...companies].filter(Boolean)));
        return list.map((name) => ({ value: name, label: name }));
    }, [companies, data.company_name]);

    const selectedDraftIds = useMemo(() => {
        const ids = new Set();
        (data.trading_cash_items || []).forEach((r) => {
            if (r?.draft_item_id) ids.add(Number(r.draft_item_id));
        });
        (data.supplier_debt_items || []).forEach((r) => {
            if (r?.draft_item_id) ids.add(Number(r.draft_item_id));
        });
        (data.expedition_debt_items || []).forEach((r) => {
            if (r?.draft_item_id) ids.add(Number(r.draft_item_id));
        });
        (data.pabrikan_items || []).forEach((r) => {
            if (r?.draft_item_id) ids.add(Number(r.draft_item_id));
        });
        (data.cn_items || []).forEach((r) => {
            if (r?.draft_item_id) ids.add(Number(r.draft_item_id));
        });
        return ids;
    }, [
        data.trading_cash_items,
        data.supplier_debt_items,
        data.expedition_debt_items,
        data.pabrikan_items,
        data.cn_items,
    ]);

    const draftBuckets = useMemo(() => {
        const tc = [];
        const sd = [];
        const ed = [];
        const pab = [];
        const cn = [];
        (draftItems || []).forEach((item) => {
            if (item.section === 'trading_cash') tc.push(item);
            else if (item.section === 'supplier_debt') sd.push(item);
            else if (item.section === 'expedition_debt') ed.push(item);
            else if (item.section === 'pabrikan') pab.push(item);
            else if (item.section === 'cn') cn.push(item);
        });
        return { tc, sd, ed, pab, cn };
    }, [draftItems]);

    const visibleDrafts = useMemo(() => {
        if (draftFilter === 'trading_cash') return draftBuckets.tc;
        if (draftFilter === 'supplier_debt') return draftBuckets.sd;
        if (draftFilter === 'expedition_debt') return draftBuckets.ed;
        if (draftFilter === 'pabrikan') return draftBuckets.pab;
        if (draftFilter === 'cn') return draftBuckets.cn;
        return draftItems || [];
    }, [draftFilter, draftBuckets, draftItems]);

    const visibleDraftDateGroups = useMemo(() => {
        const map = new Map();
        (visibleDrafts || []).forEach((item) => {
            const key = item?.draft_date || 'undated';
            if (!map.has(key)) {
                map.set(key, {
                    dateKey: key,
                    date: item?.draft_date || null,
                    items: [],
                    totalAmount: 0,
                    tc: 0,
                    sd: 0,
                    ed: 0,
                    pab: 0,
                    cn: 0,
                });
            }
            const g = map.get(key);
            g.items.push(item);
            g.totalAmount = Math.round((g.totalAmount + toNumber(item.amount)) * 100) / 100;
            if (item.section === 'trading_cash') g.tc += 1;
            else if (item.section === 'supplier_debt') g.sd += 1;
            else if (item.section === 'expedition_debt') g.ed += 1;
            else if (item.section === 'pabrikan') g.pab += 1;
            else if (item.section === 'cn') g.cn += 1;
        });

        return Array.from(map.values()).sort((a, b) => {
            if (a.date === b.date) return 0;
            if (!a.date) return 1;
            if (!b.date) return -1;
            return b.date.localeCompare(a.date);
        });
    }, [visibleDrafts]);

    const isDraftDateExpanded = (dateKey, idx, hasSelected) => {
        if (Object.prototype.hasOwnProperty.call(draftDateToggles, dateKey)) {
            return Boolean(draftDateToggles[dateKey]);
        }
        return idx === 0 || hasSelected || visibleDraftDateGroups.length <= 2;
    };

    const toggleDraftDateExpand = (dateKey, currentOpen) => {
        setDraftDateToggles((prev) => ({ ...prev, [dateKey]: !currentOpen }));
    };

    const selectedDraftSummary = useMemo(() => {
        let count = 0;
        let amount = 0;
        (draftItems || []).forEach((item) => {
            if (selectedDraftIds.has(Number(item.id))) {
                count += 1;
                amount += toNumber(item.amount);
            }
        });
        return { count, amount: Math.round(amount * 100) / 100 };
    }, [draftItems, selectedDraftIds]);

    const applyDraftSelectionBatch = (targetItems, shouldSelect) => {
        if (!Array.isArray(targetItems) || targetItems.length === 0) return;

        if (shouldSelect) {
            const sectionsToEnable = {};
            targetItems.forEach((draft) => {
                if (draft?.section) sectionsToEnable[draft.section] = true;
            });
            if (Object.keys(sectionsToEnable).length > 0) {
                setActiveSections((prev) => ({ ...prev, ...sectionsToEnable }));
            }
        }

        setData((prev) => {
            let nextTc = [...(prev.trading_cash_items || [])];
            let nextSd = [...(prev.supplier_debt_items || [])];
            let nextEd = [...(prev.expedition_debt_items || [])];
            let nextPab = [...(prev.pabrikan_items || [])];
            let nextCn = [...(prev.cn_items || [])];

            const tcAdds = [];
            const sdAdds = [];
            const edAdds = [];
            const pabAdds = [];
            const cnAdds = [];
            const removeIds = new Set();

            targetItems.forEach((draft) => {
                const id = Number(draft.id);
                if (shouldSelect) {
                    if (draft.section === 'trading_cash' && !nextTc.some((r) => Number(r?.draft_item_id) === id)) {
                        tcAdds.push(draftToFormRow(draft, hutangComparisons, prev.budget_date));
                    } else if (draft.section === 'supplier_debt' && !nextSd.some((r) => Number(r?.draft_item_id) === id)) {
                        sdAdds.push(draftToFormRow(draft, hutangComparisons, prev.budget_date));
                    } else if (draft.section === 'expedition_debt' && !nextEd.some((r) => Number(r?.draft_item_id) === id)) {
                        edAdds.push(draftToFormRow(draft, hutangComparisons, prev.budget_date));
                    } else if (draft.section === 'pabrikan' && !nextPab.some((r) => Number(r?.draft_item_id) === id)) {
                        pabAdds.push(draftToFormRow(draft, hutangComparisons, prev.budget_date));
                    } else if (draft.section === 'cn' && !nextCn.some((r) => Number(r?.draft_item_id) === id)) {
                        cnAdds.push(draftToFormRow(draft, hutangComparisons, prev.budget_date));
                    }
                } else {
                    removeIds.add(id);
                }
            });

            if (shouldSelect) {
                if (tcAdds.length > 0) {
                    const nonBlank = nextTc.filter((r) => !isBlankTradingCashRow(r));
                    nextTc = [...nonBlank, ...tcAdds];
                }
                if (sdAdds.length > 0) {
                    const nonBlank = nextSd.filter((r) => !isBlankSupplierDebtRow(r));
                    nextSd = [...nonBlank, ...sdAdds];
                }
                if (edAdds.length > 0) {
                    const nonBlank = nextEd.filter((r) => !isBlankExpeditionDebtRow(r));
                    nextEd = [...nonBlank, ...edAdds];
                }
                if (pabAdds.length > 0) {
                    const nonBlank = nextPab.filter((r) => !isBlankPabrikanRow(r));
                    nextPab = [...nonBlank, ...pabAdds];
                }
                if (cnAdds.length > 0) {
                    const nonBlank = nextCn.filter((r) => !isBlankCnRow(r));
                    nextCn = [...nonBlank, ...cnAdds];
                }
            } else if (removeIds.size > 0) {
                nextTc = nextTc.filter((r) => !removeIds.has(Number(r?.draft_item_id || 0)));
                nextSd = nextSd.filter((r) => !removeIds.has(Number(r?.draft_item_id || 0)));
                nextEd = nextEd.filter((r) => !removeIds.has(Number(r?.draft_item_id || 0)));
                nextPab = nextPab.filter((r) => !removeIds.has(Number(r?.draft_item_id || 0)));
                nextCn = nextCn.filter((r) => !removeIds.has(Number(r?.draft_item_id || 0)));
            }

            return {
                ...prev,
                trading_cash_items: nextTc,
                supplier_debt_items: nextSd,
                expedition_debt_items: nextEd,
                pabrikan_items: nextPab,
                cn_items: nextCn,
            };
        });
    };

    const toggleDraftItem = (draft) => {
        const isChecked = selectedDraftIds.has(Number(draft.id));
        applyDraftSelectionBatch([draft], !isChecked);
    };

    const removeSection = (sectionKey) => {
        setActiveSections((prev) => ({ ...prev, [sectionKey]: false }));
        const fieldMap = {
            trading_cash: 'trading_cash_items',
            supplier_debt: 'supplier_debt_items',
            expedition_debt: 'expedition_debt_items',
            operational: 'operational_groups',
            cn: 'cn_items',
            pabrikan: 'pabrikan_items',
        };
        const targetField = fieldMap[sectionKey];
        if (targetField) {
            setData(targetField, []);
        }
    };

    const restoreSection = (sectionKey) => {
        setActiveSections((prev) => ({ ...prev, [sectionKey]: true }));
        setData((prev) => {
            if (sectionKey === 'trading_cash' && (prev.trading_cash_items || []).length === 0) {
                return { ...prev, trading_cash_items: [createTradingCashRow(prev.budget_date)] };
            }
            if (sectionKey === 'supplier_debt' && (prev.supplier_debt_items || []).length === 0) {
                return { ...prev, supplier_debt_items: [createSupplierDebtRow()] };
            }
            if (sectionKey === 'expedition_debt' && (prev.expedition_debt_items || []).length === 0) {
                return { ...prev, expedition_debt_items: [createExpeditionDebtRow()] };
            }
            if (sectionKey === 'operational' && (prev.operational_groups || []).length === 0) {
                return {
                    ...prev,
                    operational_groups: (defaultOperationalGroups || DEFAULT_OPERATIONAL_GROUPS).map(
                        (title) => createOperationalGroup(title, true)
                    ),
                };
            }
            if (sectionKey === 'cn' && (prev.cn_items || []).length === 0) {
                return { ...prev, cn_items: [createCnRow()] };
            }
            if (sectionKey === 'pabrikan' && (prev.pabrikan_items || []).length === 0) {
                return { ...prev, pabrikan_items: [createPabrikanRow()] };
            }
            return prev;
        });
    };

    const updateArrayRow = (field, index, key, value) => {
        const next = data[field].map((row, idx) => (idx === index ? { ...row, [key]: value } : row));
        setData(field, next);
    };

    const updateSupplierDebtName = (index, value) => {
        const nextResolved = resolveSupplierDebtFromComparisons(
            { nama_penyedia: value },
            hutangComparisons
        );
        const next = data.supplier_debt_items.map((row, idx) => {
            if (idx !== index) return row;
            const prevResolved = resolveSupplierDebtFromComparisons(row, hutangComparisons);
            let nextTotal = row.total_hutang;
            if (nextResolved.fromComparison) {
                nextTotal = toInitialDecimalField(nextResolved.totalHutang);
            } else if (prevResolved.fromComparison) {
                nextTotal = '';
            }
            return {
                ...row,
                nama_penyedia: value,
                total_hutang: nextTotal,
            };
        });
        setData('supplier_debt_items', next);
    };

    const addArrayRow = (field, factory) => {
        setData(field, [...data[field], factory()]);
    };

    const removeArrayRow = (field, index) => {
        const filtered = data[field].filter((_, idx) => idx !== index);
        setData(field, filtered);
    };

    const updateOpGroupTitle = (gIdx, value) => {
        const next = data.operational_groups.map((g, idx) => (idx === gIdx ? { ...g, title: value } : g));
        setData('operational_groups', next);
    };

    const updateOpRow = (gIdx, rIdx, key, value) => {
        const next = data.operational_groups.map((g, idx) => {
            if (idx !== gIdx) return g;
            return {
                ...g,
                items: g.items.map((row, i) => (i === rIdx ? { ...row, [key]: value } : row)),
            };
        });
        setData('operational_groups', next);
    };

    const addOpRow = (gIdx) => {
        const next = data.operational_groups.map((g, idx) =>
            idx === gIdx ? { ...g, items: [...g.items, createOperationalRow()] } : g
        );
        setData('operational_groups', next);
    };

    const removeOpRow = (gIdx, rIdx) => {
        const next = data.operational_groups.map((g, idx) => {
            if (idx !== gIdx) return g;
            return { ...g, items: g.items.filter((_, i) => i !== rIdx) };
        });
        setData('operational_groups', next);
    };

    const addOpGroup = () => {
        setData('operational_groups', [...data.operational_groups, createOperationalGroup('', true)]);
    };

    const removeOpGroup = (gIdx) => {
        setData(
            'operational_groups',
            data.operational_groups.filter((_, idx) => idx !== gIdx)
        );
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isEdit) {
            put(route('direksi.update', direksiRequest.id), { preserveScroll: true });
        } else {
            post(route('direksi.store'), { preserveScroll: true });
        }
    };

    const isDeficit = totals.remainingBalance < 0;
    const pageTitle = isEdit ? 'Edit Pengajuan Direksi' : 'Buat Pengajuan Direksi';

    const quickNavItems = [
        { key: 'trading_cash', href: '#seksi-01', code: '01', label: 'Trading Cash', total: totals.totalTradingCash },
        { key: 'supplier_debt', href: '#seksi-02', code: '02', label: 'Hutang Penyedia', total: totals.totalSupplierRealization },
        { key: 'expedition_debt', href: '#seksi-03', code: '03', label: 'Hutang Ekspedisi', total: totals.totalExpeditionDebt },
        { key: 'operational', href: '#seksi-04', code: '04', label: 'Operasional', total: totals.totalOperational },
        { key: 'cn', href: '#seksi-05', code: '05', label: 'Pengajuan CN', total: totals.totalCn },
        { key: 'pabrikan', href: '#seksi-06', code: '06', label: 'Pabrikan', total: totals.totalPabrikan },
    ];
    const hasAnyActiveSection = Object.values(activeSections).some(Boolean);

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={<h2 className="font-semibold text-xl text-slate-900 leading-tight">{pageTitle}</h2>}
        >
            <Head title={pageTitle} />

            <form onSubmit={handleSubmit} className="py-2 space-y-5">
                {/* Top Header */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <Link
                            href={isEdit ? route('direksi.show', direksiRequest.id) : route('direksi.pengajuan')}
                            aria-label="Kembali ke Pengajuan dan Histori"
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                            {isEdit ? 'Edit Pengajuan Anggaran' : 'Pengajuan Kebutuhan Anggaran'}
                        </h1>
                    </div>
                </div>

                {errors.items && (
                    <div
                        role="alert"
                        className="bg-white border-2 border-red-600 rounded-xl p-4 text-sm font-semibold text-red-700"
                    >
                        {errors.items}
                    </div>
                )}

                {/* Metadata Card */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-6 space-y-4">
                    <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2.5">
                        Informasi Umum Anggaran
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <InputLabel htmlFor="direksi-company" value="Perusahaan / PT *" className="text-slate-800 mb-1" />
                            <CustomSelect
                                value={data.company_name}
                                onChange={(val) => setData('company_name', val)}
                                options={companyOptions}
                                className="w-full"
                            />
                            <InputError message={errors.company_name} className="mt-1" />
                        </div>
                        <div>
                            <InputLabel htmlFor="direksi-budget-date" value="Tanggal Anggaran *" className="text-slate-800 mb-1" />
                            <CustomDatePicker
                                id="direksi-budget-date"
                                required
                                value={data.budget_date}
                                onChange={(val) => setData('budget_date', val)}
                                placeholder="Pilih Tanggal Anggaran"
                                className=""
                                inputClassName="min-h-[44px] rounded-lg border-slate-300"
                            />
                            <InputError message={errors.budget_date} className="mt-1" />
                        </div>
                        <div>
                            <InputLabel htmlFor="direksi-balance" value="Saldo Saat Ini (Rp)" className="text-slate-800 mb-1" />
                            <RupiahField
                                id="direksi-balance"
                                ariaLabel="Saldo saat ini dalam rupiah"
                                value={data.current_balance}
                                onChange={(val) => setData('current_balance', val)}
                            />
                            <InputError message={errors.current_balance} className="mt-1" />
                        </div>
                    </div>
                    <div>
                        <InputLabel htmlFor="direksi-notes" value="Catatan Pengaju (Opsional)" className="text-slate-800 mb-1" />
                        <textarea
                            id="direksi-notes"
                            rows="2"
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder="Catatan (opsional)"
                            className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600"
                        />
                        <InputError message={errors.notes} className="mt-1" />
                    </div>
                </div>

                {/* Draft Purchase & Marketing Support Picker */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Draft Purchase & Marketing Support
                            </h2>
                            <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-800 text-xs font-bold tabular-nums">
                                {draftItems.length} item
                            </span>
                            {selectedDraftSummary.count > 0 && (
                                <span className="text-xs sm:text-sm font-bold text-blue-700 tabular-nums">
                                    {selectedDraftSummary.count} dipilih ({formatRupiah(selectedDraftSummary.amount)})
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {draftItems.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setShowDraftPicker((v) => !v)}
                                    aria-expanded={showDraftPicker}
                                    className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                    <span>{showDraftPicker ? 'Tutup' : 'Pilih Draft'}</span>
                                    {showDraftPicker ? (
                                        <ChevronUp className="w-4 h-4" />
                                    ) : (
                                        <ChevronDown className="w-4 h-4" />
                                    )}
                                </button>
                            )}
                        </div>
                    </div>

                    {draftItems.length === 0 ? (
                        <div className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <p className="text-xs sm:text-sm text-slate-600">
                                Belum ada draft sementara dari Purchase atau Marketing Support.
                            </p>
                            {(canAccessPurchase || canAccessMarketingSupport) && (
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    {canAccessPurchase && (
                                        <Link
                                            href={route('direksi.purchase.index')}
                                            className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center"
                                        >
                                            Input Purchase
                                        </Link>
                                    )}
                                    {canAccessMarketingSupport && (
                                        <Link
                                            href={route('direksi.marketing-support.index')}
                                            className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center"
                                        >
                                            Input Marketing Support
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        showDraftPicker && (
                            <div className="p-4 sm:p-5 space-y-3">
                                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
                                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
                                        {[
                                            { key: 'all', label: `Semua (${draftItems.length})` },
                                            {
                                                key: 'trading_cash',
                                                label: `Purchase: Trading Cash (${draftBuckets.tc.length})`,
                                            },
                                            {
                                                key: 'supplier_debt',
                                                label: `Purchase: Hutang (${draftBuckets.sd.length})`,
                                            },
                                            {
                                                key: 'expedition_debt',
                                                label: `Purchase: Ekspedisi (${draftBuckets.ed.length})`,
                                            },
                                            {
                                                key: 'pabrikan',
                                                label: `Purchase: Pabrikan (${draftBuckets.pab.length})`,
                                            },
                                            {
                                                key: 'cn',
                                                label: `Marketing: CN (${draftBuckets.cn.length})`,
                                            },
                                        ].map((tab) => {
                                            const active = draftFilter === tab.key;
                                            return (
                                                <button
                                                    key={tab.key}
                                                    type="button"
                                                    onClick={() => setDraftFilter(tab.key)}
                                                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                                                        active
                                                            ? 'bg-blue-600 text-white'
                                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {tab.label}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {visibleDrafts.length > 0 && (
                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => applyDraftSelectionBatch(visibleDrafts, true)}
                                                className="flex-1 sm:flex-none min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
                                            >
                                                Centang Semua
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => applyDraftSelectionBatch(visibleDrafts, false)}
                                                className="flex-1 sm:flex-none min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
                                            >
                                                Batal Pilih
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {visibleDraftDateGroups.length === 0 ? (
                                    <div className="py-6 px-4 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl text-xs font-semibold text-slate-600">
                                        Tidak ada item draft pada kategori ini.
                                    </div>
                                ) : (
                                    <div className="max-h-[480px] overflow-y-auto space-y-2.5 pr-0.5">
                                        {visibleDraftDateGroups.map((group, gIdx) => {
                                            const selectedInGroup = group.items.filter((it) =>
                                                selectedDraftIds.has(Number(it.id))
                                            ).length;
                                            const allSelected =
                                                group.items.length > 0 &&
                                                selectedInGroup === group.items.length;
                                            const someSelected =
                                                selectedInGroup > 0 && !allSelected;
                                            const expanded = isDraftDateExpanded(
                                                group.dateKey,
                                                gIdx,
                                                selectedInGroup > 0
                                            );
                                            const dateLabel = group.date
                                                ? dayjs(group.date).format('DD MMM YYYY')
                                                : 'Tanpa Tanggal';
                                            const weekday = group.date
                                                ? dayjs(group.date).format('dddd')
                                                : '';
                                            const countsSummary = [
                                                group.tc > 0 ? `TC: ${group.tc}` : null,
                                                group.sd > 0 ? `Hutang: ${group.sd}` : null,
                                                group.ed > 0 ? `Ekspedisi: ${group.ed}` : null,
                                                group.pab > 0 ? `Pabrikan: ${group.pab}` : null,
                                                group.cn > 0 ? `CN: ${group.cn}` : null,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ');

                                            return (
                                                <div
                                                    key={group.dateKey}
                                                    className={`border rounded-xl overflow-hidden ${
                                                        allSelected
                                                            ? 'border-blue-400 bg-white'
                                                            : 'border-slate-200 bg-white'
                                                    }`}
                                                >
                                                    <div
                                                        className={`px-3 py-2.5 flex items-center gap-2.5 border-b ${
                                                            expanded
                                                                ? 'border-slate-200'
                                                                : 'border-transparent'
                                                        } ${
                                                            allSelected
                                                                ? 'bg-blue-50/70'
                                                                : 'bg-slate-50'
                                                        }`}
                                                    >
                                                        <label className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center shrink-0 cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                aria-label={`Pilih semua draft tanggal ${dateLabel}`}
                                                                checked={allSelected}
                                                                ref={(el) => {
                                                                    if (el) {
                                                                        el.indeterminate = someSelected;
                                                                    }
                                                                }}
                                                                onChange={() =>
                                                                    applyDraftSelectionBatch(
                                                                        group.items,
                                                                        !allSelected
                                                                    )
                                                                }
                                                                className="w-5 h-5 rounded border-slate-400 text-blue-600 focus:ring-blue-600 cursor-pointer"
                                                            />
                                                        </label>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                toggleDraftDateExpand(
                                                                    group.dateKey,
                                                                    expanded
                                                                )
                                                            }
                                                            aria-expanded={expanded}
                                                            className="flex-1 min-w-0 text-left flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg py-0.5"
                                                        >
                                                            <div className="min-w-0">
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <Calendar
                                                                        className="w-4 h-4 text-blue-700 shrink-0"
                                                                        aria-hidden="true"
                                                                    />
                                                                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                                                                        {dateLabel}
                                                                    </span>
                                                                    {weekday && (
                                                                        <span className="text-xs text-slate-600">
                                                                            {weekday}
                                                                        </span>
                                                                    )}
                                                                    <span className="text-xs font-bold text-blue-700 tabular-nums">
                                                                        ({selectedInGroup}/
                                                                        {group.items.length} dipilih)
                                                                    </span>
                                                                </div>
                                                                {countsSummary && (
                                                                    <div className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                                                                        {countsSummary}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                                                                <span className="text-sm font-black text-slate-900 tabular-nums">
                                                                    {formatRupiah(group.totalAmount)}
                                                                </span>
                                                                {expanded ? (
                                                                    <ChevronUp className="w-4 h-4 text-slate-600 shrink-0" />
                                                                ) : (
                                                                    <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" />
                                                                )}
                                                            </div>
                                                        </button>
                                                    </div>

                                                    {expanded && (
                                                        <div className="p-2.5 space-y-2 bg-white">
                                                            {group.items.map((draft) => {
                                                                const isChecked =
                                                                    selectedDraftIds.has(
                                                                        Number(draft.id)
                                                                    );
                                                                const p = draft.payload || {};
                                                                let sectionLabel = '05 CN';
                                                                let sourceLabel =
                                                                    'Marketing Support';
                                                                let title = p.nama_tujuan || '-';
                                                                let subDetail = [
                                                                    p.nilai_inv
                                                                        ? `INV ${formatRupiah(p.nilai_inv)}`
                                                                        : null,
                                                                    p.metode_bayar === 'CASH'
                                                                        ? 'CASH'
                                                                        : 'TF',
                                                                    p.keterangan || null,
                                                                ]
                                                                    .filter(Boolean)
                                                                    .join(' · ');

                                                                if (
                                                                    draft.section === 'trading_cash'
                                                                ) {
                                                                    sectionLabel = '01 Trading Cash';
                                                                    sourceLabel = 'Purchase';
                                                                    title =
                                                                        p.nama_produk ||
                                                                        p.nama_outlet ||
                                                                        '-';
                                                                    subDetail = [
                                                                        p.nama_outlet &&
                                                                        p.nama_produk
                                                                            ? p.nama_outlet
                                                                            : null,
                                                                        p.penyedia || null,
                                                                        Number(p.qty) > 0
                                                                            ? `${formatQty(p.qty)} ${p.satuan || ''}`.trim()
                                                                            : null,
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(' · ');
                                                                } else if (
                                                                    draft.section ===
                                                                    'supplier_debt'
                                                                ) {
                                                                    sectionLabel =
                                                                        '02 Hutang Penyedia';
                                                                    sourceLabel = 'Purchase';
                                                                    title = p.nama_penyedia || '-';
                                                                    const debt =
                                                                        resolveSupplierDebtFromComparisons(
                                                                            p,
                                                                            hutangComparisons
                                                                        );
                                                                    subDetail = [
                                                                        debt.totalHutang > 0
                                                                            ? `Hutang ${formatRupiah(debt.totalHutang)}`
                                                                            : null,
                                                                        p.keterangan || null,
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(' · ');
                                                                } else if (
                                                                    draft.section ===
                                                                    'expedition_debt'
                                                                ) {
                                                                    sectionLabel =
                                                                        '03 Hutang Ekspedisi';
                                                                    sourceLabel = 'Purchase';
                                                                    title = p.nama_ekspedisi || '-';
                                                                    subDetail = '';
                                                                } else if (
                                                                    draft.section === 'pabrikan'
                                                                ) {
                                                                    sectionLabel = '06 Pabrikan';
                                                                    sourceLabel = 'Purchase';
                                                                    title = p.penyedia || '-';
                                                                    subDetail = [
                                                                        toNumber(p.dp) > 0
                                                                            ? `DP ${formatRupiah(p.dp)}`
                                                                            : null,
                                                                        toNumber(p.pelunasan) > 0
                                                                            ? `Pelunasan ${formatRupiah(p.pelunasan)}`
                                                                            : null,
                                                                        p.keterangan || null,
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(' · ');
                                                                }

                                                                return (
                                                                    <label
                                                                        key={draft.id}
                                                                        className={`flex items-start gap-3 p-3 rounded-xl border transition-colors cursor-pointer ${
                                                                            isChecked
                                                                                ? 'bg-blue-50/70 border-blue-400'
                                                                                : 'bg-white border-slate-200 hover:bg-slate-50'
                                                                        }`}
                                                                    >
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={isChecked}
                                                                            onChange={() =>
                                                                                toggleDraftItem(
                                                                                    draft
                                                                                )
                                                                            }
                                                                            className="mt-0.5 w-5 h-5 rounded border-slate-400 text-blue-600 focus:ring-blue-600 shrink-0 cursor-pointer"
                                                                        />
                                                                        <div className="flex-1 min-w-0">
                                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                                                                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold whitespace-nowrap">
                                                                                        {sectionLabel}
                                                                                    </span>
                                                                                    <span className="text-[11px] font-semibold text-slate-600">
                                                                                        {sourceLabel}{' '}
                                                                                        ·{' '}
                                                                                        {
                                                                                            draft.creator_name
                                                                                        }
                                                                                    </span>
                                                                                </div>
                                                                                <span className="text-sm font-black text-slate-900 tabular-nums shrink-0">
                                                                                    {formatRupiah(
                                                                                        draft.amount
                                                                                    )}
                                                                                </span>
                                                                            </div>
                                                                            <p className="text-sm font-bold text-slate-900 mt-1 break-words">
                                                                                {title}
                                                                            </p>
                                                                            {subDetail && (
                                                                                <p className="text-xs text-slate-600 mt-0.5 break-words tabular-nums">
                                                                                    {subDetail}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </label>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )
                    )}
                </section>

                {/* Section Quick Jump Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
                    {quickNavItems.map((sec) => {
                        const isActive = Boolean(activeSections[sec.key]);
                        if (!isActive) {
                            return (
                                <button
                                    key={sec.code}
                                    type="button"
                                    onClick={() => restoreSection(sec.key)}
                                    className="bg-slate-50 border border-dashed border-slate-300 hover:border-blue-600 hover:bg-white rounded-xl p-3 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                                >
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                                        {sec.code} {sec.label}
                                    </span>
                                    <span className="text-xs font-semibold text-blue-700 inline-flex items-center gap-1 mt-1">
                                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Tampilkan</span>
                                    </span>
                                </button>
                            );
                        }
                        return (
                            <div
                                key={sec.code}
                                className="relative bg-white border border-slate-200 hover:border-blue-600 rounded-xl transition-colors"
                            >
                                <a
                                    href={sec.href}
                                    className="p-3 pr-9 block focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl"
                                >
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block truncate">
                                        {sec.code} {sec.label}
                                    </span>
                                    <span className="text-sm sm:text-base font-bold text-slate-900 tabular-nums block mt-0.5 truncate">
                                        {formatRupiah(sec.total)}
                                    </span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => removeSection(sec.key)}
                                    title={`Hapus seksi ${sec.code} ${sec.label}`}
                                    aria-label={`Hapus seksi ${sec.code} ${sec.label}`}
                                    className="absolute top-1.5 right-1.5 w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                                >
                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                            </div>
                        );
                    })}
                </div>

                {!hasAnyActiveSection && (
                    <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 text-center text-sm font-semibold text-slate-700">
                        Belum ada nomor seksi yang aktif. Klik salah satu seksi di atas untuk menampilkan dan mulai mengisi.
                    </div>
                )}

                {/* SEKSI 01: TRADING CASH */}
                {activeSections.trading_cash && (
                <section id="seksi-01" className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20">
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                01
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Rencana Pengeluaran Pembayaran Trading Cash
                            </h2>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                                {formatRupiah(totals.totalTradingCash)}
                            </span>
                            <button
                                type="button"
                                onClick={() => removeSection('trading_cash')}
                                aria-label="Hapus seksi 01 Trading Cash"
                                className="min-h-[36px] px-2.5 py-1 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Hapus</span>
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4">
                        {data.trading_cash_items.length === 0 ? (
                            <p className="text-xs text-slate-600 py-2">
                                Belum ada baris Trading Cash.
                            </p>
                        ) : (
                        <>
                        {/* Desktop Table (xl+) */}
                        <div className="hidden xl:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <th className="py-2 pr-2 w-8 text-center">No</th>
                                        <th className="py-2 px-1.5 w-32">Tgl Pengajuan</th>
                                        <th className="py-2 px-1.5">Nama Outlet</th>
                                        <th className="py-2 px-1.5">Nama Produk</th>
                                        <th className="py-2 px-1.5 w-20">Qty</th>
                                        <th className="py-2 px-1.5 w-24">Satuan</th>
                                        <th className="py-2 px-1.5">Penyedia</th>
                                        <th className="py-2 px-1.5 w-40 text-right">Total Pengajuan (Rp)</th>
                                        <th className="py-2 pl-1.5 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {data.trading_cash_items.map((row, idx) => (
                                        <tr key={idx}>
                                            <td className="py-2 pr-2 text-center text-xs font-semibold text-slate-600 tabular-nums">
                                                {idx + 1}
                                            </td>
                                            <td className="py-2 px-1.5">
                                                <CustomDatePicker
                                                    size="sm"
                                                    className=""
                                                    ariaLabel={`Tanggal pengajuan baris ${idx + 1}`}
                                                    value={row.tanggal_pengajuan}
                                                    onChange={(val) =>
                                                        updateArrayRow('trading_cash_items', idx, 'tanggal_pengajuan', val)
                                                    }
                                                    placeholder="Tanggal"
                                                    inputClassName="rounded-lg border-slate-300"
                                                />
                                            </td>
                                            <td className="py-2 px-1.5">
                                                <input
                                                    type="text"
                                                    list="direksi-outlets"
                                                    placeholder="Nama outlet"
                                                    aria-label={`Nama outlet baris ${idx + 1}`}
                                                    value={row.nama_outlet}
                                                    onChange={(e) =>
                                                        updateArrayRow('trading_cash_items', idx, 'nama_outlet', e.target.value)
                                                    }
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 px-1.5">
                                                <input
                                                    type="text"
                                                    list="direksi-products"
                                                    placeholder="Nama produk"
                                                    aria-label={`Nama produk baris ${idx + 1}`}
                                                    value={row.nama_produk}
                                                    onChange={(e) =>
                                                        updateArrayRow('trading_cash_items', idx, 'nama_produk', e.target.value)
                                                    }
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 px-1.5">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    placeholder="0"
                                                    aria-label={`Qty baris ${idx + 1}`}
                                                    value={row.qty}
                                                    onChange={(e) =>
                                                        updateArrayRow('trading_cash_items', idx, 'qty', e.target.value)
                                                    }
                                                    className={`${cellInputCls} text-right tabular-nums`}
                                                />
                                            </td>
                                            <td className="py-2 px-1.5">
                                                <input
                                                    type="text"
                                                    placeholder="Box / Pcs"
                                                    aria-label={`Satuan baris ${idx + 1}`}
                                                    value={row.satuan}
                                                    onChange={(e) =>
                                                        updateArrayRow('trading_cash_items', idx, 'satuan', e.target.value)
                                                    }
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 px-1.5">
                                                <input
                                                    type="text"
                                                    list="direksi-providers"
                                                    placeholder="Penyedia"
                                                    aria-label={`Penyedia baris ${idx + 1}`}
                                                    value={row.penyedia}
                                                    onChange={(e) =>
                                                        updateArrayRow('trading_cash_items', idx, 'penyedia', e.target.value)
                                                    }
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 px-1.5">
                                                <RupiahField
                                                    compact
                                                    ariaLabel={`Total pengajuan baris ${idx + 1}`}
                                                    value={row.total_pengajuan}
                                                    onChange={(val) =>
                                                        updateArrayRow('trading_cash_items', idx, 'total_pengajuan', val)
                                                    }
                                                />
                                            </td>
                                            <td className="py-2 pl-1.5 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        removeArrayRow('trading_cash_items', idx, () =>
                                                            createTradingCashRow(data.budget_date)
                                                        )
                                                    }
                                                    aria-label={`Hapus baris Trading Cash ${idx + 1}`}
                                                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 transition-colors cursor-pointer"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Stacked Cards (phone / tablet / compact laptop < xl) */}
                        <div className="block xl:hidden space-y-3">
                            {data.trading_cash_items.map((row, idx) => (
                                <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                        <span className="text-xs font-bold text-slate-900">Baris #{idx + 1}</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                removeArrayRow('trading_cash_items', idx, () =>
                                                    createTradingCashRow(data.budget_date)
                                                )
                                            }
                                            className="min-h-[36px] px-2.5 text-xs font-semibold text-red-700 bg-white border border-slate-300 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div>
                                            <InputLabel value="Tanggal Pengajuan" className="text-xs text-slate-700 mb-1" />
                                            <CustomDatePicker
                                                className=""
                                                value={row.tanggal_pengajuan}
                                                onChange={(val) =>
                                                    updateArrayRow('trading_cash_items', idx, 'tanggal_pengajuan', val)
                                                }
                                                placeholder="Pilih Tanggal"
                                                inputClassName="min-h-[44px] rounded-lg border-slate-300"
                                            />
                                        </div>
                                        <div>
                                            <InputLabel value="Nama Outlet" className="text-xs text-slate-700 mb-1" />
                                            <input
                                                type="text"
                                                list="direksi-outlets"
                                                placeholder="Nama outlet / RS"
                                                value={row.nama_outlet}
                                                onChange={(e) =>
                                                    updateArrayRow('trading_cash_items', idx, 'nama_outlet', e.target.value)
                                                }
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <InputLabel value="Penyedia" className="text-xs text-slate-700 mb-1" />
                                            <input
                                                type="text"
                                                list="direksi-providers"
                                                placeholder="Nama penyedia"
                                                value={row.penyedia}
                                                onChange={(e) =>
                                                    updateArrayRow('trading_cash_items', idx, 'penyedia', e.target.value)
                                                }
                                                className={inputCls}
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <InputLabel value="Nama Produk" className="text-xs text-slate-700 mb-1" />
                                            <input
                                                type="text"
                                                list="direksi-products"
                                                placeholder="Nama produk / barang"
                                                value={row.nama_produk}
                                                onChange={(e) =>
                                                    updateArrayRow('trading_cash_items', idx, 'nama_produk', e.target.value)
                                                }
                                                className={inputCls}
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <InputLabel value="Qty" className="text-xs text-slate-700 mb-1" />
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    placeholder="0"
                                                    value={row.qty}
                                                    onChange={(e) =>
                                                        updateArrayRow('trading_cash_items', idx, 'qty', e.target.value)
                                                    }
                                                    className={`${inputCls} text-right tabular-nums`}
                                                />
                                            </div>
                                            <div>
                                                <InputLabel value="Satuan" className="text-xs text-slate-700 mb-1" />
                                                <input
                                                    type="text"
                                                    placeholder="Box / Pcs"
                                                    value={row.satuan}
                                                    onChange={(e) =>
                                                        updateArrayRow('trading_cash_items', idx, 'satuan', e.target.value)
                                                    }
                                                    className={inputCls}
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <InputLabel value="Total Pengajuan (Rp)" className="text-xs text-slate-700 mb-1" />
                                            <RupiahField
                                                value={row.total_pengajuan}
                                                onChange={(val) =>
                                                    updateArrayRow('trading_cash_items', idx, 'total_pengajuan', val)
                                                }
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        </>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() =>
                                    addArrayRow('trading_cash_items', () => createTradingCashRow(data.budget_date))
                                }
                                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" /> Tambah Baris Trading Cash
                            </button>
                            <div className="text-right text-sm">
                                <span className="text-slate-600 font-medium mr-2">Total Trading Cash:</span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                    {formatRupiah(totals.totalTradingCash)}
                                </span>
                            </div>
                        </div>
                    </div>
                </section>
                )}

                {/* SEKSI 02: PEMBAYARAN HUTANG PENYEDIA */}
                {activeSections.supplier_debt && (
                <section id="seksi-02" className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20">
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                02
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Pembayaran Hutang Penyedia
                            </h2>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                                Realisasi: {formatRupiah(totals.totalSupplierRealization)}
                            </span>
                            <button
                                type="button"
                                onClick={() => removeSection('supplier_debt')}
                                aria-label="Hapus seksi 02 Hutang Penyedia"
                                className="min-h-[36px] px-2.5 py-1 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Hapus</span>
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4">
                        {data.supplier_debt_items.length === 0 ? (
                            <p className="text-xs text-slate-600 py-2">
                                Belum ada baris Hutang Penyedia.
                            </p>
                        ) : (
                        <>
                        <div className="hidden lg:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <th className="py-2 pr-2 w-8 text-center">No</th>
                                        <th className="py-2 px-2">Nama Penyedia</th>
                                        <th className="py-2 px-2 w-48 text-right">Total Hutang (Rp)</th>
                                        <th className="py-2 px-2 w-48 text-right">Rencana Realisasi (Rp)</th>
                                        <th className="py-2 px-2">Keterangan</th>
                                        <th className="py-2 pl-2 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {data.supplier_debt_items.map((row, idx) => {
                                        const debtMatch = resolveSupplierDebtFromComparisons(
                                            row,
                                            hutangComparisons
                                        );
                                        return (
                                        <tr key={idx}>
                                            <td className="py-2 pr-2 text-center text-xs font-semibold text-slate-600 tabular-nums">
                                                {idx + 1}
                                            </td>
                                            <td className="py-2 px-2">
                                                <input
                                                    type="text"
                                                    list="direksi-providers"
                                                    placeholder="Nama penyedia / vendor"
                                                    value={row.nama_penyedia}
                                                    onChange={(e) =>
                                                        updateSupplierDebtName(idx, e.target.value)
                                                    }
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 px-2">
                                                {debtMatch.fromComparison ? (
                                                    <div className="w-full min-h-[36px] px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-right tabular-nums">
                                                        <div className="text-xs font-semibold text-slate-900">
                                                            {formatRupiah(debtMatch.totalHutang)}
                                                        </div>
                                                        <div className="text-[10px] text-slate-600">
                                                            Otomatis ({debtMatch.count} inv)
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <RupiahField
                                                        compact
                                                        allowDecimal
                                                        ariaLabel={`Total hutang penyedia baris ${idx + 1}`}
                                                        value={row.total_hutang}
                                                        onChange={(val) =>
                                                            updateArrayRow('supplier_debt_items', idx, 'total_hutang', val)
                                                        }
                                                    />
                                                )}
                                            </td>
                                            <td className="py-2 px-2">
                                                <RupiahField
                                                    compact
                                                    allowDecimal
                                                    ariaLabel={`Rencana realisasi baris ${idx + 1}`}
                                                    value={row.rencana_realisasi}
                                                    onChange={(val) =>
                                                        updateArrayRow('supplier_debt_items', idx, 'rencana_realisasi', val)
                                                    }
                                                />
                                            </td>
                                            <td className="py-2 px-2">
                                                <input
                                                    type="text"
                                                    placeholder="No. faktur / jatuh tempo"
                                                    value={row.keterangan}
                                                    onChange={(e) =>
                                                        updateArrayRow('supplier_debt_items', idx, 'keterangan', e.target.value)
                                                    }
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 pl-2 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => removeArrayRow('supplier_debt_items', idx, createSupplierDebtRow)}
                                                    aria-label={`Hapus baris hutang penyedia ${idx + 1}`}
                                                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 transition-colors cursor-pointer"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div className="block lg:hidden space-y-3">
                            {data.supplier_debt_items.map((row, idx) => {
                                const debtMatch = resolveSupplierDebtFromComparisons(
                                    row,
                                    hutangComparisons
                                );
                                return (
                                <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                        <span className="text-xs font-bold text-slate-900">Penyedia #{idx + 1}</span>
                                        <button
                                            type="button"
                                            onClick={() => removeArrayRow('supplier_debt_items', idx, createSupplierDebtRow)}
                                            className="min-h-[36px] px-2.5 text-xs font-semibold text-red-700 bg-white border border-slate-300 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="sm:col-span-2">
                                            <InputLabel value="Nama Penyedia" className="text-xs text-slate-700 mb-1" />
                                            <input
                                                type="text"
                                                list="direksi-providers"
                                                placeholder="Nama penyedia / vendor"
                                                value={row.nama_penyedia}
                                                onChange={(e) =>
                                                    updateSupplierDebtName(idx, e.target.value)
                                                }
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <InputLabel value="Total Hutang (Rp)" className="text-xs text-slate-700 mb-1" />
                                            {debtMatch.fromComparison ? (
                                                <div className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-200 rounded-lg flex items-center justify-between gap-2 tabular-nums">
                                                    <span className="text-[11px] text-slate-600">
                                                        Otomatis ({debtMatch.count} inv)
                                                    </span>
                                                    <span className="text-sm font-semibold text-slate-900">
                                                        {formatRupiah(debtMatch.totalHutang)}
                                                    </span>
                                                </div>
                                            ) : (
                                                <RupiahField
                                                    allowDecimal
                                                    value={row.total_hutang}
                                                    onChange={(val) =>
                                                        updateArrayRow('supplier_debt_items', idx, 'total_hutang', val)
                                                    }
                                                />
                                            )}
                                        </div>
                                        <div>
                                            <InputLabel value="Rencana Realisasi (Rp)" className="text-xs text-slate-700 mb-1" />
                                            <RupiahField
                                                allowDecimal
                                                value={row.rencana_realisasi}
                                                onChange={(val) =>
                                                    updateArrayRow('supplier_debt_items', idx, 'rencana_realisasi', val)
                                                }
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <InputLabel value="Keterangan" className="text-xs text-slate-700 mb-1" />
                                            <input
                                                type="text"
                                                placeholder="No. faktur / catatan"
                                                value={row.keterangan}
                                                onChange={(e) =>
                                                    updateArrayRow('supplier_debt_items', idx, 'keterangan', e.target.value)
                                                }
                                                className={inputCls}
                                            />
                                        </div>
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                        </>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => addArrayRow('supplier_debt_items', createSupplierDebtRow)}
                                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" /> Tambah Baris Hutang Penyedia
                            </button>
                            <div className="flex flex-wrap sm:justify-end gap-x-5 gap-y-1 text-xs sm:text-sm tabular-nums">
                                <span>
                                    <span className="text-slate-600 mr-1.5">Total Hutang:</span>
                                    <strong className="text-slate-800">{formatRupiah(totals.totalSupplierDebt)}</strong>
                                </span>
                                <span>
                                    <span className="text-slate-600 mr-1.5">Rencana Realisasi:</span>
                                    <strong className="text-slate-900">{formatRupiah(totals.totalSupplierRealization)}</strong>
                                </span>
                            </div>
                        </div>
                    </div>
                </section>
                )}

                {/* SEKSI 03: PEMBAYARAN HUTANG EKSPEDISI */}
                {activeSections.expedition_debt && (
                <section id="seksi-03" className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20">
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                03
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Pembayaran Hutang Ekspedisi
                            </h2>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                                {formatRupiah(totals.totalExpeditionDebt)}
                            </span>
                            <button
                                type="button"
                                onClick={() => removeSection('expedition_debt')}
                                aria-label="Hapus seksi 03 Hutang Ekspedisi"
                                className="min-h-[36px] px-2.5 py-1 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Hapus</span>
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4">
                        {data.expedition_debt_items.length === 0 ? (
                            <p className="text-xs text-slate-600 py-2">
                                Belum ada baris Hutang Ekspedisi.
                            </p>
                        ) : (
                        <>
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <th className="py-2 pr-2 w-8 text-center">No</th>
                                        <th className="py-2 px-2">Nama Ekspedisi</th>
                                        <th className="py-2 px-2 w-56 text-right">Total Hutang (Rp)</th>
                                        <th className="py-2 pl-2 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {data.expedition_debt_items.map((row, idx) => (
                                        <tr key={idx}>
                                            <td className="py-2 pr-2 text-center text-xs font-semibold text-slate-600 tabular-nums">
                                                {idx + 1}
                                            </td>
                                            <td className="py-2 px-2">
                                                <input
                                                    type="text"
                                                    placeholder="Nama jasa ekspedisi / kargo"
                                                    value={row.nama_ekspedisi}
                                                    onChange={(e) =>
                                                        updateArrayRow('expedition_debt_items', idx, 'nama_ekspedisi', e.target.value)
                                                    }
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 px-2">
                                                <RupiahField
                                                    compact
                                                    ariaLabel={`Total hutang ekspedisi baris ${idx + 1}`}
                                                    value={row.total_hutang}
                                                    onChange={(val) =>
                                                        updateArrayRow('expedition_debt_items', idx, 'total_hutang', val)
                                                    }
                                                />
                                            </td>
                                            <td className="py-2 pl-2 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => removeArrayRow('expedition_debt_items', idx, createExpeditionDebtRow)}
                                                    aria-label={`Hapus baris ekspedisi ${idx + 1}`}
                                                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 transition-colors cursor-pointer"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="block md:hidden space-y-3">
                            {data.expedition_debt_items.map((row, idx) => (
                                <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                        <span className="text-xs font-bold text-slate-900">Ekspedisi #{idx + 1}</span>
                                        <button
                                            type="button"
                                            onClick={() => removeArrayRow('expedition_debt_items', idx, createExpeditionDebtRow)}
                                            className="min-h-[36px] px-2.5 text-xs font-semibold text-red-700 bg-white border border-slate-300 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                                        </button>
                                    </div>
                                    <div>
                                        <InputLabel value="Nama Ekspedisi" className="text-xs text-slate-700 mb-1" />
                                        <input
                                            type="text"
                                            placeholder="Nama jasa ekspedisi / kargo"
                                            value={row.nama_ekspedisi}
                                            onChange={(e) =>
                                                updateArrayRow('expedition_debt_items', idx, 'nama_ekspedisi', e.target.value)
                                            }
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Total Hutang (Rp)" className="text-xs text-slate-700 mb-1" />
                                        <RupiahField
                                            value={row.total_hutang}
                                            onChange={(val) =>
                                                updateArrayRow('expedition_debt_items', idx, 'total_hutang', val)
                                            }
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                        </>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => addArrayRow('expedition_debt_items', createExpeditionDebtRow)}
                                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" /> Tambah Baris Ekspedisi
                            </button>
                            <div className="text-right text-sm">
                                <span className="text-slate-600 font-medium mr-2">Total Hutang Ekspedisi:</span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                    {formatRupiah(totals.totalExpeditionDebt)}
                                </span>
                            </div>
                        </div>
                    </div>
                </section>
                )}

                {/* SEKSI 04: KEBUTUHAN OPERASIONAL (DYNAMIC SUB-CATEGORIES) */}
                {activeSections.operational && (
                <section id="seksi-04" className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20">
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                04
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Kebutuhan Operasional
                            </h2>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                                {formatRupiah(totals.totalOperational)}
                            </span>
                            <button
                                type="button"
                                onClick={() => removeSection('operational')}
                                aria-label="Hapus seksi 04 Operasional"
                                className="min-h-[36px] px-2.5 py-1 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Hapus</span>
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-5">
                        {data.operational_groups.length === 0 && (
                            <p className="text-xs text-slate-600 py-1">
                                Belum ada sub-kategori operasional.
                            </p>
                        )}
                        {data.operational_groups.map((group, gIdx) => {
                            const groupTotal = (group.items || []).reduce((s, r) => s + toNumber(r.nominal), 0);
                            return (
                                <div key={gIdx} className="border border-slate-200 rounded-xl overflow-hidden">
                                    <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <input
                                            type="text"
                                            value={group.title}
                                            onChange={(e) => updateOpGroupTitle(gIdx, e.target.value)}
                                            placeholder="Nama sub-kategori operasional (mis. Gaji & Utilitas)"
                                            aria-label={`Nama sub-kategori operasional ${gIdx + 1}`}
                                            className="flex-1 min-h-[38px] px-3 py-1.5 text-xs sm:text-sm font-bold uppercase text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600"
                                        />
                                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                                            <span className="text-xs font-bold text-slate-700 tabular-nums">
                                                {formatRupiah(groupTotal)}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => removeOpGroup(gIdx)}
                                                className="min-h-[36px] px-2.5 py-1 text-xs font-semibold text-red-700 bg-white border border-slate-300 hover:bg-red-600 hover:text-white hover:border-red-600 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" /> Hapus Grup
                                            </button>
                                        </div>
                                    </div>

                                    <div className="p-3.5 space-y-3 bg-white">
                                        {group.items.length === 0 ? (
                                            <p className="text-xs text-slate-600 py-1">
                                                Belum ada baris pada grup ini.
                                            </p>
                                        ) : (
                                        <>
                                        <div className="hidden lg:block overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                                        <th className="py-2 pr-2 w-8 text-center">No</th>
                                                        <th className="py-2 px-2">Keterangan</th>
                                                        <th className="py-2 px-2 w-48 text-right">Nominal (Rp)</th>
                                                        <th className="py-2 px-2">Keterangan Tambahan</th>
                                                        <th className="py-2 pl-2 w-10"></th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-200">
                                                    {group.items.map((row, rIdx) => (
                                                        <tr key={rIdx}>
                                                            <td className="py-2 pr-2 text-center text-xs font-semibold text-slate-600 tabular-nums">
                                                                {rIdx + 1}
                                                            </td>
                                                            <td className="py-2 px-2">
                                                                <input
                                                                    type="text"
                                                                    placeholder="Uraian kebutuhan operasional"
                                                                    value={row.keterangan}
                                                                    onChange={(e) =>
                                                                        updateOpRow(gIdx, rIdx, 'keterangan', e.target.value)
                                                                    }
                                                                    className={cellInputCls}
                                                                />
                                                            </td>
                                                            <td className="py-2 px-2">
                                                                <RupiahField
                                                                    compact
                                                                    ariaLabel={`Nominal operasional grup ${gIdx + 1} baris ${rIdx + 1}`}
                                                                    value={row.nominal}
                                                                    onChange={(val) => updateOpRow(gIdx, rIdx, 'nominal', val)}
                                                                />
                                                            </td>
                                                            <td className="py-2 px-2">
                                                                <input
                                                                    type="text"
                                                                    placeholder="Catatan tambahan"
                                                                    value={row.keterangan_tambahan}
                                                                    onChange={(e) =>
                                                                        updateOpRow(
                                                                            gIdx,
                                                                            rIdx,
                                                                            'keterangan_tambahan',
                                                                            e.target.value
                                                                        )
                                                                    }
                                                                    className={cellInputCls}
                                                                />
                                                            </td>
                                                            <td className="py-2 pl-2 text-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => removeOpRow(gIdx, rIdx)}
                                                                    aria-label={`Hapus baris operasional ${rIdx + 1}`}
                                                                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 transition-colors cursor-pointer"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>

                                        <div className="block lg:hidden space-y-2.5">
                                            {group.items.map((row, rIdx) => (
                                                <div
                                                    key={rIdx}
                                                    className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5"
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-bold text-slate-800">Item #{rIdx + 1}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeOpRow(gIdx, rIdx)}
                                                            className="min-h-[34px] px-2 text-xs font-semibold text-red-700 bg-white border border-slate-300 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                                                        </button>
                                                    </div>
                                                    <div>
                                                        <InputLabel value="Keterangan" className="text-xs text-slate-700 mb-1" />
                                                        <input
                                                            type="text"
                                                            placeholder="Uraian kebutuhan operasional"
                                                            value={row.keterangan}
                                                            onChange={(e) =>
                                                                updateOpRow(gIdx, rIdx, 'keterangan', e.target.value)
                                                            }
                                                            className={inputCls}
                                                        />
                                                    </div>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                        <div>
                                                            <InputLabel value="Nominal (Rp)" className="text-xs text-slate-700 mb-1" />
                                                            <RupiahField
                                                                value={row.nominal}
                                                                onChange={(val) => updateOpRow(gIdx, rIdx, 'nominal', val)}
                                                            />
                                                        </div>
                                                        <div>
                                                            <InputLabel
                                                                value="Keterangan Tambahan"
                                                                className="text-xs text-slate-700 mb-1"
                                                            />
                                                            <input
                                                                type="text"
                                                                placeholder="Catatan tambahan"
                                                                value={row.keterangan_tambahan}
                                                                onChange={(e) =>
                                                                    updateOpRow(
                                                                        gIdx,
                                                                        rIdx,
                                                                        'keterangan_tambahan',
                                                                        e.target.value
                                                                    )
                                                                }
                                                                className={inputCls}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        </>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => addOpRow(gIdx)}
                                            className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <Plus className="w-3.5 h-3.5" /> Tambah Baris
                                        </button>
                                    </div>
                                </div>
                            );
                        })}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={addOpGroup}
                                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" /> Tambah Sub-Kategori Operasional
                            </button>
                            <div className="text-right text-sm">
                                <span className="text-slate-600 font-medium mr-2">Total Kebutuhan Operasional:</span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                    {formatRupiah(totals.totalOperational)}
                                </span>
                            </div>
                        </div>
                    </div>
                </section>
                )}

                {/* SEKSI 05: PENGAJUAN CN (RENCANA PENGELUARAN PELATIHAN PENGEMBANGAN) */}
                {activeSections.cn && (
                <section
                    id="seksi-05"
                    className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                >
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                05
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Pengajuan CN (Rencana Pengeluaran Pelatihan Pengembangan)
                            </h2>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                                {formatRupiah(totals.totalCn)}
                            </span>
                            <button
                                type="button"
                                onClick={() => removeSection('cn')}
                                aria-label="Hapus seksi 05 Pengajuan CN"
                                className="min-h-[36px] px-2.5 py-1 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Hapus</span>
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4">
                        {data.cn_items.length === 0 ? (
                            <p className="text-xs text-slate-600 py-2">
                                Belum ada baris Pengajuan CN.
                            </p>
                        ) : (
                        <>
                        {/* Desktop Table (xl+) */}
                        <div className="hidden xl:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <th className="py-2 pr-2 w-8 text-center">No</th>
                                        <th className="py-2 px-1.5 w-52">Keterangan / Outlet</th>
                                        <th className="py-2 px-1.5 w-44 text-right">Nilai Inv (Rp)</th>
                                        <th className="py-2 px-1.5 w-36">Tanggal Bayar</th>
                                        <th className="py-2 px-1.5 w-44 text-right">Nilai CN (Rp)</th>
                                        <th className="py-2 px-1.5 w-24">TF / CASH</th>
                                        <th className="py-2 px-1.5">Keterangan Detail</th>
                                        <th className="py-2 pl-1.5 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {data.cn_items.map((row, idx) => (
                                        <tr key={idx}>
                                            <td className="py-2 pr-2 text-center text-xs font-semibold text-slate-600 tabular-nums align-top pt-3">
                                                {idx + 1}
                                            </td>
                                            <td className="py-2 px-1.5 align-top">
                                                <input
                                                    type="text"
                                                    list="direksi-outlets"
                                                    value={row.nama_tujuan}
                                                    onChange={(e) =>
                                                        updateArrayRow('cn_items', idx, 'nama_tujuan', e.target.value)
                                                    }
                                                    placeholder="Mis. RSUD Hayyung Selayar"
                                                    aria-label={`Outlet atau keterangan CN baris ${idx + 1}`}
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 px-1.5 align-top">
                                                <RupiahField
                                                    compact
                                                    allowDecimal
                                                    placeholder="0,00"
                                                    value={row.nilai_inv}
                                                    onChange={(val) =>
                                                        updateArrayRow('cn_items', idx, 'nilai_inv', val)
                                                    }
                                                    ariaLabel={`Nilai Invoice CN baris ${idx + 1}`}
                                                />
                                            </td>
                                            <td className="py-2 px-1.5 align-top">
                                                <CustomDatePicker
                                                    size="sm"
                                                    className=""
                                                    value={row.tanggal_bayar}
                                                    onChange={(val) =>
                                                        updateArrayRow('cn_items', idx, 'tanggal_bayar', val)
                                                    }
                                                    placeholder="Tanggal"
                                                    ariaLabel={`Tanggal bayar CN baris ${idx + 1}`}
                                                    inputClassName="rounded-lg border-slate-300"
                                                />
                                            </td>
                                            <td className="py-2 px-1.5 align-top">
                                                <RupiahField
                                                    compact
                                                    allowDecimal
                                                    placeholder="0,00"
                                                    value={row.nilai_cn}
                                                    onChange={(val) =>
                                                        updateArrayRow('cn_items', idx, 'nilai_cn', val)
                                                    }
                                                    ariaLabel={`Nilai CN baris ${idx + 1}`}
                                                />
                                            </td>
                                            <td className="py-2 px-1.5 align-top">
                                                <select
                                                    value={row.metode_bayar || 'TF'}
                                                    onChange={(e) =>
                                                        updateArrayRow('cn_items', idx, 'metode_bayar', e.target.value)
                                                    }
                                                    aria-label={`Metode bayar CN baris ${idx + 1}`}
                                                    className={cellInputCls}
                                                >
                                                    <option value="TF">TF</option>
                                                    <option value="CASH">CASH</option>
                                                </select>
                                            </td>
                                            <td className="py-2 px-1.5 align-top">
                                                <input
                                                    type="text"
                                                    value={row.keterangan}
                                                    onChange={(e) =>
                                                        updateArrayRow('cn_items', idx, 'keterangan', e.target.value)
                                                    }
                                                    placeholder="Detail rekening / persentase CN..."
                                                    aria-label={`Keterangan detail CN baris ${idx + 1}`}
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 pl-1.5 text-center align-top">
                                                <button
                                                    type="button"
                                                    onClick={() => removeArrayRow('cn_items', idx, createCnRow)}
                                                    aria-label={`Hapus baris CN ${idx + 1}`}
                                                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg transition-colors cursor-pointer"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile & Tablet Cards (< xl) */}
                        <div className="block xl:hidden space-y-3">
                            {data.cn_items.map((row, idx) => (
                                <div
                                    key={idx}
                                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-bold text-slate-900">
                                            Baris CN #{idx + 1}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => removeArrayRow('cn_items', idx, createCnRow)}
                                            aria-label={`Hapus baris CN ${idx + 1}`}
                                            className="min-h-[44px] px-2.5 text-xs font-semibold text-red-700 bg-white border border-slate-300 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="sm:col-span-2">
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Keterangan / Outlet
                                            </label>
                                            <input
                                                type="text"
                                                list="direksi-outlets"
                                                value={row.nama_tujuan}
                                                onChange={(e) =>
                                                    updateArrayRow('cn_items', idx, 'nama_tujuan', e.target.value)
                                                }
                                                placeholder="Mis. RSUD Hayyung Selayar"
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Nilai Inv (Rp)
                                            </label>
                                            <RupiahField
                                                allowDecimal
                                                placeholder="0,00"
                                                value={row.nilai_inv}
                                                onChange={(val) =>
                                                    updateArrayRow('cn_items', idx, 'nilai_inv', val)
                                                }
                                                ariaLabel={`Nilai Invoice CN baris ${idx + 1}`}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Nilai CN (Rp)
                                            </label>
                                            <RupiahField
                                                allowDecimal
                                                placeholder="0,00"
                                                value={row.nilai_cn}
                                                onChange={(val) =>
                                                    updateArrayRow('cn_items', idx, 'nilai_cn', val)
                                                }
                                                ariaLabel={`Nilai CN baris ${idx + 1}`}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Tanggal Bayar
                                            </label>
                                            <CustomDatePicker
                                                className=""
                                                value={row.tanggal_bayar}
                                                onChange={(val) =>
                                                    updateArrayRow('cn_items', idx, 'tanggal_bayar', val)
                                                }
                                                placeholder="Pilih Tanggal"
                                                inputClassName="min-h-[44px] rounded-lg border-slate-300"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                TF / CASH
                                            </label>
                                            <select
                                                value={row.metode_bayar || 'TF'}
                                                onChange={(e) =>
                                                    updateArrayRow('cn_items', idx, 'metode_bayar', e.target.value)
                                                }
                                                className={inputCls}
                                            >
                                                <option value="TF">TF</option>
                                                <option value="CASH">CASH</option>
                                            </select>
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Keterangan Detail
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={row.keterangan}
                                                onChange={(e) =>
                                                    updateArrayRow('cn_items', idx, 'keterangan', e.target.value)
                                                }
                                                placeholder="Detail rekening / persentase CN..."
                                                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600"
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        </>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => addArrayRow('cn_items', createCnRow)}
                                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" /> Tambah Baris CN
                            </button>
                            <div className="text-right text-xs sm:text-sm space-y-0.5 tabular-nums">
                                <div className="text-slate-600">
                                    Total Nilai Inv:{' '}
                                    <span className="font-semibold text-slate-800">
                                        {formatRupiah(totals.totalCnInvoice)}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-600 font-medium mr-2">Grand Total Nilai CN:</span>
                                    <span className="font-bold text-slate-900">
                                        {formatRupiah(totals.totalCn)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
                )}

                {/* SEKSI 06: RENCANA PENGELUARAN PEMBAYARAN PABRIKAN */}
                {activeSections.pabrikan && (
                <section
                    id="seksi-06"
                    className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                >
                    <div className="px-4 sm:px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                                06
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Rencana Pengeluaran Pembayaran Pabrikan
                            </h2>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                                {formatRupiah(totals.totalPabrikan)}
                            </span>
                            <button
                                type="button"
                                onClick={() => removeSection('pabrikan')}
                                aria-label="Hapus seksi 06 Pabrikan"
                                className="min-h-[36px] px-2.5 py-1 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Hapus</span>
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4">
                        {data.pabrikan_items.length === 0 ? (
                            <p className="text-xs text-slate-600 py-2">
                                Belum ada baris Pabrikan.
                            </p>
                        ) : (
                        <>
                        {/* Desktop Table (md+) */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <th className="py-2 pr-2 w-10 text-center">No</th>
                                        <th className="py-2 px-2">Penyedia</th>
                                        <th className="py-2 px-2 w-48 text-right">DP (Rp)</th>
                                        <th className="py-2 px-2 w-48 text-right">Pelunasan (Rp)</th>
                                        <th className="py-2 px-2">Keterangan</th>
                                        <th className="py-2 pl-2 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {data.pabrikan_items.map((row, idx) => (
                                        <tr key={idx}>
                                            <td className="py-2 pr-2 text-center text-xs font-semibold text-slate-600 tabular-nums">
                                                {idx + 1}
                                            </td>
                                            <td className="py-2 px-2">
                                                <input
                                                    type="text"
                                                    list="direksi-providers"
                                                    value={row.penyedia}
                                                    onChange={(e) =>
                                                        updateArrayRow('pabrikan_items', idx, 'penyedia', e.target.value)
                                                    }
                                                    placeholder="Nama penyedia / pabrikan"
                                                    aria-label={`Penyedia pabrikan baris ${idx + 1}`}
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 px-2">
                                                <RupiahField
                                                    compact
                                                    allowDecimal
                                                    placeholder="0,00"
                                                    value={row.dp}
                                                    onChange={(val) =>
                                                        updateArrayRow('pabrikan_items', idx, 'dp', val)
                                                    }
                                                    ariaLabel={`DP pabrikan baris ${idx + 1}`}
                                                />
                                            </td>
                                            <td className="py-2 px-2">
                                                <RupiahField
                                                    compact
                                                    allowDecimal
                                                    placeholder="0,00"
                                                    value={row.pelunasan}
                                                    onChange={(val) =>
                                                        updateArrayRow('pabrikan_items', idx, 'pelunasan', val)
                                                    }
                                                    ariaLabel={`Pelunasan pabrikan baris ${idx + 1}`}
                                                />
                                            </td>
                                            <td className="py-2 px-2">
                                                <input
                                                    type="text"
                                                    value={row.keterangan}
                                                    onChange={(e) =>
                                                        updateArrayRow('pabrikan_items', idx, 'keterangan', e.target.value)
                                                    }
                                                    placeholder="Keterangan"
                                                    aria-label={`Keterangan pabrikan baris ${idx + 1}`}
                                                    className={cellInputCls}
                                                />
                                            </td>
                                            <td className="py-2 pl-2 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        removeArrayRow('pabrikan_items', idx, createPabrikanRow)
                                                    }
                                                    aria-label={`Hapus baris pabrikan ${idx + 1}`}
                                                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg transition-colors cursor-pointer"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Cards (< md) */}
                        <div className="block md:hidden space-y-3">
                            {data.pabrikan_items.map((row, idx) => (
                                <div
                                    key={idx}
                                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-bold text-slate-900">
                                            Baris #{idx + 1}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                removeArrayRow('pabrikan_items', idx, createPabrikanRow)
                                            }
                                            aria-label={`Hapus baris pabrikan ${idx + 1}`}
                                            className="min-h-[44px] px-2.5 text-xs font-semibold text-red-700 bg-white border border-slate-300 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="sm:col-span-2">
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Penyedia
                                            </label>
                                            <input
                                                type="text"
                                                list="direksi-providers"
                                                value={row.penyedia}
                                                onChange={(e) =>
                                                    updateArrayRow('pabrikan_items', idx, 'penyedia', e.target.value)
                                                }
                                                placeholder="Nama penyedia / pabrikan"
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                DP (Rp)
                                            </label>
                                            <RupiahField
                                                allowDecimal
                                                placeholder="0,00"
                                                value={row.dp}
                                                onChange={(val) =>
                                                    updateArrayRow('pabrikan_items', idx, 'dp', val)
                                                }
                                                ariaLabel={`DP pabrikan baris ${idx + 1}`}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Pelunasan (Rp)
                                            </label>
                                            <RupiahField
                                                allowDecimal
                                                placeholder="0,00"
                                                value={row.pelunasan}
                                                onChange={(val) =>
                                                    updateArrayRow('pabrikan_items', idx, 'pelunasan', val)
                                                }
                                                ariaLabel={`Pelunasan pabrikan baris ${idx + 1}`}
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Keterangan
                                            </label>
                                            <input
                                                type="text"
                                                value={row.keterangan}
                                                onChange={(e) =>
                                                    updateArrayRow('pabrikan_items', idx, 'keterangan', e.target.value)
                                                }
                                                placeholder="Keterangan"
                                                className={inputCls}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        </>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => addArrayRow('pabrikan_items', createPabrikanRow)}
                                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" /> Tambah Baris Pabrikan
                            </button>
                            <div className="text-right text-xs sm:text-sm space-y-0.5 tabular-nums">
                                <div className="text-slate-600">
                                    DP: <span className="font-semibold text-slate-800">{formatRupiah(totals.totalPabrikanDp)}</span>
                                    {' | '}
                                    Pelunasan: <span className="font-semibold text-slate-800">{formatRupiah(totals.totalPabrikanPelunasan)}</span>
                                </div>
                                <div>
                                    <span className="text-slate-600 font-medium mr-2">Total Pabrikan:</span>
                                    <span className="font-bold text-slate-900">
                                        {formatRupiah(totals.totalPabrikan)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
                )}

                {/* REKAPITULASI KEBUTUHAN DAN SALDO */}
                <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-5 py-3.5 bg-slate-900 text-white">
                        <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider">
                            Rekapitulasi Kebutuhan dan Saldo
                        </h2>
                    </div>
                    <div className="p-4 sm:p-6 divide-y divide-slate-200 text-sm">
                        <div className="pb-3 space-y-2 text-slate-700">
                            {!hasAnyActiveSection && (
                                <div className="text-xs text-slate-600">
                                    Belum ada seksi aktif.
                                </div>
                            )}
                            {activeSections.trading_cash && (
                                <div className="flex items-center justify-between gap-4">
                                    <span>01. Total Trading Cash</span>
                                    <span className="font-semibold text-slate-900 tabular-nums">
                                        {formatRupiah(totals.totalTradingCash)}
                                    </span>
                                </div>
                            )}
                            {activeSections.supplier_debt && (
                                <div className="flex items-center justify-between gap-4">
                                    <span>
                                        02. Rencana Realisasi Hutang Penyedia
                                        <span className="text-xs text-slate-600 block sm:inline sm:ml-1.5">
                                            (Total hutang: {formatRupiah(totals.totalSupplierDebt)})
                                        </span>
                                    </span>
                                    <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                                        {formatRupiah(totals.totalSupplierRealization)}
                                    </span>
                                </div>
                            )}
                            {activeSections.expedition_debt && (
                                <div className="flex items-center justify-between gap-4">
                                    <span>03. Total Hutang Ekspedisi</span>
                                    <span className="font-semibold text-slate-900 tabular-nums">
                                        {formatRupiah(totals.totalExpeditionDebt)}
                                    </span>
                                </div>
                            )}
                            {activeSections.operational && (
                                <div className="flex items-center justify-between gap-4">
                                    <span>04. Total Kebutuhan Operasional</span>
                                    <span className="font-semibold text-slate-900 tabular-nums">
                                        {formatRupiah(totals.totalOperational)}
                                    </span>
                                </div>
                            )}
                            {activeSections.cn && (
                                <div className="flex items-center justify-between gap-4">
                                    <span>
                                        05. Total Pengajuan CN
                                        <span className="text-xs text-slate-600 block sm:inline sm:ml-1.5">
                                            (Total Nilai Inv: {formatRupiah(totals.totalCnInvoice)})
                                        </span>
                                    </span>
                                    <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                                        {formatRupiah(totals.totalCn)}
                                    </span>
                                </div>
                            )}
                            {activeSections.pabrikan && (
                                <div className="flex items-center justify-between gap-4">
                                    <span>
                                        06. Total Pengeluaran Pabrikan
                                        <span className="text-xs text-slate-600 block sm:inline sm:ml-1.5">
                                            (DP: {formatRupiah(totals.totalPabrikanDp)}, Pelunasan: {formatRupiah(totals.totalPabrikanPelunasan)})
                                        </span>
                                    </span>
                                    <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                                        {formatRupiah(totals.totalPabrikan)}
                                    </span>
                                </div>
                            )}
                        </div>
                        <div className="py-3 flex items-center justify-between gap-4">
                            <span className="font-semibold text-slate-700">Saldo Saat Ini</span>
                            <span className="font-bold text-slate-900 text-base tabular-nums">
                                {formatRupiah(totals.currentBalance)}
                            </span>
                        </div>
                        <div className="py-3 flex items-center justify-between gap-4">
                            <span className="font-bold text-slate-900 text-base">
                                Grand Total Kebutuhan Anggaran
                            </span>
                            <span className="font-black text-slate-900 text-lg tabular-nums">
                                {formatRupiah(totals.grandTotal)}
                            </span>
                        </div>
                        <div className="pt-3 flex items-center justify-between gap-4">
                            <div>
                                <span className="font-bold text-slate-900 text-base block">
                                    Update Saldo Setelah Pengeluaran
                                </span>
                                <span className={`text-xs font-semibold ${isDeficit ? 'text-red-700' : 'text-emerald-700'}`}>
                                    {isDeficit ? 'Defisit' : 'Cukup'}
                                </span>
                            </div>
                            <span
                                className={`font-black text-lg sm:text-xl tabular-nums shrink-0 ${
                                    isDeficit ? 'text-red-700' : 'text-emerald-700'
                                }`}
                            >
                                {formatRupiah(totals.remainingBalance)}
                            </span>
                        </div>
                    </div>

                    <div className="px-4 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
                        <Link
                            href={isEdit ? route('direksi.show', direksiRequest.id) : route('direksi.pengajuan')}
                            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-sm font-semibold inline-flex items-center justify-center"
                        >
                            Batal
                        </Link>
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {processing
                                ? 'Menyimpan Pengajuan...'
                                : isEdit
                                  ? 'Simpan Perubahan'
                                  : 'Kirim Pengajuan ke Direksi'}
                        </button>
                    </div>
                </section>

                {/* Autocomplete Datalists from existing master data */}
                <datalist id="direksi-outlets">
                    {outlets.map((name, i) => (
                        <option key={i} value={name} />
                    ))}
                </datalist>
                <datalist id="direksi-products">
                    {products.map((name, i) => (
                        <option key={i} value={name} />
                    ))}
                </datalist>
                <datalist id="direksi-providers">
                    {providers.map((name, i) => (
                        <option key={i} value={name} />
                    ))}
                </datalist>
            </form>
        </AuthenticatedLayout>
    );
}
