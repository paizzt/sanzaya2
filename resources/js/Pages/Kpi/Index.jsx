import React, { useState, useMemo, useEffect } from 'react';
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
    { value: 'number', label: 'Angka / Jumlah' },
];

const QUICK_CHOICES = {
    pelanggaran_driver: [
        { label: '0 (100%)', value: '0' },
        { label: '1 (80%)', value: '1' },
        { label: '2 (60%)', value: '2' },
        { label: '3+ (0%)', value: '3' },
    ],
    temuan_acc: [
        { label: '0-1 (120%)', value: '0' },
        { label: '2 (110%)', value: '2' },
        { label: '3 (100%)', value: '3' },
        { label: '4-6 (80%)', value: '4' },
        { label: '>6 (0%)', value: '7' },
    ],
    temuan_it: [
        { label: '<4 (120%)', value: '0' },
        { label: '4 (100%)', value: '4' },
        { label: '>4 (0%)', value: '5' },
    ],
    pelanggan_aktif: [
        { label: '7+ (120%)', value: '7' },
        { label: '6 (110%)', value: '6' },
        { label: '5 (100%)', value: '5' },
        { label: '4 (80%)', value: '4' },
        { label: '<4 (0%)', value: '3' },
    ],
    akuisisi_baru: [
        { label: '2+ (120%)', value: '2' },
        { label: '1 (100%)', value: '1' },
        { label: '0 (0%)', value: '0' },
    ],
};

const getMonthLabel = (month) => {
    const found = MONTHS.find((m) => Number(m.value) === Number(month));
    return found ? found.label : 'Januari';
};

const formatNumberID = (num, maxDecimals = 2) => {
    if (num === null || num === undefined || num === '' || Number.isNaN(Number(num))) {
        return '-';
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

const formatValueByUnit = (val, unitType, customLabel = null) => {
    if (customLabel !== null && customLabel !== undefined && String(customLabel).trim() !== '') {
        return String(customLabel);
    }
    if (val === null || val === undefined || val === '') {
        return '-';
    }
    const num = Number(val);
    if (Number.isNaN(num)) return '-';
    if (unitType === 'currency') {
        return 'Rp ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(num);
    }
    if (unitType === 'percent') {
        return formatNumberID(num, 1) + '%';
    }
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

const resolveGrade = (totalScore, hasAnyRealization) => {
    if (!hasAnyRealization) return 'Belum Dinilai';
    if (totalScore >= 100) return 'Sangat Baik';
    if (totalScore >= 85) return 'Baik';
    if (totalScore >= 70) return 'Cukup';
    return 'Perlu Perbaikan';
};

const getGradeBadgeStyle = (grade) => {
    switch (grade) {
        case 'Sangat Baik':
            return 'bg-emerald-600 text-white';
        case 'Baik':
            return 'bg-blue-600 text-white';
        case 'Cukup':
            return 'bg-amber-600 text-white';
        case 'Perlu Perbaikan':
            return 'bg-red-600 text-white';
        default:
            return 'bg-slate-600 text-white';
    }
};

const getScoreTextColor = (score, filled) => {
    if (!filled) return 'text-slate-400';
    if (score >= 100) return 'text-emerald-700';
    if (score >= 85) return 'text-blue-700';
    if (score >= 70) return 'text-amber-700';
    return 'text-red-700';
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

    // Main view mode: 'worksheet' (default, directly usable) | 'recap' (all divisions summary)
    const [viewMode, setViewMode] = useState('worksheet');
    const [periodMonth, setPeriodMonth] = useState(Number(filters.month || new Date().getMonth() + 1));
    const [periodYear, setPeriodYear] = useState(Number(filters.year || new Date().getFullYear()));

    // Selected Division & Sheet (Template)
    const initialDivision = divisions[0] || templates[0]?.division || '';
    const [selectedDivision, setSelectedDivision] = useState(initialDivision);
    const [selectedTemplateId, setSelectedTemplateId] = useState(() => {
        const firstInDiv = templates.find((t) => t.division === initialDivision) || templates[0];
        return firstInDiv ? firstInDiv.id : null;
    });

    // Editable inline worksheet state
    const [employeeName, setEmployeeName] = useState('');
    const [selectedUserId, setSelectedUserId] = useState('');
    const [worksheetNotes, setWorksheetNotes] = useState('');
    const [worksheetItems, setWorksheetItems] = useState([]);
    const [isDirty, setIsDirty] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingTargetIdx, setEditingTargetIdx] = useState(null);

    // Recap filters
    const [recapFilter, setRecapFilter] = useState('all'); // 'all' | 'filled' | 'empty'
    const [recapDivision, setRecapDivision] = useState('');
    const [recapSearch, setRecapSearch] = useState('');

    // Template settings modal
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

    // Map assessments by kpi_template_id for the active (month, year)
    const assessmentByTemplateId = useMemo(() => {
        const map = {};
        assessments.forEach((a) => {
            if (a.kpi_template_id) {
                map[a.kpi_template_id] = a;
            }
        });
        return map;
    }, [assessments]);

    // Group templates by division
    const templatesByDivision = useMemo(() => {
        const grouped = {};
        divisions.forEach((d) => {
            grouped[d] = [];
        });
        templates.forEach((t) => {
            if (!grouped[t.division]) grouped[t.division] = [];
            grouped[t.division].push(t);
        });
        return grouped;
    }, [templates, divisions]);

    const currentDivisionTemplates = useMemo(() => {
        return templatesByDivision[selectedDivision] || [];
    }, [templatesByDivision, selectedDivision]);

    const activeTemplate = useMemo(() => {
        return templates.find((t) => Number(t.id) === Number(selectedTemplateId))
            || currentDivisionTemplates[0]
            || templates[0]
            || null;
    }, [templates, selectedTemplateId, currentDivisionTemplates]);

    const activeAssessment = useMemo(() => {
        if (!activeTemplate) return null;
        return assessmentByTemplateId[activeTemplate.id] || null;
    }, [activeTemplate, assessmentByTemplateId]);

    const findMatchingUser = (tpl) => {
        if (!tpl?.default_employees) return null;
        const hint = tpl.default_employees.split(',')[0].trim().toLowerCase();
        if (!hint) return null;
        return users.find((u) => {
            const name = (u.name || '').trim().toLowerCase();
            return name === hint || name.includes(hint) || hint.includes(name);
        }) || null;
    };

    // Hydrate inline worksheet whenever activeTemplate, activeAssessment, or period changes
    useEffect(() => {
        if (!activeTemplate) {
            setWorksheetItems([]);
            setEmployeeName('');
            setSelectedUserId('');
            setWorksheetNotes('');
            setIsDirty(false);
            setEditingTargetIdx(null);
            return;
        }

        if (activeAssessment) {
            setEmployeeName(activeAssessment.employee_name || '');
            setSelectedUserId(activeAssessment.user_id ? String(activeAssessment.user_id) : '');
            setWorksheetNotes(activeAssessment.notes || '');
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
            const matched = findMatchingUser(activeTemplate);
            const fallbackName = activeTemplate.default_employees
                ? activeTemplate.default_employees.split(',')[0].trim()
                : activeTemplate.position_name;

            setSelectedUserId(matched ? String(matched.id) : '');
            setEmployeeName(matched ? matched.name : fallbackName);
            setWorksheetNotes('');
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
    }, [activeTemplate?.id, activeAssessment?.id, activeAssessment?.updated_at, periodMonth, periodYear]);

    // Sync local period state when Inertia reloads filters
    useEffect(() => {
        if (filters.month) setPeriodMonth(Number(filters.month));
        if (filters.year) setPeriodYear(Number(filters.year));
    }, [filters.month, filters.year]);

    // Modal Escape handler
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

    // Live calculation of active worksheet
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

    // Overall progress across all templates in this period
    const overallProgress = useMemo(() => {
        const total = templates.length;
        const assessed = templates.filter((t) => Boolean(assessmentByTemplateId[t.id])).length;
        const finalCount = templates.filter((t) => assessmentByTemplateId[t.id]?.status === 'final').length;
        const scores = assessments.map((a) => Number(a.total_score || 0));
        const avg = scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
        return { total, assessed, finalCount, avg };
    }, [templates, assessmentByTemplateId, assessments]);

    const handlePeriodChange = (nextMonth, nextYear) => {
        const proceed = () => {
            setPeriodMonth(nextMonth);
            setPeriodYear(nextYear);
            router.get(
                route('kpi.index'),
                { month: nextMonth, year: nextYear },
                { preserveState: true, preserveScroll: true, replace: true }
            );
        };

        if (isDirty) {
            Swal.fire({
                title: 'Perubahan Belum Disimpan',
                text: 'Jika pindah bulan/tahun sekarang, angka yang belum disimpan akan hilang.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Pindah Saja',
                cancelButtonText: 'Batal',
            }).then((r) => {
                if (r.isConfirmed) proceed();
            });
            return;
        }
        proceed();
    };

    const switchDivision = (div) => {
        const doSwitch = () => {
            setSelectedDivision(div);
            const first = (templatesByDivision[div] || [])[0];
            if (first) setSelectedTemplateId(first.id);
        };
        if (isDirty) {
            Swal.fire({
                title: 'Perubahan Belum Disimpan',
                text: 'Simpan dulu atau pindah tanpa menyimpan perubahan lembar ini?',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Pindah Tanpa Simpan',
                cancelButtonText: 'Kembali',
            }).then((r) => {
                if (r.isConfirmed) doSwitch();
            });
            return;
        }
        doSwitch();
    };

    const switchTemplate = (tpl) => {
        if (Number(tpl.id) === Number(activeTemplate?.id)) return;
        const doSwitch = () => {
            setSelectedDivision(tpl.division);
            setSelectedTemplateId(tpl.id);
        };
        if (isDirty) {
            Swal.fire({
                title: 'Perubahan Belum Disimpan',
                text: 'Pindah lembar tanpa menyimpan angka yang baru diisi?',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Pindah Saja',
                cancelButtonText: 'Kembali',
            }).then((r) => {
                if (r.isConfirmed) doSwitch();
            });
            return;
        }
        doSwitch();
    };

    const updateItemField = (index, field, value) => {
        setWorksheetItems((prev) => {
            const next = [...prev];
            next[index] = { ...next[index], [field]: value };
            return next;
        });
        setIsDirty(true);
    };

    const handleSaveWorksheet = (status) => {
        if (!activeTemplate) return;
        if (!employeeName.trim()) {
            Swal.fire({
                icon: 'warning',
                title: 'Nama Karyawan Wajib Diisi',
                text: 'Isi nama karyawan yang dinilai terlebih dahulu.',
            });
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
                onSuccess: () => {
                    setIsDirty(false);
                },
                onFinish: () => {
                    setIsSaving(false);
                },
            }
        );
    };

    const handleClearInputs = () => {
        setWorksheetItems((prev) => prev.map((it) => ({ ...it, realization_value: '', score: '' })));
        setIsDirty(true);
    };

    const handleDeleteSavedAssessment = (assessment) => {
        Swal.fire({
            title: 'Hapus Nilai Bulan Ini?',
            text: `Data nilai KPI ${assessment.employee_name} untuk ${getMonthLabel(assessment.month)} ${assessment.year} akan dihapus.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((r) => {
            if (r.isConfirmed) {
                router.delete(route('kpi.assessments.destroy', assessment.id), { preserveScroll: true });
            }
        });
    };

    // Next sheet helper
    const nextTemplateInDivision = useMemo(() => {
        if (!activeTemplate) return null;
        const idx = currentDivisionTemplates.findIndex((t) => Number(t.id) === Number(activeTemplate.id));
        if (idx >= 0 && idx < currentDivisionTemplates.length - 1) {
            return currentDivisionTemplates[idx + 1];
        }
        return null;
    }, [activeTemplate, currentDivisionTemplates]);

    // Template Editor Modal handlers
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
        const opts = {
            preserveScroll: true,
            onSuccess: () => setTemplateModalOpen(false),
        };
        if (editingTemplate) {
            templateForm.put(route('kpi.templates.update', editingTemplate.id), opts);
        } else {
            templateForm.post(route('kpi.templates.store'), opts);
        }
    };

    const handleDeleteTemplate = (tpl) => {
        Swal.fire({
            title: 'Hapus Lembar KPI Ini?',
            text: `Lembar ${tpl.division} - ${tpl.position_name} akan dihapus dari daftar.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'Ya, Hapus',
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

    // Recap rows combining all 23 templates + any saved assessment
    const recapRows = useMemo(() => {
        const rows = templates.map((tpl) => {
            const a = assessmentByTemplateId[tpl.id] || null;
            return {
                template: tpl,
                assessment: a,
                division: tpl.division,
                position_name: tpl.position_name,
                employee_name: a?.employee_name || tpl.default_employees || '-',
                total_score: a ? Number(a.total_score || 0) : null,
                grade: a ? a.grade : 'Belum Diisi',
                status: a ? a.status : 'empty',
            };
        });

        return rows.filter((row) => {
            if (recapDivision && row.division !== recapDivision) return false;
            if (recapFilter === 'filled' && !row.assessment) return false;
            if (recapFilter === 'empty' && row.assessment) return false;
            if (recapSearch.trim() !== '') {
                const q = recapSearch.trim().toLowerCase();
                const hay = `${row.division} ${row.position_name} ${row.employee_name}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [templates, assessmentByTemplateId, recapDivision, recapFilter, recapSearch]);

    const exportQuery = `month=${periodMonth}&year=${periodYear}${recapDivision ? `&division=${encodeURIComponent(recapDivision)}` : ''}`;

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex items-center gap-2.5 min-w-0">
                    <Target className="w-6 h-6 text-blue-600 shrink-0" />
                    <h2 className="font-bold text-xl sm:text-2xl text-slate-900 truncate">
                        KPI Karyawan
                    </h2>
                </div>
            }
        >
            <Head title="KPI Karyawan" />

            <div className="space-y-4 pb-8">
                {/* Top Control Bar: Period + Progress + Mode Switch */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Periode:</span>
                            <select
                                value={periodMonth}
                                onChange={(e) => handlePeriodChange(Number(e.target.value), periodYear)}
                                aria-label="Pilih Bulan"
                                className="min-h-[44px] rounded-xl border-slate-300 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:ring-blue-600"
                            >
                                {MONTHS.map((m) => (
                                    <option key={m.value} value={m.value}>{m.label}</option>
                                ))}
                            </select>
                            <select
                                value={periodYear}
                                onChange={(e) => handlePeriodChange(periodMonth, Number(e.target.value))}
                                aria-label="Pilih Tahun"
                                className="min-h-[44px] rounded-xl border-slate-300 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:ring-blue-600"
                            >
                                {availableYears.map((y) => (
                                    <option key={y} value={y}>{y}</option>
                                ))}
                            </select>

                            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200 text-xs text-slate-600">
                                <span className="font-bold text-slate-900 tabular-nums">
                                    {overallProgress.assessed}/{overallProgress.total}
                                </span>
                                <span>lembar terisi</span>
                                {overallProgress.assessed > 0 && (
                                    <>
                                        <span className="text-slate-300">|</span>
                                        <span>Rata-rata <strong className="text-blue-700 tabular-nums">{formatNumberID(overallProgress.avg, 1)}%</strong></span>
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="inline-flex bg-slate-100 p-1 rounded-xl w-full md:w-auto">
                            <button
                                type="button"
                                onClick={() => setViewMode('worksheet')}
                                className={`flex-1 md:flex-initial min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                                    viewMode === 'worksheet'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <ClipboardCheck className="w-4 h-4 shrink-0" />
                                <span>Isi KPI</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('recap')}
                                className={`flex-1 md:flex-initial min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                                    viewMode === 'recap'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <BarChart3 className="w-4 h-4 shrink-0" />
                                <span>Rekap Bulanan</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* ========================================================= */}
                {/* MODE 1: LEMBAR KERJA KPI LANGSUNG (DEFAULT)               */}
                {/* ========================================================= */}
                {viewMode === 'worksheet' && (
                    <div className="space-y-4">
                        {/* Step 1 & Step 2 Selector Card: Division -> Sheet/Person */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3.5">
                            {/* Step 1: 9 Divisi */}
                            <div>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
                                    1. Pilih Divisi
                                </p>
                                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                                    {divisions.map((div) => {
                                        const list = templatesByDivision[div] || [];
                                        const doneCount = list.filter((t) => Boolean(assessmentByTemplateId[t.id])).length;
                                        const isActive = selectedDivision === div;
                                        const isAllDone = list.length > 0 && doneCount === list.length;

                                        return (
                                            <button
                                                key={div}
                                                type="button"
                                                onClick={() => switchDivision(div)}
                                                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border transition-colors ${
                                                    isActive
                                                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                                                }`}
                                            >
                                                <span>{div}</span>
                                                <span
                                                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums inline-flex items-center gap-0.5 ${
                                                        isActive
                                                            ? 'bg-blue-700 text-white'
                                                            : isAllDone
                                                                ? 'bg-emerald-600 text-white'
                                                                : 'bg-slate-200 text-slate-700'
                                                    }`}
                                                >
                                                    {isAllDone && <Check className="w-3 h-3" />}
                                                    {doneCount}/{list.length}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Step 2: Karyawan / Jabatan dalam Divisi */}
                            <div className="pt-3 border-t border-slate-100">
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                                        2. Pilih Karyawan / Jabatan ({selectedDivision})
                                    </p>
                                    <button
                                        type="button"
                                        onClick={openCreateTemplateModal}
                                        className="text-xs font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1 py-1"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Tambah Lembar</span>
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {currentDivisionTemplates.map((tpl) => {
                                        const saved = assessmentByTemplateId[tpl.id];
                                        const isActive = Number(activeTemplate?.id) === Number(tpl.id);

                                        return (
                                            <button
                                                key={tpl.id}
                                                type="button"
                                                onClick={() => switchTemplate(tpl)}
                                                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-colors ${
                                                    isActive
                                                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                                                }`}
                                            >
                                                <span
                                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                                        saved?.status === 'final'
                                                            ? 'bg-emerald-500'
                                                            : saved
                                                                ? 'bg-amber-400'
                                                                : isActive
                                                                    ? 'bg-slate-500'
                                                                    : 'bg-slate-300'
                                                    }`}
                                                />
                                                <span>{tpl.position_name}</span>
                                                {saved && (
                                                    <span className={`text-xs font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                                                        isActive ? 'bg-slate-700 text-white' : 'bg-blue-600 text-white'
                                                    }`}>
                                                        {formatNumberID(saved.total_score, 1)}%
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Step 3: Active KPI Worksheet Directly On Page */}
                        {activeTemplate && (
                            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                                {/* Worksheet Header: Who + Score + Actions */}
                                <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50">
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                        <div className="space-y-2.5 flex-1 min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">
                                                    {activeTemplate.division}
                                                </span>
                                                <h3 className="text-base sm:text-lg font-black text-slate-900">
                                                    {activeTemplate.position_name}
                                                </h3>
                                                {activeAssessment ? (
                                                    <span className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                                                        activeAssessment.status === 'final'
                                                            ? 'bg-emerald-600 text-white'
                                                            : 'bg-amber-600 text-white'
                                                    }`}>
                                                        {activeAssessment.status === 'final' ? 'Final' : 'Draft Tersimpan'}
                                                    </span>
                                                ) : (
                                                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-slate-200 text-slate-700">
                                                        Belum Diisi ({getMonthLabel(periodMonth)} {periodYear})
                                                    </span>
                                                )}
                                            </div>

                                            {/* Inline Employee Selector */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl">
                                                <div>
                                                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                                                        Nama Karyawan Dinilai
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={employeeName}
                                                        onChange={(e) => {
                                                            setEmployeeName(e.target.value);
                                                            setIsDirty(true);
                                                        }}
                                                        placeholder="Ketik nama karyawan"
                                                        className="w-full min-h-[40px] rounded-xl border-slate-300 bg-white text-sm font-bold text-slate-900 focus:border-blue-600 focus:ring-blue-600"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                                                        Hubungkan ke Akun User (Opsional)
                                                    </label>
                                                    <select
                                                        value={selectedUserId}
                                                        onChange={(e) => {
                                                            const uid = e.target.value;
                                                            setSelectedUserId(uid);
                                                            const u = users.find((x) => String(x.id) === String(uid));
                                                            if (u) setEmployeeName(u.name);
                                                            setIsDirty(true);
                                                        }}
                                                        className="w-full min-h-[40px] rounded-xl border-slate-300 bg-white text-sm text-slate-700 focus:border-blue-600 focus:ring-blue-600"
                                                    >
                                                        <option value="">-- Pilih dari Daftar Pengguna --</option>
                                                        {users.map((u) => (
                                                            <option key={u.id} value={u.id}>{u.name}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Live Total Score Card + Quick Tools */}
                                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
                                            <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 min-w-[175px] flex-1 sm:flex-initial">
                                                <p className="text-[11px] text-slate-300 font-medium">
                                                    Total Score ({getMonthLabel(periodMonth)})
                                                </p>
                                                <div className="flex items-baseline justify-between gap-2 mt-0.5">
                                                    <span className="text-2xl font-black tabular-nums">
                                                        {formatNumberID(computed.totalScore, 1)}%
                                                    </span>
                                                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${getGradeBadgeStyle(computed.grade)}`}>
                                                        {computed.grade}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex sm:flex-col gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditTemplateModal(activeTemplate)}
                                                    className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                                                >
                                                    <Settings2 className="w-3.5 h-3.5" />
                                                    <span>Atur Indikator</span>
                                                </button>
                                                {activeAssessment && canDownloadPdf && (
                                                    <a
                                                        href={route('kpi.assessments.pdf', activeAssessment.id)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                                                    >
                                                        <Printer className="w-3.5 h-3.5 text-red-600" />
                                                        <span>Cetak PDF</span>
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* 1-Line Clear Usage Strip */}
                                <div className="px-4 sm:px-5 py-2.5 bg-blue-50 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
                                    <span>
                                        <strong>3. Isi Nilai:</strong> Masukkan pencapaian pada kolom <strong>Realisasi</strong> (kotak biru). Score dan Total Score dihitung otomatis sesuai rumus, lalu klik <strong>Simpan KPI</strong> di bawah.
                                    </span>
                                    <span className="font-bold tabular-nums">
                                        {computed.filledCount}/{computed.items.length} indikator terisi
                                    </span>
                                </div>

                                {/* Desktop Live KPI Table */}
                                <div className="hidden lg:block overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold text-slate-700">
                                                <th className="py-3 px-3 text-center w-10">No</th>
                                                <th className="py-3 px-3">Indikator KPI & Definisi</th>
                                                <th className="py-3 px-3 text-center w-20">Bobot</th>
                                                <th className="py-3 px-3 text-right w-40">Target / Bulan</th>
                                                <th className="py-3 px-3 w-64 bg-blue-600 text-white">Realisasi Bulan Ini (Isi di Sini)</th>
                                                <th className="py-3 px-3 text-right w-24">Score</th>
                                                <th className="py-3 px-3 text-right w-28">Total Score</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 text-sm">
                                            {computed.items.map((item, idx) => {
                                                const quickChoices = QUICK_CHOICES[item.calc_type] || null;
                                                const isEditingTarget = editingTargetIdx === idx;

                                                return (
                                                    <tr key={idx} className="align-top hover:bg-slate-50/70">
                                                        <td className="py-4 px-3 text-center font-bold text-slate-500">{idx + 1}</td>
                                                        <td className="py-4 px-3">
                                                            <div className="font-bold text-slate-900 leading-snug">
                                                                {item.indicator}
                                                            </div>
                                                            {item.definition && (
                                                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                                                    {item.definition}
                                                                </p>
                                                            )}
                                                            {item.formula_text && (
                                                                <p className="text-[11px] text-slate-500 mt-1.5 bg-slate-100 rounded-lg px-2.5 py-1.5 inline-block whitespace-pre-line">
                                                                    Rumus: {item.formula_text}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="py-4 px-3 text-center font-bold text-slate-900 tabular-nums">
                                                            {formatNumberID(item.weight, 1)}%
                                                        </td>
                                                        <td className="py-4 px-3 text-right">
                                                            {isEditingTarget ? (
                                                                <div className="space-y-1">
                                                                    <input
                                                                        type="number"
                                                                        step="any"
                                                                        min="0"
                                                                        value={item.target_value}
                                                                        onChange={(e) => updateItemField(idx, 'target_value', e.target.value)}
                                                                        onBlur={() => setEditingTargetIdx(null)}
                                                                        autoFocus
                                                                        className="w-full text-right rounded-lg border-blue-500 text-xs font-bold tabular-nums py-1.5 px-2"
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setEditingTargetIdx(null)}
                                                                        className="text-[11px] font-semibold text-blue-600"
                                                                    >
                                                                        Selesai
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <div>
                                                                    <div className="font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                                        {formatValueByUnit(item.target_value, item.unit_type, item.target_label)}
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setEditingTargetIdx(idx)}
                                                                        className="mt-1 text-[11px] text-slate-400 hover:text-blue-600 inline-flex items-center gap-0.5"
                                                                    >
                                                                        <Edit3 className="w-3 h-3" />
                                                                        <span>Ubah target</span>
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="py-3.5 px-3 bg-blue-50/40">
                                                            {item.unit_type === 'currency' ? (
                                                                <div className="relative">
                                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                                                                        Rp
                                                                    </span>
                                                                    <input
                                                                        type="text"
                                                                        inputMode="numeric"
                                                                        value={formatRupiahInput(item.realization_value)}
                                                                        onChange={(e) => updateItemField(idx, 'realization_value', parseRupiahInput(e.target.value))}
                                                                        placeholder="0"
                                                                        className="w-full min-h-[42px] pl-9 pr-3 text-right rounded-xl border-blue-400 bg-white text-sm font-bold text-slate-900 tabular-nums focus:border-blue-600 focus:ring-blue-600"
                                                                    />
                                                                </div>
                                                            ) : item.unit_type === 'percent' ? (
                                                                <div className="space-y-1.5">
                                                                    <div className="relative">
                                                                        <input
                                                                            type="number"
                                                                            step="any"
                                                                            min="0"
                                                                            value={item.realization_value}
                                                                            onChange={(e) => updateItemField(idx, 'realization_value', e.target.value)}
                                                                            placeholder="Contoh: 95"
                                                                            className="w-full min-h-[42px] pl-3 pr-8 text-right rounded-xl border-blue-400 bg-white text-sm font-bold text-slate-900 tabular-nums focus:border-blue-600 focus:ring-blue-600"
                                                                        />
                                                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                                                                            %
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex flex-wrap gap-1">
                                                                        {[100, 95, 90, 80].map((preset) => (
                                                                            <button
                                                                                key={preset}
                                                                                type="button"
                                                                                onClick={() => updateItemField(idx, 'realization_value', String(preset))}
                                                                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors ${
                                                                                    String(item.realization_value) === String(preset)
                                                                                        ? 'bg-blue-600 text-white border-blue-600'
                                                                                        : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'
                                                                                }`}
                                                                            >
                                                                                {preset}%
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="space-y-1.5">
                                                                    <input
                                                                        type="number"
                                                                        step="any"
                                                                        min="0"
                                                                        value={item.realization_value}
                                                                        onChange={(e) => updateItemField(idx, 'realization_value', e.target.value)}
                                                                        placeholder="Masukkan angka"
                                                                        className="w-full min-h-[42px] px-3 text-right rounded-xl border-blue-400 bg-white text-sm font-bold text-slate-900 tabular-nums focus:border-blue-600 focus:ring-blue-600"
                                                                    />
                                                                    {quickChoices && (
                                                                        <div className="flex flex-wrap gap-1">
                                                                            {quickChoices.map((opt) => (
                                                                                <button
                                                                                    key={opt.label}
                                                                                    type="button"
                                                                                    onClick={() => updateItemField(idx, 'realization_value', opt.value)}
                                                                                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors ${
                                                                                        String(item.realization_value) === opt.value
                                                                                            ? 'bg-blue-600 text-white border-blue-600'
                                                                                            : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'
                                                                                    }`}
                                                                                >
                                                                                    {opt.label}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="py-4 px-3 text-right">
                                                            {item.calc_type === 'manual' ? (
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    min="0"
                                                                    value={item.score}
                                                                    onChange={(e) => updateItemField(idx, 'score', e.target.value)}
                                                                    placeholder="%"
                                                                    className="w-full text-right rounded-lg border-slate-300 text-xs font-bold py-1.5 px-2"
                                                                />
                                                            ) : (
                                                                <span className={`font-bold tabular-nums ${getScoreTextColor(item.computed_score, item.is_filled)}`}>
                                                                    {item.is_filled ? `${formatNumberID(item.computed_score, 1)}%` : '-'}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="py-4 px-3 text-right font-black text-slate-900 tabular-nums">
                                                            {item.is_filled ? `${formatNumberID(item.computed_weighted, 2)}%` : '-'}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                        <tfoot>
                                            <tr className="bg-slate-100 border-t-2 border-slate-300 font-black text-slate-900">
                                                <td colSpan={2} className="py-3.5 px-3 text-right text-xs uppercase tracking-wide text-slate-600">
                                                    Total
                                                </td>
                                                <td className="py-3.5 px-3 text-center tabular-nums">
                                                    {formatNumberID(computed.totalWeight, 1)}%
                                                </td>
                                                <td colSpan={3} className="py-3.5 px-3 text-right text-xs uppercase tracking-wide text-slate-600">
                                                    Total Score KPI
                                                </td>
                                                <td className="py-3.5 px-3 text-right text-lg text-blue-700 tabular-nums">
                                                    {formatNumberID(computed.totalScore, 2)}%
                                                </td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>

                                {/* Mobile / Tablet Live KPI Cards */}
                                <div className="lg:hidden divide-y divide-slate-200">
                                    {computed.items.map((item, idx) => {
                                        const quickChoices = QUICK_CHOICES[item.calc_type] || null;
                                        return (
                                            <div key={idx} className="p-4 space-y-3">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-bold text-slate-900">
                                                            {idx + 1}. {item.indicator}
                                                        </p>
                                                        {item.definition && (
                                                            <p className="text-xs text-slate-600 mt-1">{item.definition}</p>
                                                        )}
                                                    </div>
                                                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-xs font-bold shrink-0 tabular-nums">
                                                        {formatNumberID(item.weight, 1)}%
                                                    </span>
                                                </div>

                                                <div className="flex items-center justify-between gap-2 text-xs bg-slate-50 rounded-xl px-3 py-2 border border-slate-200">
                                                    <span className="text-slate-500">Target / Bulan</span>
                                                    {editingTargetIdx === idx ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                min="0"
                                                                value={item.target_value}
                                                                onChange={(e) => updateItemField(idx, 'target_value', e.target.value)}
                                                                onBlur={() => setEditingTargetIdx(null)}
                                                                autoFocus
                                                                className="w-28 text-right rounded-lg border-blue-500 text-xs font-bold tabular-nums py-1 px-2"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingTargetIdx(null)}
                                                                className="text-xs font-semibold text-blue-600"
                                                            >
                                                                OK
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-2">
                                                            <strong className="text-slate-900 tabular-nums">
                                                                {formatValueByUnit(item.target_value, item.unit_type, item.target_label)}
                                                            </strong>
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingTargetIdx(idx)}
                                                                className="text-[11px] font-semibold text-blue-600"
                                                            >
                                                                Ubah
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                {item.formula_text && (
                                                    <p className="text-[11px] text-slate-600 bg-slate-100 rounded-xl px-3 py-1.5 whitespace-pre-line">
                                                        Rumus: {item.formula_text}
                                                    </p>
                                                )}

                                                <div>
                                                    <label className="block text-xs font-bold text-blue-700 mb-1">
                                                        Realisasi Bulan Ini
                                                    </label>
                                                    {item.unit_type === 'currency' ? (
                                                        <div className="relative">
                                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">Rp</span>
                                                            <input
                                                                type="text"
                                                                inputMode="numeric"
                                                                value={formatRupiahInput(item.realization_value)}
                                                                onChange={(e) => updateItemField(idx, 'realization_value', parseRupiahInput(e.target.value))}
                                                                placeholder="0"
                                                                className="w-full min-h-[44px] pl-9 pr-3 text-right rounded-xl border-blue-400 bg-blue-50/30 text-sm font-bold tabular-nums"
                                                            />
                                                        </div>
                                                    ) : item.unit_type === 'percent' ? (
                                                        <div className="space-y-2">
                                                            <div className="relative">
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    min="0"
                                                                    value={item.realization_value}
                                                                    onChange={(e) => updateItemField(idx, 'realization_value', e.target.value)}
                                                                    placeholder="Contoh: 95"
                                                                    className="w-full min-h-[44px] pl-3 pr-8 text-right rounded-xl border-blue-400 bg-blue-50/30 text-sm font-bold tabular-nums"
                                                                />
                                                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">%</span>
                                                            </div>
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {[100, 95, 90, 80].map((preset) => (
                                                                    <button
                                                                        key={preset}
                                                                        type="button"
                                                                        onClick={() => updateItemField(idx, 'realization_value', String(preset))}
                                                                        className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border ${
                                                                            String(item.realization_value) === String(preset)
                                                                                ? 'bg-blue-600 text-white border-blue-600'
                                                                                : 'bg-white text-slate-700 border-slate-200'
                                                                        }`}
                                                                    >
                                                                        {preset}%
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-2">
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                min="0"
                                                                value={item.realization_value}
                                                                onChange={(e) => updateItemField(idx, 'realization_value', e.target.value)}
                                                                placeholder="Masukkan angka"
                                                                className="w-full min-h-[44px] px-3 text-right rounded-xl border-blue-400 bg-blue-50/30 text-sm font-bold tabular-nums"
                                                            />
                                                            {quickChoices && (
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    {quickChoices.map((opt) => (
                                                                        <button
                                                                            key={opt.label}
                                                                            type="button"
                                                                            onClick={() => updateItemField(idx, 'realization_value', opt.value)}
                                                                            className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border ${
                                                                                String(item.realization_value) === opt.value
                                                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                                                    : 'bg-white text-slate-700 border-slate-200'
                                                                            }`}
                                                                        >
                                                                            {opt.label}
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                                                    <span className="text-slate-600">
                                                        Score:{' '}
                                                        <strong className={`tabular-nums ${getScoreTextColor(item.computed_score, item.is_filled)}`}>
                                                            {item.is_filled ? `${formatNumberID(item.computed_score, 1)}%` : '-'}
                                                        </strong>
                                                    </span>
                                                    <span className="text-slate-600">
                                                        Total Score:{' '}
                                                        <strong className="text-blue-700 text-sm tabular-nums">
                                                            {item.is_filled ? `${formatNumberID(item.computed_weighted, 2)}%` : '-'}
                                                        </strong>
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Bottom Notes & Save Bar */}
                                <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Catatan Evaluasi (Opsional)
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={worksheetNotes}
                                            onChange={(e) => {
                                                setWorksheetNotes(e.target.value);
                                                setIsDirty(true);
                                            }}
                                            placeholder="Catatan singkat pencapaian atau evaluasi bulan ini..."
                                            className="w-full rounded-xl border-slate-300 bg-white text-sm focus:border-blue-600 focus:ring-blue-600"
                                        />
                                    </div>

                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {isDirty ? (
                                                <span className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-bold">
                                                    Ada perubahan belum disimpan
                                                </span>
                                            ) : activeAssessment ? (
                                                <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                                                    Data bulan ini sudah tersimpan
                                                </span>
                                            ) : (
                                                <span className="text-xs text-slate-500">
                                                    Isi kolom Realisasi di atas lalu klik Simpan.
                                                </span>
                                            )}

                                            {computed.filledCount > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={handleClearInputs}
                                                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 py-1 px-2"
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" />
                                                    <span>Kosongkan</span>
                                                </button>
                                            )}

                                            {activeAssessment && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteSavedAssessment(activeAssessment)}
                                                    className="text-xs font-semibold text-red-600 hover:text-red-800 inline-flex items-center gap-1 py-1 px-2"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                    <span>Hapus Nilai</span>
                                                </button>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={isSaving}
                                                onClick={() => handleSaveWorksheet('draft')}
                                                className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                                            >
                                                <Save className="w-4 h-4" />
                                                <span>Simpan Draft</span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isSaving}
                                                onClick={() => handleSaveWorksheet('final')}
                                                className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                                            >
                                                <CheckCircle2 className="w-4 h-4" />
                                                <span>{isSaving ? 'Menyimpan...' : 'Simpan KPI (Final)'}</span>
                                            </button>
                                            {nextTemplateInDivision && (
                                                <button
                                                    type="button"
                                                    onClick={() => switchTemplate(nextTemplateInDivision)}
                                                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-1"
                                                >
                                                    <span>Berikutnya</span>
                                                    <ChevronRight className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ========================================================= */}
                {/* MODE 2: REKAP BULANAN SEMUA DIVISI                        */}
                {/* ========================================================= */}
                {viewMode === 'recap' && (
                    <div className="space-y-4">
                        {/* 9 Division Progress Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {divisions.map((div) => {
                                const list = templatesByDivision[div] || [];
                                const filled = list.filter((t) => Boolean(assessmentByTemplateId[t.id]));
                                const avg = filled.length > 0
                                    ? Math.round((filled.reduce((s, t) => s + Number(assessmentByTemplateId[t.id].total_score || 0), 0) / filled.length) * 10) / 10
                                    : null;

                                return (
                                    <button
                                        key={div}
                                        type="button"
                                        onClick={() => {
                                            setSelectedDivision(div);
                                            if (list[0]) setSelectedTemplateId(list[0].id);
                                            setViewMode('worksheet');
                                        }}
                                        className="text-left bg-white rounded-2xl border border-slate-200 hover:border-blue-600 p-4 transition-colors group"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                                                {div}
                                            </span>
                                            <span className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                                                filled.length === list.length && list.length > 0
                                                    ? 'bg-emerald-600 text-white'
                                                    : filled.length > 0
                                                        ? 'bg-blue-600 text-white'
                                                        : 'bg-slate-200 text-slate-700'
                                            }`}>
                                                {filled.length}/{list.length} terisi
                                            </span>
                                        </div>
                                        <div className="mt-2.5 flex items-baseline justify-between">
                                            <span className="text-xs text-slate-500">Rata-rata skor bulan ini</span>
                                            <span className="text-lg font-black text-slate-900 tabular-nums">
                                                {avg !== null ? `${formatNumberID(avg, 1)}%` : '-'}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Recap Filter & Export Toolbar */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-4">
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
                                    <select
                                        value={recapDivision}
                                        onChange={(e) => setRecapDivision(e.target.value)}
                                        className="min-h-[44px] rounded-xl border-slate-300 text-sm"
                                    >
                                        <option value="">Semua Divisi</option>
                                        {divisions.map((d) => (
                                            <option key={d} value={d}>{d}</option>
                                        ))}
                                    </select>
                                    <select
                                        value={recapFilter}
                                        onChange={(e) => setRecapFilter(e.target.value)}
                                        className="min-h-[44px] rounded-xl border-slate-300 text-sm"
                                    >
                                        <option value="all">Semua Status ({templates.length})</option>
                                        <option value="filled">Sudah Dinilai ({overallProgress.assessed})</option>
                                        <option value="empty">Belum Dinilai ({overallProgress.total - overallProgress.assessed})</option>
                                    </select>
                                    <div className="relative">
                                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={recapSearch}
                                            onChange={(e) => setRecapSearch(e.target.value)}
                                            placeholder="Cari nama atau jabatan..."
                                            className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border-slate-300 text-sm"
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    {canDownloadPdf && (
                                        <a
                                            href={`${route('kpi.export.pdf')}?${exportQuery}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center gap-2"
                                        >
                                            <FileText className="w-4 h-4 text-red-600" />
                                            <span>PDF Rekap</span>
                                        </a>
                                    )}
                                    <a
                                        href={`${route('kpi.export.excel')}?${exportQuery}`}
                                        className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center gap-2"
                                    >
                                        <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                                        <span>Excel</span>
                                    </a>
                                </div>
                            </div>
                        </div>

                        {/* Recap Table (Desktop) */}
                        <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-sm">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                                            <th className="py-3 px-4">Divisi</th>
                                            <th className="py-3 px-4">Jabatan / Lembar KPI</th>
                                            <th className="py-3 px-4">Nama Karyawan</th>
                                            <th className="py-3 px-4 text-right">Total Score</th>
                                            <th className="py-3 px-4 text-center">Predikat</th>
                                            <th className="py-3 px-4 text-center">Status</th>
                                            <th className="py-3 px-4 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {recapRows.map((row) => (
                                            <tr
                                                key={row.template.id}
                                                onClick={() => {
                                                    setSelectedDivision(row.template.division);
                                                    setSelectedTemplateId(row.template.id);
                                                    setViewMode('worksheet');
                                                }}
                                                className="hover:bg-slate-50 cursor-pointer transition-colors"
                                            >
                                                <td className="py-3 px-4 font-bold text-slate-700">{row.division}</td>
                                                <td className="py-3 px-4 font-semibold text-slate-900">{row.position_name}</td>
                                                <td className="py-3 px-4 text-slate-700">{row.employee_name}</td>
                                                <td className="py-3 px-4 text-right font-black text-slate-900 tabular-nums">
                                                    {row.total_score !== null ? `${formatNumberID(row.total_score, 2)}%` : '-'}
                                                </td>
                                                <td className="py-3 px-4 text-center">
                                                    <span className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-bold ${getGradeBadgeStyle(row.grade)}`}>
                                                        {row.grade}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-center">
                                                    <span className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                                                        row.status === 'final'
                                                            ? 'bg-emerald-600 text-white'
                                                            : row.status === 'draft'
                                                                ? 'bg-amber-600 text-white'
                                                                : 'bg-slate-200 text-slate-700'
                                                    }`}>
                                                        {row.status === 'final' ? 'Final' : row.status === 'draft' ? 'Draft' : 'Belum Diisi'}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedDivision(row.template.division);
                                                                setSelectedTemplateId(row.template.id);
                                                                setViewMode('worksheet');
                                                            }}
                                                            className="min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                                                        >
                                                            {row.assessment ? 'Buka' : 'Isi Nilai'}
                                                        </button>
                                                        {row.assessment && canDownloadPdf && (
                                                            <a
                                                                href={route('kpi.assessments.pdf', row.assessment.id)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                title="Cetak PDF"
                                                                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                                                            >
                                                                <Printer className="w-4 h-4" />
                                                            </a>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Recap Cards (Mobile) */}
                        <div className="md:hidden space-y-2.5">
                            {recapRows.map((row) => (
                                <div key={row.template.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <span className="text-[11px] font-bold text-blue-600">{row.division}</span>
                                            <h4 className="font-bold text-slate-900 text-sm">{row.position_name}</h4>
                                            <p className="text-xs text-slate-500">{row.employee_name}</p>
                                        </div>
                                        <span className="text-lg font-black text-slate-900 tabular-nums">
                                            {row.total_score !== null ? `${formatNumberID(row.total_score, 1)}%` : '-'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                        <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${getGradeBadgeStyle(row.grade)}`}>
                                            {row.grade}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            {row.assessment && canDownloadPdf && (
                                                <a
                                                    href={route('kpi.assessments.pdf', row.assessment.id)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 inline-flex items-center justify-center text-slate-700"
                                                >
                                                    <Printer className="w-4 h-4" />
                                                </a>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedDivision(row.template.division);
                                                    setSelectedTemplateId(row.template.id);
                                                    setViewMode('worksheet');
                                                }}
                                                className="min-h-[40px] px-3.5 rounded-xl bg-blue-600 text-white text-xs font-semibold"
                                            >
                                                {row.assessment ? 'Buka KPI' : 'Isi Nilai'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* SECONDARY MODAL: ATUR INDIKATOR / TAMBAH LEMBAR KPI */}
            {templateModalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60">
                    <form
                        onSubmit={submitTemplateModal}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="kpi-tpl-title"
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden"
                    >
                        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                            <div>
                                <h3 id="kpi-tpl-title" className="text-base sm:text-lg font-bold text-slate-900">
                                    {editingTemplate ? `Atur Indikator: ${editingTemplate.position_name}` : 'Tambah Lembar KPI Baru'}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Perubahan di sini berlaku sebagai standar indikator, bobot, dan target bulanan.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setTemplateModalOpen(false)}
                                aria-label="Tutup"
                                className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 inline-flex items-center justify-center shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 rounded-2xl border border-slate-200 p-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Divisi *</label>
                                    <input
                                        type="text"
                                        list="kpi-div-list"
                                        value={templateForm.data.division}
                                        onChange={(e) => templateForm.setData('division', e.target.value)}
                                        placeholder="Contoh: SALES"
                                        className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm"
                                        required
                                    />
                                    <datalist id="kpi-div-list">
                                        {divisions.map((d) => <option key={d} value={d} />)}
                                    </datalist>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Jabatan / Nama Lembar *</label>
                                    <input
                                        type="text"
                                        value={templateForm.data.position_name}
                                        onChange={(e) => templateForm.setData('position_name', e.target.value)}
                                        placeholder="Contoh: SALES MARKETING (BUDI)"
                                        className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Nama Karyawan Default</label>
                                    <input
                                        type="text"
                                        value={templateForm.data.default_employees}
                                        onChange={(e) => templateForm.setData('default_employees', e.target.value)}
                                        placeholder="Contoh: BUDI"
                                        className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-sm font-bold text-slate-900">
                                    Daftar Indikator ({templateForm.data.items.length})
                                </h4>
                                <div className="flex items-center gap-2">
                                    <span className={`px-3 py-1 rounded-lg text-xs font-bold tabular-nums inline-flex items-center gap-1 ${
                                        Math.abs(templateTotalWeight - 100) < 0.01
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-amber-600 text-white'
                                    }`}>
                                        {Math.abs(templateTotalWeight - 100) >= 0.01 && <AlertCircle className="w-3.5 h-3.5" />}
                                        Total Bobot: {formatNumberID(templateTotalWeight, 1)}%
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => templateForm.setData('items', [...templateForm.data.items, emptyTemplateItem()])}
                                        className="min-h-[38px] px-3 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Tambah Baris</span>
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-3">
                                {templateForm.data.items.map((item, idx) => (
                                    <div key={idx} className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-slate-700">Indikator #{idx + 1}</span>
                                            {templateForm.data.items.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => templateForm.setData('items', templateForm.data.items.filter((_, i) => i !== idx))}
                                                    className="text-xs font-semibold text-red-600 hover:underline inline-flex items-center gap-1"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                    <span>Hapus</span>
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Nama Indikator *</label>
                                                <input
                                                    type="text"
                                                    value={item.indicator}
                                                    onChange={(e) => {
                                                        const next = [...templateForm.data.items];
                                                        next[idx] = { ...next[idx], indicator: e.target.value };
                                                        templateForm.setData('items', next);
                                                    }}
                                                    className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Definisi</label>
                                                <input
                                                    type="text"
                                                    value={item.definition}
                                                    onChange={(e) => {
                                                        const next = [...templateForm.data.items];
                                                        next[idx] = { ...next[idx], definition: e.target.value };
                                                        templateForm.setData('items', next);
                                                    }}
                                                    className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Bobot (%) *</label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    max="100"
                                                    value={item.weight}
                                                    onChange={(e) => {
                                                        const next = [...templateForm.data.items];
                                                        next[idx] = { ...next[idx], weight: e.target.value };
                                                        templateForm.setData('items', next);
                                                    }}
                                                    className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm tabular-nums"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Satuan *</label>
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
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Target / Bulan *</label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    value={item.target_value}
                                                    onChange={(e) => {
                                                        const next = [...templateForm.data.items];
                                                        next[idx] = { ...next[idx], target_value: e.target.value };
                                                        templateForm.setData('items', next);
                                                    }}
                                                    className="w-full min-h-[40px] rounded-xl border-slate-300 text-sm tabular-nums"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Tipe Rumus</label>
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
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
                            <div>
                                {editingTemplate && (
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteTemplate(editingTemplate)}
                                        className="min-h-[44px] px-3.5 rounded-xl border border-red-200 bg-white text-red-600 hover:bg-red-50 text-sm font-semibold inline-flex items-center gap-1.5"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                        <span>Hapus Lembar</span>
                                    </button>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setTemplateModalOpen(false)}
                                    className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-sm font-semibold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={templateForm.processing}
                                    className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
                                >
                                    {templateForm.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
