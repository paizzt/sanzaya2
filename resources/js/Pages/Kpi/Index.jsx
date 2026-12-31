import React, { useState, useMemo, useEffect, useRef } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Target,
    Plus,
    Search,
    FileText,
    FileSpreadsheet,
    Settings2,
    Trash2,
    CheckCircle2,
    ClipboardCheck,
    X,
    Printer,
    AlertCircle,
    Save,
    ChevronRight,
    Check,
    BarChart3,
    Edit3,
    RotateCcw,
    Info,
    MessageSquare,
    User,
} from 'lucide-react';
import Swal from 'sweetalert2';

const MONTHS = [
    { value: 1, label: 'Januari' },
    { value: 2, label: 'Februari' },
    { value: 3, label: 'Maret' },
    { value: 4, label: 'April' },
    { value: 5, label: 'Mei' },
    { value: 6, label: 'Juni' },
    { value: 7, label: 'Juli' },
    { value: 8, label: 'Agustus' },
    { value: 9, label: 'September' },
    { value: 10, label: 'Oktober' },
    { value: 11, label: 'November' },
    { value: 12, label: 'Desember' },
];

const UNIT_OPTIONS = [
    { value: 'percent', label: 'Persen (%)' },
    { value: 'currency', label: 'Rupiah (Rp)' },
    { value: 'number', label: 'Angka' },
];

const QUICK_CHOICES = {
    pelanggaran_driver: [
        { label: '0', sub: '100%', value: '0' },
        { label: '1', sub: '80%', value: '1' },
        { label: '2', sub: '60%', value: '2' },
        { label: '3+', sub: '0%', value: '3' },
    ],
    temuan_acc: [
        { label: '0-1', sub: '120%', value: '0' },
        { label: '2', sub: '110%', value: '2' },
        { label: '3', sub: '100%', value: '3' },
        { label: '4-6', sub: '80%', value: '4' },
        { label: '>6', sub: '0%', value: '7' },
    ],
    temuan_it: [
        { label: '<4', sub: '120%', value: '0' },
        { label: '4', sub: '100%', value: '4' },
        { label: '>4', sub: '0%', value: '5' },
    ],
    pelanggan_aktif: [
        { label: '7+', sub: '120%', value: '7' },
        { label: '6', sub: '110%', value: '6' },
        { label: '5', sub: '100%', value: '5' },
        { label: '4', sub: '80%', value: '4' },
        { label: '<4', sub: '0%', value: '3' },
    ],
    akuisisi_baru: [
        { label: '2+', sub: '120%', value: '2' },
        { label: '1', sub: '100%', value: '1' },
        { label: '0', sub: '0%', value: '0' },
    ],
};

const getMonthLabel = (month) => {
    const found = MONTHS.find((m) => Number(m.value) === Number(month));
    return found ? found.label : 'Januari';
};

const formatNumberID = (num, maxDecimals = 1) => {
    if (num === null || num === undefined || num === '' || Number.isNaN(Number(num))) {
        return '0';
    }
    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: maxDecimals,
    }).format(Number(num));
};

const formatRupiahInput = (raw) => {
    if (raw === null || raw === undefined || raw === '') return '';
    const digits = String(raw).replace(/[^0-9]/g, '');
    if (!digits) return '';
    return new Intl.NumberFormat('id-ID').format(Number(digits));
};

const parseRupiahInput = (formatted) => {
    const digits = String(formatted || '').replace(/[^0-9]/g, '');
    return digits === '' ? '' : digits;
};

const formatCompactRupiah = (val) => {
    const num = Number(val || 0);
    if (num >= 1000000000) {
        return 'Rp ' + formatNumberID(num / 1000000000, 2) + ' M';
    }
    if (num >= 1000000) {
        return 'Rp ' + formatNumberID(num / 1000000, 0) + ' Jt';
    }
    return 'Rp ' + formatNumberID(num, 0);
};

const formatValueByUnit = (val, unitType, customLabel = null) => {
    if (customLabel !== null && customLabel !== undefined && String(customLabel).trim() !== '') {
        return String(customLabel);
    }
    if (val === null || val === undefined || val === '') return '-';
    const num = Number(val);
    if (Number.isNaN(num)) return '-';
    if (unitType === 'currency') return formatCompactRupiah(num);
    if (unitType === 'percent') return formatNumberID(num, 1) + '%';
    return formatNumberID(num, 2);
};

const calculateItemScore = (calcType, rawRealization, rawTarget, rawManualScore) => {
    if (calcType === 'manual') {
        const m = Number(rawManualScore);
        return Number.isNaN(m) ? 0 : Math.max(0, Math.round(m * 100) / 100);
    }
    if (rawRealization === null || rawRealization === undefined || String(rawRealization).trim() === '') {
        return 0;
    }
    const real = Number(rawRealization);
    const target = Number(rawTarget || 0);
    if (Number.isNaN(real)) return 0;

    switch (calcType) {
        case 'pelanggaran_driver':
            if (real <= 0) return 100;
            if (real <= 1) return 80;
            if (real <= 2) return 60;
            return 0;
        case 'temuan_acc':
            if (real < 2) return 120;
            if (real === 2) return 110;
            if (real === 3) return 100;
            if (real >= 4 && real <= 6) return 80;
            return 0;
        case 'temuan_it':
            if (real < 4) return 120;
            if (real === 4) return 100;
            return 0;
        case 'pelanggan_aktif':
            if (real >= 7) return 120;
            if (real >= 6) return 110;
            if (real >= 5) return 100;
            if (real >= 4) return 80;
            return 0;
        case 'akuisisi_baru':
            if (real > 1) return 120;
            if (real === 1) return 100;
            return 0;
        case 'standard':
        default:
            if (target <= 0) {
                const m = Number(rawManualScore);
                return !Number.isNaN(m) && rawManualScore !== '' && rawManualScore !== null
                    ? Math.max(0, Math.round(m * 100) / 100)
                    : 0;
            }
            return Math.max(0, Math.round(((real / target) * 100) * 100) / 100);
    }
};

const resolveGrade = (totalScore, hasAny) => {
    if (!hasAny) return 'Belum Dinilai';
    if (totalScore >= 100) return 'Sangat Baik';
    if (totalScore >= 85) return 'Baik';
    if (totalScore >= 70) return 'Cukup';
    return 'Perlu Perbaikan';
};

const getScorePalette = (score, active) => {
    if (!active) return { stroke: '#cbd5e1', bar: 'bg-slate-300', text: 'text-slate-400', badge: 'bg-slate-600 text-white' };
    if (score >= 100) return { stroke: '#059669', bar: 'bg-emerald-600', text: 'text-emerald-700', badge: 'bg-emerald-600 text-white' };
    if (score >= 85) return { stroke: '#2563eb', bar: 'bg-blue-600', text: 'text-blue-700', badge: 'bg-blue-600 text-white' };
    if (score >= 70) return { stroke: '#d97706', bar: 'bg-amber-500', text: 'text-amber-700', badge: 'bg-amber-600 text-white' };
    return { stroke: '#dc2626', bar: 'bg-red-600', text: 'text-red-700', badge: 'bg-red-600 text-white' };
};

const getShortSheetName = (tpl) => {
    if (tpl.default_employees && !tpl.default_employees.includes(',')) {
        const person = tpl.default_employees.trim();
        const pos = (tpl.position_name || '').replace(/\s*\([^)]*\)\s*/g, '').trim();
        if (pos.toLowerCase().includes('sales marketing') && !pos.toLowerCase().includes('spv')) {
            return person;
        }
        if (pos.toLowerCase().includes('security') || pos.toLowerCase().includes('driver/helper')) {
            return person;
        }
        return `${person}`;
    }
    return tpl.position_name;
};

const emptyTemplateItem = () => ({
    indicator: '',
    definition: '',
    weight: 10,
    target_value: 100,
    target_label: '',
    unit_type: 'percent',
    formula_text: 'Realisasi / Target x 100%',
    calc_type: 'standard',
});

// Smooth count-up hook for animated score numbers
function useAnimatedNumber(targetValue, duration = 360) {
    const [display, setDisplay] = useState(targetValue);
    const prevRef = useRef(targetValue);

    useEffect(() => {
        const start = prevRef.current;
        const end = Number(targetValue || 0);
        if (Math.abs(end - start) < 0.01) {
            setDisplay(end);
            prevRef.current = end;
            return undefined;
        }

        let rafId = null;
        const startTime = performance.now();

        const tick = (now) => {
            const elapsed = now - startTime;
            const t = Math.min(1, elapsed / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            const current = start + (end - start) * eased;
            setDisplay(current);
            if (t < 1) {
                rafId = requestAnimationFrame(tick);
            } else {
                prevRef.current = end;
            }
        };

        rafId = requestAnimationFrame(tick);
        return () => {
            if (rafId) cancelAnimationFrame(rafId);
            prevRef.current = end;
        };
    }, [targetValue, duration]);

    return display;
}

// Reusable Animated Circular SVG Gauge
function ScoreRing({ value, active = true, size = 76, strokeWidth = 7, showLabel = true }) {
    const animatedVal = useAnimatedNumber(active ? value : 0, 420);
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const clamped = Math.min(100, Math.max(0, animatedVal));
    const offset = circumference - (clamped / 100) * circumference;
    const palette = getScorePalette(value, active);

    return (
        <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth={strokeWidth}
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={palette.stroke}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    className="transition-[stroke-dashoffset,stroke] duration-500 ease-snappy"
                />
            </svg>
            {showLabel && (
                <div className="absolute inset-0 flex items-center justify-center">
                    <span className={`font-black tabular-nums leading-none ${size >= 72 ? 'text-base' : 'text-xs'} ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                        {active ? `${formatNumberID(animatedVal, 1)}%` : '-'}
                    </span>
                </div>
            )}
        </div>
    );
}

export default function KpiIndex({
    auth,
    assessments = [],
    templates = [],
    divisions = [],
    users = [],
    availableYears = [],
    calcTypes = {},
    filters = {},
}) {
    const canDownloadPdf = auth?.can_download_pdf !== false;

    const [viewMode, setViewMode] = useState('worksheet');
    const [periodMonth, setPeriodMonth] = useState(Number(filters.month || new Date().getMonth() + 1));
    const [periodYear, setPeriodYear] = useState(Number(filters.year || new Date().getFullYear()));

    const initialDivision = divisions[0] || templates[0]?.division || '';
    const [selectedDivision, setSelectedDivision] = useState(initialDivision);
    const [selectedSheetKey, setSelectedSheetKey] = useState(null);

    // Worksheet state
    const [employeeName, setEmployeeName] = useState('');
    const [selectedUserId, setSelectedUserId] = useState('');
    const [editingPerson, setEditingPerson] = useState(false);
    const [worksheetNotes, setWorksheetNotes] = useState('');
    const [showNotesBox, setShowNotesBox] = useState(false);
    const [worksheetItems, setWorksheetItems] = useState([]);
    const [isDirty, setIsDirty] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingTargetIdx, setEditingTargetIdx] = useState(null);
    const [openInfoMap, setOpenInfoMap] = useState({});

    // Recap filters
    const [recapFilter, setRecapFilter] = useState('all');
    const [recapDivision, setRecapDivision] = useState('');
    const [recapSearch, setRecapSearch] = useState('');

    // Template editor modal
    const [templateModalOpen, setTemplateModalOpen] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState(null);

    const templateForm = useForm({
        division: '',
        position_name: '',
        sheet_label: '',
        default_employees: '',
        description: '',
        items: [emptyTemplateItem()],
    });

    // Build unified sheets roster: linked users from Data Pengguna (via user.kpi_template_id) + fallback default templates
    const allSheets = useMemo(() => {
        const usersByTplId = {};
        users.forEach((u) => {
            if (u.kpi_template_id) {
                const tid = Number(u.kpi_template_id);
                if (!usersByTplId[tid]) usersByTplId[tid] = [];
                usersByTplId[tid].push(u);
            }
        });

        const list = [];
        templates.forEach((tpl) => {
            const linked = usersByTplId[Number(tpl.id)] || [];
            if (linked.length > 0) {
                linked.forEach((u) => {
                    list.push({
                        key: `u-${u.id}-t-${tpl.id}`,
                        template: tpl,
                        division: tpl.division,
                        position_name: tpl.position_name,
                        userId: u.id,
                        employeeName: u.name,
                        shortLabel: u.name,
                        isLinkedUser: true,
                        sharedTemplateCount: linked.length,
                    });
                });
            } else {
                const fallbackName = tpl.default_employees
                    ? tpl.default_employees.split(',')[0].trim()
                    : tpl.position_name;
                list.push({
                    key: `t-${tpl.id}`,
                    template: tpl,
                    division: tpl.division,
                    position_name: tpl.position_name,
                    userId: null,
                    employeeName: fallbackName,
                    shortLabel: getShortSheetName(tpl),
                    isLinkedUser: false,
                    sharedTemplateCount: 0,
                });
            }
        });
        return list;
    }, [templates, users]);

    // Map assessments to each sheet key cleanly (supports multiple users sharing the same KPI Jabatan)
    const assessmentBySheetKey = useMemo(() => {
        const map = {};
        allSheets.forEach((sheet) => {
            const tid = Number(sheet.template.id);
            let match = null;
            if (sheet.userId) {
                match = assessments.find(
                    (a) => Number(a.user_id) === Number(sheet.userId) && Number(a.kpi_template_id) === tid
                ) || null;
                if (!match && sheet.sharedTemplateCount === 1) {
                    match = assessments.find(
                        (a) => !a.user_id && Number(a.kpi_template_id) === tid
                    ) || null;
                }
            } else {
                match = assessments.find(
                    (a) => !a.user_id && Number(a.kpi_template_id) === tid
                ) || assessments.find((a) => Number(a.kpi_template_id) === tid) || null;
            }
            if (match) map[sheet.key] = match;
        });
        return map;
    }, [allSheets, assessments]);

    const sheetsByDivision = useMemo(() => {
        const grouped = {};
        divisions.forEach((d) => {
            grouped[d] = [];
        });
        allSheets.forEach((s) => {
            if (!grouped[s.division]) grouped[s.division] = [];
            grouped[s.division].push(s);
        });
        return grouped;
    }, [allSheets, divisions]);

    const currentDivisionSheets = useMemo(() => {
        return sheetsByDivision[selectedDivision] || [];
    }, [sheetsByDivision, selectedDivision]);

    const activeSheet = useMemo(() => {
        return allSheets.find((s) => s.key === selectedSheetKey)
            || currentDivisionSheets[0]
            || allSheets[0]
            || null;
    }, [allSheets, selectedSheetKey, currentDivisionSheets]);

    const activeTemplate = activeSheet?.template || null;

    const activeAssessment = useMemo(() => {
        if (!activeSheet) return null;
        return assessmentBySheetKey[activeSheet.key] || null;
    }, [activeSheet, assessmentBySheetKey]);

    const findMatchingUser = (tpl) => {
        if (!tpl?.default_employees) return null;
        const hint = tpl.default_employees.split(',')[0].trim().toLowerCase();
        if (!hint) return null;
        return users.find((u) => {
            const name = (u.name || '').trim().toLowerCase();
            return name === hint || name.includes(hint) || hint.includes(name);
        }) || null;
    };

    useEffect(() => {
        if (!activeSheet || !activeTemplate) {
            setWorksheetItems([]);
            setEmployeeName('');
            setSelectedUserId('');
            setWorksheetNotes('');
            setIsDirty(false);
            setEditingTargetIdx(null);
            setEditingPerson(false);
            setOpenInfoMap({});
            return;
        }

        if (activeAssessment) {
            setEmployeeName(activeAssessment.employee_name || activeSheet.employeeName || '');
            setSelectedUserId(
                activeAssessment.user_id
                    ? String(activeAssessment.user_id)
                    : (activeSheet.userId ? String(activeSheet.userId) : '')
            );
            setWorksheetNotes(activeAssessment.notes || '');
            setShowNotesBox(Boolean(activeAssessment.notes));
            setWorksheetItems(
                (activeAssessment.items || []).map((it) => ({
                    indicator: it.indicator || '',
                    definition: it.definition || '',
                    weight: Number(it.weight || 0),
                    target_value: Number(it.target_value || 0),
                    target_label: it.target_label || '',
                    unit_type: it.unit_type || 'percent',
                    realization_value: it.realization_value !== null && it.realization_value !== undefined
                        ? String(it.realization_value)
                        : '',
                    formula_text: it.formula_text || '',
                    calc_type: it.calc_type || 'standard',
                    score: it.score !== null && it.score !== undefined ? String(it.score) : '',
                    notes: it.notes || '',
                }))
            );
        } else {
            const matched = activeSheet.userId ? null : findMatchingUser(activeTemplate);
            setSelectedUserId(
                activeSheet.userId
                    ? String(activeSheet.userId)
                    : (matched ? String(matched.id) : '')
            );
            setEmployeeName(
                activeSheet.isLinkedUser
                    ? activeSheet.employeeName
                    : (matched ? matched.name : activeSheet.employeeName)
            );
            setWorksheetNotes('');
            setShowNotesBox(false);
            setWorksheetItems(
                (activeTemplate.items || []).map((it) => ({
                    indicator: it.indicator || '',
                    definition: it.definition || '',
                    weight: Number(it.weight || 0),
                    target_value: Number(it.target_value || 0),
                    target_label: it.target_label || '',
                    unit_type: it.unit_type || 'percent',
                    realization_value: '',
                    formula_text: it.formula_text || '',
                    calc_type: it.calc_type || 'standard',
                    score: '',
                    notes: '',
                }))
            );
        }

        setIsDirty(false);
        setEditingTargetIdx(null);
        setEditingPerson(false);
        setOpenInfoMap({});
    }, [activeSheet?.key, activeAssessment?.id, activeAssessment?.updated_at, periodMonth, periodYear]);

    useEffect(() => {
        if (filters.month) setPeriodMonth(Number(filters.month));
        if (filters.year) setPeriodYear(Number(filters.year));
    }, [filters.month, filters.year]);

    useEffect(() => {
        if (!templateModalOpen) return undefined;
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e) => {
            if (e.key === 'Escape') setTemplateModalOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener('keydown', onKey);
        };
    }, [templateModalOpen]);

    const computed = useMemo(() => {
        let totalWeight = 0;
        let totalScore = 0;
        let filledCount = 0;

        const items = worksheetItems.map((item) => {
            const weight = Number(item.weight || 0);
            const isFilled = item.calc_type === 'manual'
                ? item.score !== null && item.score !== undefined && String(item.score).trim() !== ''
                : item.realization_value !== null && item.realization_value !== undefined && String(item.realization_value).trim() !== '';

            if (isFilled) filledCount++;

            const score = calculateItemScore(item.calc_type, item.realization_value, item.target_value, item.score);
            const weighted = Math.round(((score / 100) * weight) * 100) / 100;

            totalWeight += weight;
            totalScore += weighted;

            return {
                ...item,
                is_filled: isFilled,
                computed_score: score,
                computed_weighted: weighted,
            };
        });

        totalWeight = Math.round(totalWeight * 100) / 100;
        totalScore = Math.round(totalScore * 100) / 100;

        return {
            items,
            totalWeight,
            totalScore,
            filledCount,
            grade: resolveGrade(totalScore, filledCount > 0),
        };
    }, [worksheetItems]);

    const overallProgress = useMemo(() => {
        const total = allSheets.length;
        const assessed = allSheets.filter((s) => Boolean(assessmentBySheetKey[s.key])).length;
        const pct = total > 0 ? Math.round((assessed / total) * 100) : 0;
        const scores = assessments.map((a) => Number(a.total_score || 0));
        const avg = scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
        return { total, assessed, pct, avg };
    }, [allSheets, assessmentBySheetKey, assessments]);

    const confirmIfDirty = (callback) => {
        if (!isDirty) {
            callback();
            return;
        }
        Swal.fire({
            title: 'Belum Disimpan',
            text: 'Pindah tanpa menyimpan perubahan?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Pindah',
            cancelButtonText: 'Batal',
        }).then((r) => {
            if (r.isConfirmed) callback();
        });
    };

    const handlePeriodChange = (nextMonth, nextYear) => {
        confirmIfDirty(() => {
            setPeriodMonth(nextMonth);
            setPeriodYear(nextYear);
            router.get(
                route('kpi.index'),
                { month: nextMonth, year: nextYear },
                { preserveState: true, preserveScroll: true, replace: true }
            );
        });
    };

    const switchDivision = (div) => {
        if (div === selectedDivision) return;
        confirmIfDirty(() => {
            setSelectedDivision(div);
            const first = (sheetsByDivision[div] || [])[0];
            if (first) setSelectedSheetKey(first.key);
        });
    };

    const switchSheet = (sheet) => {
        if (sheet.key === activeSheet?.key) return;
        confirmIfDirty(() => {
            setSelectedDivision(sheet.division);
            setSelectedSheetKey(sheet.key);
        });
    };

    const updateItemField = (index, field, value) => {
        setWorksheetItems((prev) => {
            const next = [...prev];
            next[index] = { ...next[index], [field]: value };
            return next;
        });
        setIsDirty(true);
    };

    const toggleInfo = (idx) => {
        setOpenInfoMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
    };

    const handleSaveWorksheet = (status) => {
        if (!activeTemplate) return;
        if (!employeeName.trim()) {
            setEditingPerson(true);
            return;
        }

        setIsSaving(true);
        router.post(
            route('kpi.worksheet.save'),
            {
                assessment_id: activeAssessment?.id || null,
                kpi_template_id: activeTemplate.id,
                division: activeTemplate.division,
                position_name: activeTemplate.position_name,
                user_id: selectedUserId ? Number(selectedUserId) : null,
                employee_name: employeeName.trim(),
                month: periodMonth,
                year: periodYear,
                status,
                notes: worksheetNotes,
                items: worksheetItems.map((it) => ({
                    ...it,
                    weight: Number(it.weight || 0),
                    target_value: Number(it.target_value || 0),
                    realization_value: it.realization_value === '' || it.realization_value === null ? null : Number(it.realization_value),
                    score: it.score === '' || it.score === null ? null : Number(it.score),
                })),
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => setIsDirty(false),
                onFinish: () => setIsSaving(false),
            }
        );
    };

    const handleDeleteSavedAssessment = (assessment) => {
        Swal.fire({
            title: 'Hapus Nilai?',
            text: `Hapus KPI ${assessment.employee_name} (${getMonthLabel(assessment.month)} ${assessment.year})?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
        }).then((r) => {
            if (r.isConfirmed) {
                router.delete(route('kpi.assessments.destroy', assessment.id), { preserveScroll: true });
            }
        });
    };

    const nextSheetInDivision = useMemo(() => {
        if (!activeSheet) return null;
        const idx = currentDivisionSheets.findIndex((s) => s.key === activeSheet.key);
        if (idx >= 0 && idx < currentDivisionSheets.length - 1) return currentDivisionSheets[idx + 1];
        return null;
    }, [activeSheet, currentDivisionSheets]);

    // Template Editor Modal
    const templateTotalWeight = useMemo(() => {
        return Math.round(
            (templateForm.data.items || []).reduce((acc, it) => acc + (Number(it.weight) || 0), 0) * 100
        ) / 100;
    }, [templateForm.data.items]);

    const openCreateTemplateModal = () => {
        setEditingTemplate(null);
        templateForm.clearErrors();
        templateForm.setData({
            division: selectedDivision || '',
            position_name: '',
            sheet_label: '',
            default_employees: '',
            description: '',
            items: [emptyTemplateItem()],
        });
        setTemplateModalOpen(true);
    };

    const openEditTemplateModal = (tpl) => {
        setEditingTemplate(tpl);
        templateForm.clearErrors();
        templateForm.setData({
            division: tpl.division || '',
            position_name: tpl.position_name || '',
            sheet_label: tpl.sheet_label || '',
            default_employees: tpl.default_employees || '',
            description: tpl.description || '',
            items: (tpl.items || []).length > 0
                ? tpl.items.map((it) => ({
                    indicator: it.indicator || '',
                    definition: it.definition || '',
                    weight: Number(it.weight || 0),
                    target_value: Number(it.target_value || 0),
                    target_label: it.target_label || '',
                    unit_type: it.unit_type || 'percent',
                    formula_text: it.formula_text || '',
                    calc_type: it.calc_type || 'standard',
                }))
                : [emptyTemplateItem()],
        });
        setTemplateModalOpen(true);
    };

    const submitTemplateModal = (e) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: () => setTemplateModalOpen(false) };
        if (editingTemplate) {
            templateForm.put(route('kpi.templates.update', editingTemplate.id), opts);
        } else {
            templateForm.post(route('kpi.templates.store'), opts);
        }
    };

    const handleDeleteTemplate = (tpl) => {
        Swal.fire({
            title: 'Hapus Lembar?',
            text: `Hapus ${tpl.position_name}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
        }).then((r) => {
            if (r.isConfirmed) {
                router.delete(route('kpi.templates.destroy', tpl.id), {
                    preserveScroll: true,
                    onSuccess: () => setTemplateModalOpen(false),
                });
            }
        });
    };

    const recapRows = useMemo(() => {
        const rows = allSheets.map((sheet) => {
            const a = assessmentBySheetKey[sheet.key] || null;
            return {
                sheet,
                template: sheet.template,
                assessment: a,
                division: sheet.division,
                position_name: sheet.position_name,
                employee_name: a?.employee_name || sheet.employeeName || '-',
                total_score: a ? Number(a.total_score || 0) : null,
                grade: a ? a.grade : 'Belum Diisi',
                status: a ? a.status : 'empty',
                isLinkedUser: sheet.isLinkedUser,
            };
        });

        return rows.filter((row) => {
            if (recapDivision && row.division !== recapDivision) return false;
            if (recapFilter === 'filled' && !row.assessment) return false;
            if (recapFilter === 'empty' && row.assessment) return false;
            if (recapSearch.trim() !== '') {
                const q = recapSearch.trim().toLowerCase();
                if (!`${row.division} ${row.position_name} ${row.employee_name}`.toLowerCase().includes(q)) return false;
            }
            return true;
        });
    }, [allSheets, assessmentBySheetKey, recapDivision, recapFilter, recapSearch]);

    const exportQuery = `month=${periodMonth}&year=${periodYear}${recapDivision ? `&division=${encodeURIComponent(recapDivision)}` : ''}`;
    const activePalette = getScorePalette(computed.totalScore, computed.filledCount > 0);
    const initials = (employeeName || activeTemplate?.position_name || 'K').trim().slice(0, 2).toUpperCase();

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex items-center gap-2.5 min-w-0">
                    <Target className="w-6 h-6 text-blue-600 shrink-0" />
                    <h2 className="font-bold text-xl sm:text-2xl text-slate-900 truncate">KPI</h2>
                </div>
            }
        >
            <Head title="KPI" />

            <div className="space-y-4 pb-8">
                {/* Compact Top Bar: Period + Animated Progress Bar + Mode Toggle */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={periodMonth}
                            onChange={(e) => handlePeriodChange(Number(e.target.value), periodYear)}
                            aria-label="Bulan"
                            className="min-h-[42px] rounded-xl border-slate-300 text-sm font-bold text-slate-900 focus:border-blue-600 focus:ring-blue-600"
                        >
                            {MONTHS.map((m) => (
                                <option key={m.value} value={m.value}>{m.label}</option>
                            ))}
                        </select>
                        <select
                            value={periodYear}
                            onChange={(e) => handlePeriodChange(periodMonth, Number(e.target.value))}
                            aria-label="Tahun"
                            className="min-h-[42px] rounded-xl border-slate-300 text-sm font-bold text-slate-900 focus:border-blue-600 focus:ring-blue-600"
                        >
                            {availableYears.map((y) => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>

                        {/* Visual Progress Bar */}
                        <div className="hidden sm:flex items-center gap-2.5 ml-1 pl-3 border-l border-slate-200">
                            <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-blue-600 rounded-full transition-[width] duration-500 ease-snappy"
                                    style={{ width: `${overallProgress.pct}%` }}
                                />
                            </div>
                            <span className="text-xs font-bold text-slate-700 tabular-nums">
                                {overallProgress.assessed}/{overallProgress.total}
                            </span>
                        </div>
                    </div>

                    <div className="inline-flex bg-slate-100 p-1 rounded-xl w-full md:w-auto">
                        <button
                            type="button"
                            onClick={() => setViewMode('worksheet')}
                            className={`flex-1 md:flex-initial min-h-[38px] px-4 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-200 ease-snappy active:scale-[0.98] ${
                                viewMode === 'worksheet'
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <ClipboardCheck className="w-4 h-4" />
                            <span>Isi KPI</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('recap')}
                            className={`flex-1 md:flex-initial min-h-[38px] px-4 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-200 ease-snappy active:scale-[0.98] ${
                                viewMode === 'recap'
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <BarChart3 className="w-4 h-4" />
                            <span>Rekap</span>
                        </button>
                    </div>
                </div>

                {/* ========================================================= */}
                {/* MODE 1: VISUAL LIVE WORKSHEET                             */}
                {/* ========================================================= */}
                {viewMode === 'worksheet' && (
                    <div className="space-y-4">
                        {/* Clean Division + Person Selector */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-3.5 space-y-2.5">
                            {/* 9 Divisions */}
                            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                                {divisions.map((div) => {
                                    const list = sheetsByDivision[div] || [];
                                    const done = list.filter((s) => Boolean(assessmentBySheetKey[s.key])).length;
                                    const isActive = selectedDivision === div;
                                    const allDone = list.length > 0 && done === list.length;

                                    return (
                                        <button
                                            key={div}
                                            type="button"
                                            onClick={() => switchDivision(div)}
                                            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 border transition-all duration-200 ease-snappy active:scale-[0.97] shrink-0 ${
                                                isActive
                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:-translate-y-0.5'
                                            }`}
                                        >
                                            <span>{div}</span>
                                            <span
                                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums inline-flex items-center gap-0.5 transition-colors ${
                                                    isActive
                                                        ? 'bg-blue-700 text-white'
                                                        : allDone
                                                            ? 'bg-emerald-600 text-white'
                                                            : 'bg-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {allDone && <Check className="w-2.5 h-2.5" />}
                                                {done}/{list.length}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* People / Sheets in Division */}
                            <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100">
                                {currentDivisionSheets.map((sheet) => {
                                    const saved = assessmentBySheetKey[sheet.key];
                                    const isActive = activeSheet?.key === sheet.key;

                                    return (
                                        <button
                                            key={sheet.key}
                                            type="button"
                                            onClick={() => switchSheet(sheet)}
                                            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 border transition-all duration-200 ease-snappy active:scale-[0.97] ${
                                                isActive
                                                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                                                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                                            }`}
                                        >
                                            <span
                                                className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                                                    saved?.status === 'final'
                                                        ? 'bg-emerald-500'
                                                        : saved
                                                            ? 'bg-amber-400'
                                                            : isActive
                                                                ? 'bg-slate-500'
                                                                : 'bg-slate-300'
                                                }`}
                                            />
                                            <span>{sheet.shortLabel}</span>
                                            {sheet.isLinkedUser && (
                                                <User className={`w-3 h-3 shrink-0 ${isActive ? 'text-blue-300' : 'text-blue-600'}`} />
                                            )}
                                            {saved && (
                                                <span className={`text-[11px] font-black tabular-nums ${isActive ? 'text-blue-300' : 'text-blue-600'}`}>
                                                    {formatNumberID(saved.total_score, 0)}%
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                                <button
                                    type="button"
                                    onClick={openCreateTemplateModal}
                                    title="Tambah Lembar KPI"
                                    aria-label="Tambah Lembar KPI"
                                    className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl border border-dashed border-slate-300 text-slate-500 hover:text-blue-600 hover:border-blue-400 inline-flex items-center justify-center transition-colors active:scale-[0.97]"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Active Sheet Card with Smooth Keyed Panel Transition */}
                        {activeSheet && activeTemplate && (
                            <div
                                key={`${activeSheet.key}-${periodMonth}-${periodYear}`}
                                className="bg-white rounded-2xl border border-slate-200 overflow-hidden animate-panel-enter"
                            >
                                {/* Hero Strip: Avatar + Name + Animated Score Gauge */}
                                <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="flex items-center gap-3.5 min-w-0">
                                        <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white font-black text-base flex items-center justify-center shrink-0">
                                            {initials}
                                        </div>
                                        <div className="min-w-0">
                                            {editingPerson ? (
                                                <div className="flex flex-wrap items-center gap-2 animate-dropdown-enter">
                                                    <input
                                                        type="text"
                                                        value={employeeName}
                                                        onChange={(e) => {
                                                            setEmployeeName(e.target.value);
                                                            setIsDirty(true);
                                                        }}
                                                        placeholder="Nama karyawan"
                                                        autoFocus
                                                        className="min-h-[38px] w-44 rounded-xl border-blue-500 text-sm font-bold text-slate-900 py-1 px-2.5"
                                                    />
                                                    <select
                                                        value={selectedUserId}
                                                        onChange={(e) => {
                                                            const uid = e.target.value;
                                                            setSelectedUserId(uid);
                                                            const u = users.find((x) => String(x.id) === String(uid));
                                                            if (u) setEmployeeName(u.name);
                                                            setIsDirty(true);
                                                        }}
                                                        className="min-h-[38px] w-40 rounded-xl border-slate-300 text-xs text-slate-700 py-1 px-2"
                                                    >
                                                        <option value="">Pilih user...</option>
                                                        {users.map((u) => (
                                                            <option key={u.id} value={u.id}>{u.name}</option>
                                                        ))}
                                                    </select>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingPerson(false)}
                                                        className="min-h-[38px] px-3 rounded-xl bg-blue-600 text-white text-xs font-bold"
                                                    >
                                                        OK
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <h3 className="text-lg font-black text-slate-900 truncate">
                                                        {employeeName || activeTemplate.position_name}
                                                    </h3>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingPerson(true)}
                                                        title="Ganti Karyawan"
                                                        aria-label="Ganti Karyawan"
                                                        className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 transition-colors"
                                                    >
                                                        <User className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            )}

                                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                <span className="text-xs font-semibold text-slate-500">
                                                    {activeTemplate.position_name}
                                                </span>
                                                <span className="text-slate-300">•</span>
                                                <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                                    activeAssessment?.status === 'final'
                                                        ? 'bg-emerald-600 text-white'
                                                        : activeAssessment
                                                            ? 'bg-amber-600 text-white'
                                                            : 'bg-slate-200 text-slate-600'
                                                }`}>
                                                    {activeAssessment?.status === 'final' ? 'Final' : activeAssessment ? 'Draft' : 'Belum Diisi'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right: Animated Circular Score Gauge + Compact Tools */}
                                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                                        <div className="flex items-center gap-3">
                                            <ScoreRing value={computed.totalScore} active={computed.filledCount > 0} size={74} strokeWidth={7} />
                                            <div>
                                                <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold transition-colors duration-300 ${activePalette.badge}`}>
                                                    {computed.grade}
                                                </span>
                                                <p className="text-xs font-semibold text-slate-500 mt-1 tabular-nums">
                                                    {computed.filledCount}/{computed.items.length} terisi
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200">
                                            {activeAssessment && canDownloadPdf && (
                                                <a
                                                    href={route('kpi.assessments.pdf', activeAssessment.id)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    title="Cetak PDF"
                                                    aria-label="Cetak PDF"
                                                    className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300 inline-flex items-center justify-center transition-all active:scale-95"
                                                >
                                                    <Printer className="w-4 h-4 text-red-600" />
                                                </a>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => openEditTemplateModal(activeTemplate)}
                                                title="Atur Indikator & Bobot"
                                                aria-label="Atur Indikator & Bobot"
                                                className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:border-slate-300 inline-flex items-center justify-center transition-all active:scale-95"
                                            >
                                                <Settings2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Indicators List: Clean, Animated, Low-Text Interactive Rows */}
                                <div className="divide-y divide-slate-100">
                                    {computed.items.map((item, idx) => {
                                        const quickChoices = QUICK_CHOICES[item.calc_type] || null;
                                        const isEditingTarget = editingTargetIdx === idx;
                                        const isInfoOpen = Boolean(openInfoMap[idx]);
                                        const palette = getScorePalette(item.computed_score, item.is_filled);
                                        const barPct = item.is_filled ? Math.min(100, Math.max(0, item.computed_score)) : 0;

                                        return (
                                            <div
                                                key={idx}
                                                style={{ animationDelay: `${Math.min(idx * 35, 280)}ms` }}
                                                className="p-4 sm:px-5 hover:bg-slate-50/70 transition-colors animate-kpi-row"
                                            >
                                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center">
                                                    {/* Col 1-5: Number + Concise Indicator Title + Expandable (i) Info */}
                                                    <div className="lg:col-span-5 min-w-0">
                                                        <div className="flex items-start gap-2.5">
                                                            <span
                                                                className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 mt-0.5 transition-colors duration-300 ${
                                                                    item.is_filled ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                                                                }`}
                                                            >
                                                                {idx + 1}
                                                            </span>
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-start gap-1.5">
                                                                    <p className="text-sm font-bold text-slate-900 leading-snug">
                                                                        {item.indicator}
                                                                    </p>
                                                                    {(item.definition || item.formula_text) && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => toggleInfo(idx)}
                                                                            aria-expanded={isInfoOpen}
                                                                            aria-label="Lihat definisi dan rumus"
                                                                            className={`p-1 rounded-md shrink-0 transition-colors ${
                                                                                isInfoOpen ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-blue-600 hover:bg-slate-100'
                                                                            }`}
                                                                        >
                                                                            <Info className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    )}
                                                                </div>

                                                                {/* Inline Weight & Target chips */}
                                                                <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                                                                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold tabular-nums">
                                                                        Bobot {formatNumberID(item.weight, 1)}%
                                                                    </span>

                                                                    {isEditingTarget ? (
                                                                        <span className="inline-flex items-center gap-1">
                                                                            <input
                                                                                type="number"
                                                                                step="any"
                                                                                min="0"
                                                                                value={item.target_value}
                                                                                onChange={(e) => updateItemField(idx, 'target_value', e.target.value)}
                                                                                onBlur={() => setEditingTargetIdx(null)}
                                                                                autoFocus
                                                                                className="w-24 rounded-lg border-blue-500 text-xs font-bold py-0.5 px-2 tabular-nums"
                                                                            />
                                                                        </span>
                                                                    ) : (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setEditingTargetIdx(idx)}
                                                                            className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-bold tabular-nums inline-flex items-center gap-1 transition-colors"
                                                                            title="Klik untuk ubah target"
                                                                        >
                                                                            <span>Target {formatValueByUnit(item.target_value, item.unit_type, item.target_label)}</span>
                                                                            <Edit3 className="w-2.5 h-2.5 opacity-60" />
                                                                        </button>
                                                                    )}
                                                                </div>

                                                                {/* Smooth Collapsible Definition & Formula */}
                                                                <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-snappy ${isInfoOpen ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0'}`}>
                                                                    <div className="overflow-hidden">
                                                                        <div className="rounded-xl bg-slate-100 p-2.5 text-xs text-slate-600 space-y-1">
                                                                            {item.definition && <p>{item.definition}</p>}
                                                                            {item.formula_text && (
                                                                                <p className="font-semibold text-slate-800 whitespace-pre-line">
                                                                                    Rumus: {item.formula_text}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Col 6-10: Interactive Realization Input (Slider / Rupiah / Quick Segmented) */}
                                                    <div className="lg:col-span-5">
                                                        {item.unit_type === 'currency' ? (
                                                            <div className="space-y-1.5">
                                                                <div className="relative">
                                                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">Rp</span>
                                                                    <input
                                                                        type="text"
                                                                        inputMode="numeric"
                                                                        value={formatRupiahInput(item.realization_value)}
                                                                        onChange={(e) => updateItemField(idx, 'realization_value', parseRupiahInput(e.target.value))}
                                                                        placeholder="Isi realisasi omzet..."
                                                                        className="w-full min-h-[44px] pl-10 pr-3.5 text-right rounded-xl border-slate-300 focus:border-blue-600 focus:ring-blue-600 text-sm font-black text-slate-900 tabular-nums transition-colors"
                                                                    />
                                                                </div>
                                                                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                                                    <div
                                                                        className={`h-full rounded-full transition-[width,background-color] duration-300 ease-snappy ${palette.bar}`}
                                                                        style={{ width: `${barPct}%` }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        ) : item.unit_type === 'percent' ? (
                                                            <div className="space-y-2">
                                                                <div className="flex items-center gap-3">
                                                                    <input
                                                                        type="range"
                                                                        min="0"
                                                                        max="120"
                                                                        step="1"
                                                                        value={item.realization_value === '' ? 0 : Math.min(120, Math.max(0, Number(item.realization_value) || 0))}
                                                                        onChange={(e) => updateItemField(idx, 'realization_value', e.target.value)}
                                                                        aria-label={`Slider realisasi ${item.indicator}`}
                                                                        className="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                                                                    />
                                                                    <div className="relative w-24 shrink-0">
                                                                        <input
                                                                            type="number"
                                                                            step="any"
                                                                            min="0"
                                                                            value={item.realization_value}
                                                                            onChange={(e) => updateItemField(idx, 'realization_value', e.target.value)}
                                                                            placeholder="0"
                                                                            className="w-full min-h-[40px] pl-2.5 pr-7 text-right rounded-xl border-slate-300 focus:border-blue-600 focus:ring-blue-600 text-sm font-black text-slate-900 tabular-nums"
                                                                        />
                                                                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-1.5">
                                                                    {[80, 90, 95, 100].map((p) => (
                                                                        <button
                                                                            key={p}
                                                                            type="button"
                                                                            onClick={() => updateItemField(idx, 'realization_value', String(p))}
                                                                            className={`min-h-[30px] px-2.5 rounded-lg text-xs font-bold border transition-all duration-150 active:scale-95 ${
                                                                                String(item.realization_value) === String(p)
                                                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                                                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'
                                                                            }`}
                                                                        >
                                                                            {p}%
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        ) : quickChoices ? (
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                {quickChoices.map((opt) => {
                                                                    const selected = String(item.realization_value) === opt.value;
                                                                    return (
                                                                        <button
                                                                            key={opt.label}
                                                                            type="button"
                                                                            onClick={() => updateItemField(idx, 'realization_value', opt.value)}
                                                                            className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold inline-flex flex-col items-center justify-center transition-all duration-150 active:scale-95 ${
                                                                                selected
                                                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                                                    : 'bg-white text-slate-800 border-slate-200 hover:border-blue-400 hover:bg-blue-50/40'
                                                                            }`}
                                                                        >
                                                                            <span>{opt.label}</span>
                                                                            <span className={`text-[10px] font-semibold ${selected ? 'text-blue-100' : 'text-slate-400'}`}>
                                                                                {opt.sub}
                                                                            </span>
                                                                        </button>
                                                                    );
                                                                })}
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    min="0"
                                                                    value={item.realization_value}
                                                                    onChange={(e) => updateItemField(idx, 'realization_value', e.target.value)}
                                                                    placeholder="#"
                                                                    aria-label="Angka kustom"
                                                                    className="w-16 min-h-[42px] text-center rounded-xl border-slate-300 text-sm font-black tabular-nums focus:border-blue-600 focus:ring-blue-600"
                                                                />
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center gap-3">
                                                                <input
                                                                    type="range"
                                                                    min="0"
                                                                    max={Math.max(10, Math.ceil(Number(item.target_value || 10) * 1.2))}
                                                                    step="1"
                                                                    value={item.realization_value === '' ? 0 : Number(item.realization_value) || 0}
                                                                    onChange={(e) => updateItemField(idx, 'realization_value', e.target.value)}
                                                                    aria-label={`Slider ${item.indicator}`}
                                                                    className="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                                                                />
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    min="0"
                                                                    value={item.realization_value}
                                                                    onChange={(e) => updateItemField(idx, 'realization_value', e.target.value)}
                                                                    placeholder="0"
                                                                    className="w-24 min-h-[40px] px-3 text-right rounded-xl border-slate-300 text-sm font-black text-slate-900 tabular-nums focus:border-blue-600 focus:ring-blue-600"
                                                                />
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Col 11-12: Animated Live Score & Contribution */}
                                                    <div className="lg:col-span-2 flex lg:flex-col items-center lg:items-end justify-between gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                                                        <div className="flex items-baseline gap-1.5">
                                                            <span className={`text-base font-black tabular-nums transition-colors duration-300 ${palette.text}`}>
                                                                {item.is_filled ? `${formatNumberID(item.computed_score, 1)}%` : '-'}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden hidden sm:block">
                                                                <div
                                                                    className={`h-full rounded-full transition-[width,background-color] duration-300 ease-snappy ${palette.bar}`}
                                                                    style={{ width: `${barPct}%` }}
                                                                />
                                                            </div>
                                                            <span className="text-xs font-bold text-slate-500 tabular-nums">
                                                                {item.is_filled ? `+${formatNumberID(item.computed_weighted, 1)}` : '0'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Collapsible Optional Notes */}
                                <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-snappy ${showNotesBox ? 'grid-rows-[1fr] opacity-100 border-t border-slate-200' : 'grid-rows-[0fr] opacity-0'}`}>
                                    <div className="overflow-hidden">
                                        <div className="p-4 sm:px-5 bg-slate-50">
                                            <textarea
                                                rows={2}
                                                value={worksheetNotes}
                                                onChange={(e) => {
                                                    setWorksheetNotes(e.target.value);
                                                    setIsDirty(true);
                                                }}
                                                placeholder="Catatan evaluasi..."
                                                className="w-full rounded-xl border-slate-300 bg-white text-sm focus:border-blue-600 focus:ring-blue-600"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Compact Bottom Action Bar */}
                                <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowNotesBox((v) => !v)}
                                            className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                                                showNotesBox || worksheetNotes
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            <MessageSquare className="w-3.5 h-3.5" />
                                            <span>Catatan</span>
                                        </button>

                                        {computed.filledCount > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setWorksheetItems((prev) => prev.map((it) => ({ ...it, realization_value: '', score: '' })));
                                                    setIsDirty(true);
                                                }}
                                                title="Kosongkan nilai"
                                                aria-label="Kosongkan nilai"
                                                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-900 inline-flex items-center justify-center transition-colors"
                                            >
                                                <RotateCcw className="w-4 h-4" />
                                            </button>
                                        )}

                                        {activeAssessment && (
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteSavedAssessment(activeAssessment)}
                                                title="Hapus nilai tersimpan"
                                                aria-label="Hapus nilai tersimpan"
                                                className="min-h-[40px] min-w-[40px] rounded-xl border border-red-200 bg-white text-red-600 hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}

                                        {isDirty && (
                                            <span className="hidden sm:inline-block w-2.5 h-2.5 rounded-full bg-amber-500" title="Belum disimpan" />
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 ml-auto">
                                        <button
                                            type="button"
                                            disabled={isSaving}
                                            onClick={() => handleSaveWorksheet('draft')}
                                            className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-bold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-50"
                                        >
                                            <Save className="w-4 h-4" />
                                            <span>Draft</span>
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isSaving}
                                            onClick={() => handleSaveWorksheet('final')}
                                            className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] disabled:opacity-50"
                                        >
                                            <CheckCircle2 className="w-4 h-4" />
                                            <span>{isSaving ? 'Menyimpan...' : 'Simpan'}</span>
                                        </button>
                                        {nextSheetInDivision && (
                                            <button
                                                type="button"
                                                onClick={() => switchSheet(nextSheetInDivision)}
                                                title={`Lanjut ke ${nextSheetInDivision.shortLabel}`}
                                                className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center gap-1 transition-all active:scale-[0.98]"
                                            >
                                                <span className="hidden sm:inline">{nextSheetInDivision.shortLabel}</span>
                                                <ChevronRight className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ========================================================= */}
                {/* MODE 2: VISUAL RECAP                                      */}
                {/* ========================================================= */}
                {viewMode === 'recap' && (
                    <div className="space-y-4 animate-panel-enter">
                        {/* 9 Visual Division Ring Cards */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                            {divisions.map((div, idx) => {
                                const list = sheetsByDivision[div] || [];
                                const filled = list.filter((s) => Boolean(assessmentBySheetKey[s.key]));
                                const avg = filled.length > 0
                                    ? Math.round((filled.reduce((s, sh) => s + Number(assessmentBySheetKey[sh.key].total_score || 0), 0) / filled.length) * 10) / 10
                                    : 0;

                                return (
                                    <button
                                        key={div}
                                        type="button"
                                        style={{ animationDelay: `${idx * 30}ms` }}
                                        onClick={() => {
                                            setSelectedDivision(div);
                                            if (list[0]) setSelectedSheetKey(list[0].key);
                                            setViewMode('worksheet');
                                        }}
                                        className="animate-kpi-row bg-white rounded-2xl border border-slate-200 hover:border-blue-600 hover:-translate-y-0.5 hover:shadow-md p-3.5 flex items-center gap-3 text-left transition-all duration-200 ease-snappy group"
                                    >
                                        <ScoreRing value={avg} active={filled.length > 0} size={50} strokeWidth={5} />
                                        <div className="min-w-0">
                                            <p className="text-xs font-black text-slate-900 group-hover:text-blue-600 truncate transition-colors">
                                                {div}
                                            </p>
                                            <p className="text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
                                                {filled.length}/{list.length} terisi
                                            </p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Filter + Export Bar */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2 flex-1">
                                <div className="inline-flex bg-slate-100 p-1 rounded-xl">
                                    {[
                                        { id: 'all', label: `Semua (${allSheets.length})` },
                                        { id: 'filled', label: `Dinilai (${overallProgress.assessed})` },
                                        { id: 'empty', label: `Belum (${overallProgress.total - overallProgress.assessed})` },
                                    ].map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setRecapFilter(tab.id)}
                                            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors ${
                                                recapFilter === tab.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                <select
                                    value={recapDivision}
                                    onChange={(e) => setRecapDivision(e.target.value)}
                                    aria-label="Filter Divisi"
                                    className="min-h-[40px] rounded-xl border-slate-300 text-xs font-bold"
                                >
                                    <option value="">Semua Divisi</option>
                                    {divisions.map((d) => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                </select>

                                <div className="relative flex-1 min-w-[160px]">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={recapSearch}
                                        onChange={(e) => setRecapSearch(e.target.value)}
                                        placeholder="Cari..."
                                        className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border-slate-300 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                {canDownloadPdf && (
                                    <a
                                        href={`${route('kpi.export.pdf')}?${exportQuery}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                                    >
                                        <FileText className="w-4 h-4 text-red-600" />
                                        <span>PDF</span>
                                    </a>
                                )}
                                <a
                                    href={`${route('kpi.export.excel')}?${exportQuery}`}
                                    className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                                >
                                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                                    <span>Excel</span>
                                </a>
                            </div>
                        </div>

                        {/* Visual Score List */}
                        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                            {recapRows.map((row, idx) => {
                                const hasScore = row.total_score !== null;
                                const pal = getScorePalette(row.total_score || 0, hasScore);
                                const pct = hasScore ? Math.min(100, Math.max(0, row.total_score)) : 0;

                                return (
                                    <div
                                        key={row.sheet.key}
                                        style={{ animationDelay: `${Math.min(idx * 25, 250)}ms` }}
                                        onClick={() => {
                                            setSelectedDivision(row.sheet.division);
                                            setSelectedSheetKey(row.sheet.key);
                                            setViewMode('worksheet');
                                        }}
                                        className="animate-kpi-row p-3.5 sm:px-5 hover:bg-slate-50 cursor-pointer transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-black shrink-0">
                                                {row.division}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900 truncate">{row.employee_name}</p>
                                                <p className="text-xs text-slate-500 truncate">{row.position_name}</p>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-24 sm:w-32 h-2 bg-slate-200 rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full transition-[width] duration-500 ease-snappy ${pal.bar}`}
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                                <span className={`w-14 text-right text-sm font-black tabular-nums ${pal.text}`}>
                                                    {hasScore ? `${formatNumberID(row.total_score, 1)}%` : '-'}
                                                </span>
                                            </div>

                                            <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                                row.status === 'final'
                                                    ? 'bg-emerald-600 text-white'
                                                    : row.status === 'draft'
                                                        ? 'bg-amber-600 text-white'
                                                        : 'bg-slate-200 text-slate-600'
                                            }`}>
                                                {row.status === 'final' ? 'Final' : row.status === 'draft' ? 'Draft' : 'Belum'}
                                            </span>

                                            {row.assessment && canDownloadPdf && (
                                                <a
                                                    href={route('kpi.assessments.pdf', row.assessment.id)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    aria-label="PDF"
                                                    className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100"
                                                >
                                                    <Printer className="w-4 h-4 text-red-600" />
                                                </a>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedDivision(row.sheet.division);
                                                    setSelectedSheetKey(row.sheet.key);
                                                    setViewMode('worksheet');
                                                }}
                                                className="min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold active:scale-95 transition-transform"
                                            >
                                                {row.assessment ? 'Buka' : 'Isi'}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* SECONDARY MODAL: ATUR INDIKATOR / TAMBAH LEMBAR */}
            {templateModalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 animate-backdrop-enter">
                    <form
                        onSubmit={submitTemplateModal}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="kpi-tpl-title"
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden animate-modal-enter"
                    >
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                            <h3 id="kpi-tpl-title" className="text-base font-black text-slate-900">
                                {editingTemplate ? `Atur: ${editingTemplate.position_name}` : 'Tambah Lembar KPI'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setTemplateModalOpen(false)}
                                aria-label="Tutup"
                                className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 hover:bg-slate-100 inline-flex items-center justify-center"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 rounded-2xl border border-slate-200 p-3.5">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Divisi *</label>
                                    <input
                                        type="text"
                                        list="kpi-div-list"
                                        value={templateForm.data.division}
                                        onChange={(e) => templateForm.setData('division', e.target.value)}
                                        className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm"
                                        required
                                    />
                                    <datalist id="kpi-div-list">
                                        {divisions.map((d) => <option key={d} value={d} />)}
                                    </datalist>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Jabatan *</label>
                                    <input
                                        type="text"
                                        value={templateForm.data.position_name}
                                        onChange={(e) => templateForm.setData('position_name', e.target.value)}
                                        className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Nama Default</label>
                                    <input
                                        type="text"
                                        value={templateForm.data.default_employees}
                                        onChange={(e) => templateForm.setData('default_employees', e.target.value)}
                                        className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                                <span className={`px-3 py-1 rounded-lg text-xs font-bold tabular-nums inline-flex items-center gap-1 ${
                                    Math.abs(templateTotalWeight - 100) < 0.01 ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                                }`}>
                                    {Math.abs(templateTotalWeight - 100) >= 0.01 && <AlertCircle className="w-3.5 h-3.5" />}
                                    Total Bobot: {formatNumberID(templateTotalWeight, 1)}%
                                </span>
                                <button
                                    type="button"
                                    onClick={() => templateForm.setData('items', [...templateForm.data.items, emptyTemplateItem()])}
                                    className="min-h-[38px] px-3 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Tambah Indikator</span>
                                </button>
                            </div>

                            <div className="space-y-2.5">
                                {templateForm.data.items.map((item, idx) => (
                                    <div key={idx} className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-black text-slate-700">#{idx + 1}</span>
                                            {templateForm.data.items.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => templateForm.setData('items', templateForm.data.items.filter((_, i) => i !== idx))}
                                                    className="text-xs font-bold text-red-600 hover:underline"
                                                >
                                                    Hapus
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                            <input
                                                type="text"
                                                value={item.indicator}
                                                placeholder="Nama indikator *"
                                                onChange={(e) => {
                                                    const next = [...templateForm.data.items];
                                                    next[idx] = { ...next[idx], indicator: e.target.value };
                                                    templateForm.setData('items', next);
                                                }}
                                                className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm"
                                                required
                                            />
                                            <input
                                                type="text"
                                                value={item.definition}
                                                placeholder="Definisi (opsional)"
                                                onChange={(e) => {
                                                    const next = [...templateForm.data.items];
                                                    next[idx] = { ...next[idx], definition: e.target.value };
                                                    templateForm.setData('items', next);
                                                }}
                                                className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm"
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                            <input
                                                type="number"
                                                step="any"
                                                min="0"
                                                max="100"
                                                value={item.weight}
                                                placeholder="Bobot %"
                                                onChange={(e) => {
                                                    const next = [...templateForm.data.items];
                                                    next[idx] = { ...next[idx], weight: e.target.value };
                                                    templateForm.setData('items', next);
                                                }}
                                                className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm tabular-nums"
                                                required
                                            />
                                            <select
                                                value={item.unit_type}
                                                onChange={(e) => {
                                                    const next = [...templateForm.data.items];
                                                    next[idx] = { ...next[idx], unit_type: e.target.value };
                                                    templateForm.setData('items', next);
                                                }}
                                                className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm"
                                            >
                                                {UNIT_OPTIONS.map((u) => (
                                                    <option key={u.value} value={u.value}>{u.label}</option>
                                                ))}
                                            </select>
                                            <input
                                                type="number"
                                                step="any"
                                                min="0"
                                                value={item.target_value}
                                                placeholder="Target"
                                                onChange={(e) => {
                                                    const next = [...templateForm.data.items];
                                                    next[idx] = { ...next[idx], target_value: e.target.value };
                                                    templateForm.setData('items', next);
                                                }}
                                                className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm tabular-nums"
                                                required
                                            />
                                            <select
                                                value={item.calc_type}
                                                onChange={(e) => {
                                                    const next = [...templateForm.data.items];
                                                    next[idx] = { ...next[idx], calc_type: e.target.value };
                                                    templateForm.setData('items', next);
                                                }}
                                                className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm"
                                            >
                                                {Object.entries(calcTypes).map(([k, lbl]) => (
                                                    <option key={k} value={k}>{lbl}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
                            <div>
                                {editingTemplate && (
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteTemplate(editingTemplate)}
                                        className="min-h-[42px] px-3.5 rounded-xl border border-red-200 bg-white text-red-600 hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1.5"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                        <span>Hapus</span>
                                    </button>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setTemplateModalOpen(false)}
                                    className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={templateForm.processing}
                                    className="min-h-[42px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold disabled:opacity-50"
                                >
                                    Simpan
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
