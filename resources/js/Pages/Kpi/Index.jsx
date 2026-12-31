import React, { useState, useMemo, useEffect } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Target,
    Plus,
    Search,
    FileText,
    FileSpreadsheet,
    Edit3,
    Trash2,
    CheckCircle2,
    ClipboardCheck,
    Layers,
    X,
    RefreshCw,
    UserCheck,
    ChevronDown,
    ChevronUp,
    Printer,
    AlertCircle,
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

const getMonthLabel = (month) => {
    const found = MONTHS.find((m) => Number(m.value) === Number(month));
    return found ? found.label : 'Januari';
};

const formatNumberID = (num, maxDecimals = 2) => {
    if (num === null || num === undefined || num === '' || Number.isNaN(Number(num))) {
        return '-';
    }
    const n = Number(num);
    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: maxDecimals,
    }).format(n);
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
                return !Number.isNaN(m) && rawManualScore !== '' && rawManualScore !== null ? Math.max(0, Math.round(m * 100) / 100) : 0;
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

const getStatusBadgeStyle = (status) => {
    return status === 'final' ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-800';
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
    summary = {},
    filters = {},
}) {
    const canDownloadPdf = auth?.can_download_pdf !== false;
    const [activeTab, setActiveTab] = useState('penilaian');
    const [selectedTemplateDivision, setSelectedTemplateDivision] = useState('ALL');
    const [expandedTemplateId, setExpandedTemplateId] = useState(templates[0]?.id || null);

    // Filter state
    const [filterMonth, setFilterMonth] = useState(filters.month ?? new Date().getMonth() + 1);
    const [filterYear, setFilterYear] = useState(filters.year ?? new Date().getFullYear());
    const [filterDivision, setFilterDivision] = useState(filters.division ?? '');
    const [filterStatus, setFilterStatus] = useState(filters.status ?? '');
    const [filterSearch, setFilterSearch] = useState(filters.search ?? '');

    // Assessment modal state
    const [assessmentModalOpen, setAssessmentModalOpen] = useState(false);
    const [editingAssessment, setEditingAssessment] = useState(null);

    // Template modal state
    const [templateModalOpen, setTemplateModalOpen] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState(null);

    const assessmentForm = useForm({
        kpi_template_id: '',
        division: '',
        position_name: '',
        user_id: '',
        employee_name: '',
        month: Number(filters.month && filters.month !== 'all' ? filters.month : new Date().getMonth() + 1),
        year: Number(filters.year || new Date().getFullYear()),
        status: 'draft',
        notes: '',
        items: [],
    });

    const templateForm = useForm({
        division: '',
        position_name: '',
        sheet_label: '',
        default_employees: '',
        description: '',
        items: [emptyTemplateItem()],
    });

    // Lock body scroll and close on Escape when any modal is open
    useEffect(() => {
        if (!assessmentModalOpen && !templateModalOpen) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (assessmentModalOpen) setAssessmentModalOpen(false);
                if (templateModalOpen) setTemplateModalOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [assessmentModalOpen, templateModalOpen]);

    const applyFilters = (overrides = {}) => {
        const next = {
            month: overrides.month !== undefined ? overrides.month : filterMonth,
            year: overrides.year !== undefined ? overrides.year : filterYear,
            division: overrides.division !== undefined ? overrides.division : filterDivision,
            status: overrides.status !== undefined ? overrides.status : filterStatus,
            search: overrides.search !== undefined ? overrides.search : filterSearch,
        };
        router.get(route('kpi.index'), next, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const divisionTemplateCounts = useMemo(() => {
        const counts = {};
        templates.forEach((t) => {
            counts[t.division] = (counts[t.division] || 0) + 1;
        });
        return counts;
    }, [templates]);

    const visibleTemplates = useMemo(() => {
        if (selectedTemplateDivision === 'ALL') return templates;
        return templates.filter((t) => t.division === selectedTemplateDivision);
    }, [templates, selectedTemplateDivision]);

    // Live calculation for assessment modal
    const assessmentComputed = useMemo(() => {
        let totalWeight = 0;
        let totalScore = 0;
        let hasAnyRealization = false;

        const computedItems = (assessmentForm.data.items || []).map((item) => {
            const weight = Number(item.weight || 0);
            const hasReal = item.realization_value !== null && item.realization_value !== undefined && String(item.realization_value).trim() !== '';
            const hasManual = item.calc_type === 'manual' && item.score !== null && item.score !== undefined && String(item.score).trim() !== '';
            if (hasReal || hasManual) hasAnyRealization = true;

            const score = calculateItemScore(item.calc_type, item.realization_value, item.target_value, item.score);
            const weighted = Math.round(((score / 100) * weight) * 100) / 100;

            totalWeight += weight;
            totalScore += weighted;

            return { ...item, computed_score: score, computed_weighted: weighted };
        });

        totalWeight = Math.round(totalWeight * 100) / 100;
        totalScore = Math.round(totalScore * 100) / 100;

        return {
            items: computedItems,
            totalWeight,
            totalScore,
            grade: resolveGrade(totalScore, hasAnyRealization),
        };
    }, [assessmentForm.data.items]);

    // Live weight sum for template modal
    const templateTotalWeight = useMemo(() => {
        const sum = (templateForm.data.items || []).reduce((acc, it) => acc + (Number(it.weight) || 0), 0);
        return Math.round(sum * 100) / 100;
    }, [templateForm.data.items]);

    const buildItemsFromTemplate = (tpl) => {
        return (tpl?.items || []).map((it) => ({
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
        }));
    };

    const findMatchingUserForTemplate = (tpl) => {
        if (!tpl?.default_employees) return null;
        const hints = tpl.default_employees
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
        if (hints.length !== 1) return null;
        const hint = hints[0];
        return users.find((u) => {
            const name = (u.name || '').trim().toLowerCase();
            return name === hint || name.includes(hint) || hint.includes(name);
        }) || null;
    };

    const openCreateAssessment = (preselectedTemplate = null) => {
        const tpl = preselectedTemplate || templates[0] || null;
        const matchedUser = findMatchingUserForTemplate(tpl);
        const defaultSingleName = tpl?.default_employees && !tpl.default_employees.includes(',')
            ? tpl.default_employees.trim()
            : '';

        setEditingAssessment(null);
        assessmentForm.clearErrors();
        assessmentForm.setData({
            kpi_template_id: tpl ? tpl.id : '',
            division: tpl ? tpl.division : '',
            position_name: tpl ? tpl.position_name : '',
            user_id: matchedUser ? String(matchedUser.id) : '',
            employee_name: matchedUser ? matchedUser.name : defaultSingleName,
            month: Number(filterMonth && filterMonth !== 'all' ? filterMonth : new Date().getMonth() + 1),
            year: Number(filterYear || new Date().getFullYear()),
            status: 'draft',
            notes: '',
            items: tpl ? buildItemsFromTemplate(tpl) : [emptyTemplateItem()],
        });
        setAssessmentModalOpen(true);
    };

    const openEditAssessment = (assessment) => {
        setEditingAssessment(assessment);
        assessmentForm.clearErrors();
        assessmentForm.setData({
            kpi_template_id: assessment.kpi_template_id || '',
            division: assessment.division || '',
            position_name: assessment.position_name || '',
            user_id: assessment.user_id ? String(assessment.user_id) : '',
            employee_name: assessment.employee_name || '',
            month: Number(assessment.month),
            year: Number(assessment.year),
            status: assessment.status || 'draft',
            notes: assessment.notes || '',
            items: (assessment.items || []).map((it) => ({
                indicator: it.indicator || '',
                definition: it.definition || '',
                weight: Number(it.weight || 0),
                target_value: Number(it.target_value || 0),
                target_label: it.target_label || '',
                unit_type: it.unit_type || 'percent',
                realization_value: it.realization_value !== null && it.realization_value !== undefined ? String(it.realization_value) : '',
                formula_text: it.formula_text || '',
                calc_type: it.calc_type || 'standard',
                score: it.score !== null && it.score !== undefined ? String(it.score) : '',
                notes: it.notes || '',
            })),
        });
        setAssessmentModalOpen(true);
    };

    const handleTemplateSelectInAssessment = (templateId) => {
        const tpl = templates.find((t) => String(t.id) === String(templateId));
        if (!tpl) {
            assessmentForm.setData('kpi_template_id', '');
            return;
        }
        const matchedUser = findMatchingUserForTemplate(tpl);
        const defaultSingleName = tpl.default_employees && !tpl.default_employees.includes(',')
            ? tpl.default_employees.trim()
            : '';

        assessmentForm.setData((prev) => ({
            ...prev,
            kpi_template_id: tpl.id,
            division: tpl.division,
            position_name: tpl.position_name,
            user_id: matchedUser ? String(matchedUser.id) : prev.user_id,
            employee_name: matchedUser ? matchedUser.name : (defaultSingleName || prev.employee_name),
            items: buildItemsFromTemplate(tpl),
        }));
    };

    const handleUserSelectInAssessment = (userId) => {
        const found = users.find((u) => String(u.id) === String(userId));
        assessmentForm.setData((prev) => ({
            ...prev,
            user_id: userId,
            employee_name: found ? found.name : prev.employee_name,
        }));
    };

    const updateAssessmentItemField = (index, field, value) => {
        const nextItems = [...assessmentForm.data.items];
        nextItems[index] = { ...nextItems[index], [field]: value };
        assessmentForm.setData('items', nextItems);
    };

    const submitAssessment = (saveStatus) => {
        const payload = {
            ...assessmentForm.data,
            status: saveStatus,
            user_id: assessmentForm.data.user_id ? Number(assessmentForm.data.user_id) : null,
            kpi_template_id: assessmentForm.data.kpi_template_id ? Number(assessmentForm.data.kpi_template_id) : null,
            items: assessmentForm.data.items.map((it) => ({
                ...it,
                weight: Number(it.weight || 0),
                target_value: Number(it.target_value || 0),
                realization_value: it.realization_value === '' || it.realization_value === null ? null : Number(it.realization_value),
                score: it.score === '' || it.score === null ? null : Number(it.score),
            })),
        };

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setAssessmentModalOpen(false);
            },
        };

        if (editingAssessment) {
            router.put(route('kpi.assessments.update', editingAssessment.id), payload, options);
        } else {
            router.post(route('kpi.assessments.store'), payload, options);
        }
    };

    const handleDeleteAssessment = (assessment) => {
        Swal.fire({
            title: 'Hapus Penilaian KPI?',
            text: `Penilaian KPI untuk ${assessment.employee_name} (${getMonthLabel(assessment.month)} ${assessment.year}) akan dihapus permanen.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                router.delete(route('kpi.assessments.destroy', assessment.id), { preserveScroll: true });
            }
        });
    };

    // Template CRUD
    const openCreateTemplate = () => {
        setEditingTemplate(null);
        templateForm.clearErrors();
        templateForm.setData({
            division: selectedTemplateDivision !== 'ALL' ? selectedTemplateDivision : '',
            position_name: '',
            sheet_label: '',
            default_employees: '',
            description: '',
            items: [emptyTemplateItem()],
        });
        setTemplateModalOpen(true);
    };

    const openEditTemplate = (tpl) => {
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

    const updateTemplateItemField = (index, field, value) => {
        const nextItems = [...templateForm.data.items];
        nextItems[index] = { ...nextItems[index], [field]: value };
        templateForm.setData('items', nextItems);
    };

    const addTemplateItemRow = () => {
        templateForm.setData('items', [...templateForm.data.items, emptyTemplateItem()]);
    };

    const removeTemplateItemRow = (index) => {
        if (templateForm.data.items.length <= 1) return;
        templateForm.setData('items', templateForm.data.items.filter((_, idx) => idx !== index));
    };

    const submitTemplate = (e) => {
        e.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => setTemplateModalOpen(false),
        };
        if (editingTemplate) {
            templateForm.put(route('kpi.templates.update', editingTemplate.id), options);
        } else {
            templateForm.post(route('kpi.templates.store'), options);
        }
    };

    const handleDeleteTemplate = (tpl) => {
        Swal.fire({
            title: 'Hapus Template KPI?',
            text: `Template ${tpl.division} - ${tpl.position_name} akan dihapus. Penilaian KPI yang sudah tersimpan tetap aman.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                router.delete(route('kpi.templates.destroy', tpl.id), { preserveScroll: true });
            }
        });
    };

    const handleRestoreDefaultTemplates = () => {
        Swal.fire({
            title: 'Sinkronkan Template Bawaan?',
            text: 'Template bawaan dari 9 file KPI yang belum ada akan ditambahkan kembali tanpa mengubah template yang sudah ada.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#2563eb',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Sinkronkan',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                router.post(route('kpi.templates.restore'), {}, { preserveScroll: true });
            }
        });
    };

    const buildExportQuery = () => {
        const params = new URLSearchParams();
        if (filterMonth) params.set('month', String(filterMonth));
        if (filterYear) params.set('year', String(filterYear));
        if (filterDivision) params.set('division', filterDivision);
        return params.toString();
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex items-center gap-2.5 min-w-0">
                    <Target className="w-6 h-6 text-blue-600 shrink-0" />
                    <h2 className="font-bold text-xl sm:text-2xl text-slate-900 truncate">
                        KPI (Key Performance Indicators)
                    </h2>
                </div>
            }
        >
            <Head title="KPI" />

            <div className="space-y-5 pb-6">
                {/* Action Header & Main Tabs */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                        <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start w-full sm:w-auto">
                            <button
                                type="button"
                                onClick={() => setActiveTab('penilaian')}
                                className={`flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                                    activeTab === 'penilaian'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <ClipboardCheck className="w-4 h-4 shrink-0" />
                                <span>Penilaian KPI</span>
                                <span className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                                    activeTab === 'penilaian' ? 'bg-blue-700 text-white' : 'bg-slate-200 text-slate-700'
                                }`}>
                                    {summary.total_assessments ?? assessments.length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('template')}
                                className={`flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                                    activeTab === 'template'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <Layers className="w-4 h-4 shrink-0" />
                                <span>Template KPI ({templates.length})</span>
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {activeTab === 'penilaian' ? (
                                <>
                                    {canDownloadPdf && (
                                        <a
                                            href={`${route('kpi.export.pdf')}?${buildExportQuery()}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                                        >
                                            <FileText className="w-4 h-4 text-red-600 shrink-0" />
                                            <span>PDF Rekap</span>
                                        </a>
                                    )}
                                    <a
                                        href={`${route('kpi.export.excel')}?${buildExportQuery()}`}
                                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                                    >
                                        <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                                        <span>Excel</span>
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => openCreateAssessment()}
                                        className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-sm"
                                    >
                                        <Plus className="w-4 h-4 shrink-0" />
                                        <span>Buat Penilaian KPI</span>
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        onClick={handleRestoreDefaultTemplates}
                                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                                    >
                                        <RefreshCw className="w-4 h-4 text-slate-600 shrink-0" />
                                        <span>Sinkronkan Default</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={openCreateTemplate}
                                        className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-sm"
                                    >
                                        <Plus className="w-4 h-4 shrink-0" />
                                        <span>Tambah Template</span>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {activeTab === 'penilaian' && (
                    <>
                        {/* Compact Real Summary Row (3-state grid: 2 cols mobile, 2 cols tablet, 4 cols desktop) */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                            <div className="bg-white rounded-2xl border border-slate-200 p-4">
                                <p className="text-xs font-semibold text-slate-500">Penilaian Periode Ini</p>
                                <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
                                    {summary.total_assessments ?? 0}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    {filterMonth === 'all' ? `Tahun ${filterYear}` : `${getMonthLabel(filterMonth)} ${filterYear}`}
                                </p>
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-200 p-4">
                                <p className="text-xs font-semibold text-slate-500">Rata-rata Total Score</p>
                                <p className="mt-1 text-2xl font-black text-blue-600 tabular-nums">
                                    {formatNumberID(summary.avg_score ?? 0, 1)}%
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    {summary.total_assessments > 0 ? resolveGrade(summary.avg_score ?? 0, true) : 'Belum ada nilai'}
                                </p>
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-200 p-4">
                                <p className="text-xs font-semibold text-slate-500">Status Final / Draft</p>
                                <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
                                    {summary.final_count ?? 0} <span className="text-base font-semibold text-slate-400">/ {summary.draft_count ?? 0}</span>
                                </p>
                                <p className="mt-1 text-xs text-slate-500">Final berbanding Draft</p>
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-200 p-4">
                                <p className="text-xs font-semibold text-slate-500">Master Template KPI</p>
                                <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
                                    {summary.total_templates ?? templates.length}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    {summary.total_divisions ?? divisions.length} Divisi aktif
                                </p>
                            </div>
                        </div>

                        {/* Filter Bar */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                                <select
                                    value={filterMonth}
                                    onChange={(e) => {
                                        const val = e.target.value === 'all' ? 'all' : Number(e.target.value);
                                        setFilterMonth(val);
                                        applyFilters({ month: val });
                                    }}
                                    aria-label="Filter Bulan"
                                    className="min-h-[44px] rounded-xl border-slate-300 text-sm text-slate-800 focus:border-blue-600 focus:ring-blue-600"
                                >
                                    <option value="all">Semua Bulan</option>
                                    {MONTHS.map((m) => (
                                        <option key={m.value} value={m.value}>{m.label}</option>
                                    ))}
                                </select>

                                <select
                                    value={filterYear}
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        setFilterYear(val);
                                        applyFilters({ year: val });
                                    }}
                                    aria-label="Filter Tahun"
                                    className="min-h-[44px] rounded-xl border-slate-300 text-sm text-slate-800 focus:border-blue-600 focus:ring-blue-600"
                                >
                                    {availableYears.map((y) => (
                                        <option key={y} value={y}>{y}</option>
                                    ))}
                                </select>

                                <select
                                    value={filterDivision}
                                    onChange={(e) => {
                                        setFilterDivision(e.target.value);
                                        applyFilters({ division: e.target.value });
                                    }}
                                    aria-label="Filter Divisi"
                                    className="min-h-[44px] rounded-xl border-slate-300 text-sm text-slate-800 focus:border-blue-600 focus:ring-blue-600"
                                >
                                    <option value="">Semua Divisi</option>
                                    {divisions.map((div) => (
                                        <option key={div} value={div}>{div}</option>
                                    ))}
                                </select>

                                <select
                                    value={filterStatus}
                                    onChange={(e) => {
                                        setFilterStatus(e.target.value);
                                        applyFilters({ status: e.target.value });
                                    }}
                                    aria-label="Filter Status"
                                    className="min-h-[44px] rounded-xl border-slate-300 text-sm text-slate-800 focus:border-blue-600 focus:ring-blue-600"
                                >
                                    <option value="">Semua Status</option>
                                    <option value="final">Final</option>
                                    <option value="draft">Draft</option>
                                </select>

                                <div className="sm:col-span-2 flex gap-2">
                                    <div className="relative flex-1 min-w-0">
                                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={filterSearch}
                                            onChange={(e) => setFilterSearch(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') applyFilters({ search: filterSearch });
                                            }}
                                            placeholder="Cari nama karyawan atau jabatan..."
                                            className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border-slate-300 text-sm text-slate-800 focus:border-blue-600 focus:ring-blue-600"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => applyFilters({ search: filterSearch })}
                                        className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shrink-0 transition-colors"
                                    >
                                        Cari
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Assessments List */}
                        {assessments.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center">
                                <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-4">
                                    <ClipboardCheck className="w-7 h-7 text-blue-600" />
                                </div>
                                <h3 className="text-lg font-bold text-slate-900">
                                    Belum ada penilaian KPI pada periode ini
                                </h3>
                                <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto">
                                    Pilih salah satu dari {templates.length} template KPI divisi untuk mulai menginput realisasi dan menghitung skor kinerja karyawan.
                                </p>
                                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => openCreateAssessment()}
                                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span>Buat Penilaian KPI</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('template')}
                                        className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                                    >
                                        <Layers className="w-4 h-4" />
                                        <span>Lihat 9 Divisi Template KPI</span>
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Desktop Table */}
                                <div className="hidden lg:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                                                    <th className="py-3.5 px-4">Karyawan</th>
                                                    <th className="py-3.5 px-4">Divisi & Jabatan</th>
                                                    <th className="py-3.5 px-4">Periode</th>
                                                    <th className="py-3.5 px-4 text-center">Indikator</th>
                                                    <th className="py-3.5 px-4 text-right">Total Score</th>
                                                    <th className="py-3.5 px-4 text-center">Predikat</th>
                                                    <th className="py-3.5 px-4 text-center">Status</th>
                                                    <th className="py-3.5 px-4 text-right">Aksi</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200 text-sm">
                                                {assessments.map((a) => (
                                                    <tr
                                                        key={a.id}
                                                        onClick={() => openEditAssessment(a)}
                                                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                                                    >
                                                        <td className="py-3.5 px-4">
                                                            <div className="font-bold text-slate-900">{a.employee_name}</div>
                                                            {a.evaluator?.name && (
                                                                <div className="text-xs text-slate-500 mt-0.5">Penilai: {a.evaluator.name}</div>
                                                            )}
                                                        </td>
                                                        <td className="py-3.5 px-4">
                                                            <div className="font-semibold text-slate-800">{a.position_name}</div>
                                                            <div className="text-xs text-slate-500 mt-0.5">{a.division}</div>
                                                        </td>
                                                        <td className="py-3.5 px-4 text-slate-700 font-medium whitespace-nowrap">
                                                            {getMonthLabel(a.month)} {a.year}
                                                        </td>
                                                        <td className="py-3.5 px-4 text-center text-slate-700 tabular-nums">
                                                            {a.items?.length || 0} item
                                                        </td>
                                                        <td className="py-3.5 px-4 text-right">
                                                            <div className="font-black text-slate-900 tabular-nums">
                                                                {formatNumberID(a.total_score, 2)}%
                                                            </div>
                                                            <div className="w-24 ml-auto mt-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                                                <div
                                                                    className="h-full bg-blue-600 rounded-full"
                                                                    style={{ width: `${Math.min(100, Math.max(0, Number(a.total_score || 0)))}%` }}
                                                                />
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 px-4 text-center">
                                                            <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${getGradeBadgeStyle(a.grade)}`}>
                                                                {a.grade || 'Belum Dinilai'}
                                                            </span>
                                                        </td>
                                                        <td className="py-3.5 px-4 text-center">
                                                            <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${getStatusBadgeStyle(a.status)}`}>
                                                                {a.status === 'final' ? 'Final' : 'Draft'}
                                                            </span>
                                                        </td>
                                                        <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditAssessment(a)}
                                                                    title="Buka & Nilai KPI"
                                                                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-blue-600 hover:bg-blue-50 transition-colors"
                                                                >
                                                                    <Edit3 className="w-4 h-4" />
                                                                </button>
                                                                {canDownloadPdf && (
                                                                    <a
                                                                        href={route('kpi.assessments.pdf', a.id)}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        title="Cetak PDF Lembar KPI"
                                                                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
                                                                    >
                                                                        <Printer className="w-4 h-4" />
                                                                    </a>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteAssessment(a)}
                                                                    title="Hapus Penilaian"
                                                                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 transition-colors"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Mobile & Tablet Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:hidden">
                                    {assessments.map((a) => (
                                        <div
                                            key={a.id}
                                            className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <h3 className="font-bold text-slate-900 truncate">{a.employee_name}</h3>
                                                        <p className="text-xs font-semibold text-slate-600 truncate">
                                                            {a.division} / {a.position_name}
                                                        </p>
                                                    </div>
                                                    <span className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 ${getStatusBadgeStyle(a.status)}`}>
                                                        {a.status === 'final' ? 'Final' : 'Draft'}
                                                    </span>
                                                </div>

                                                <div className="mt-3 flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                                                    <div>
                                                        <p className="text-xs text-slate-500">{getMonthLabel(a.month)} {a.year}</p>
                                                        <p className="text-xl font-black text-slate-900 tabular-nums mt-0.5">
                                                            {formatNumberID(a.total_score, 2)}%
                                                        </p>
                                                    </div>
                                                    <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${getGradeBadgeStyle(a.grade)}`}>
                                                        {a.grade || 'Belum Dinilai'}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditAssessment(a)}
                                                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                    <span>Nilai / Detail</span>
                                                </button>
                                                {canDownloadPdf && (
                                                    <a
                                                        href={route('kpi.assessments.pdf', a.id)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        aria-label="Cetak PDF"
                                                        className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center"
                                                    >
                                                        <Printer className="w-4 h-4" />
                                                    </a>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteAssessment(a)}
                                                    aria-label="Hapus Penilaian"
                                                    className="min-h-[44px] min-w-[44px] rounded-xl border border-red-200 text-red-600 hover:bg-red-50 inline-flex items-center justify-center"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </>
                )}

                {activeTab === 'template' && (
                    <div className="space-y-4">
                        {/* Division Filter Pills */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedTemplateDivision('ALL')}
                                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                                        selectedTemplateDivision === 'ALL'
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                                >
                                    Semua Divisi ({templates.length})
                                </button>
                                {divisions.map((div) => (
                                    <button
                                        key={div}
                                        type="button"
                                        onClick={() => setSelectedTemplateDivision(div)}
                                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                                            selectedTemplateDivision === div
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                    >
                                        {div} ({divisionTemplateCounts[div] || 0})
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Templates Accordion / Spreadsheet Preview */}
                        {visibleTemplates.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                                <p className="text-sm font-semibold text-slate-700">Belum ada template KPI pada divisi ini.</p>
                                <button
                                    type="button"
                                    onClick={openCreateTemplate}
                                    className="mt-4 min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold inline-flex items-center gap-2"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Tambah Template KPI</span>
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {visibleTemplates.map((tpl) => {
                                    const isExpanded = expandedTemplateId === tpl.id;
                                    const totalWeight = (tpl.items || []).reduce((acc, it) => acc + Number(it.weight || 0), 0);

                                    return (
                                        <div key={tpl.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                                            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => setExpandedTemplateId(isExpanded ? null : tpl.id)}
                                                    className="flex-1 text-left flex items-start sm:items-center gap-3 min-w-0"
                                                >
                                                    <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-700">
                                                        {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold">
                                                                {tpl.division}
                                                            </span>
                                                            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                                                                {tpl.position_name}
                                                            </h3>
                                                        </div>
                                                        <p className="mt-1 text-xs text-slate-500">
                                                            {(tpl.items || []).length} indikator, Total Bobot {formatNumberID(totalWeight, 1)}%
                                                            {tpl.default_employees ? ` | Personel: ${tpl.default_employees}` : ''}
                                                        </p>
                                                    </div>
                                                </button>

                                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => openCreateAssessment(tpl)}
                                                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                                                    >
                                                        <UserCheck className="w-4 h-4" />
                                                        <span>Nilai Karyawan</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditTemplate(tpl)}
                                                        className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                                                    >
                                                        <Edit3 className="w-4 h-4" />
                                                        <span>Edit</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteTemplate(tpl)}
                                                        aria-label={`Hapus template ${tpl.position_name}`}
                                                        className="min-h-[40px] min-w-[40px] rounded-xl border border-red-200 text-red-600 hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>

                                            {isExpanded && (
                                                <div className="border-t border-slate-200 bg-slate-50/50">
                                                    {/* Desktop Spreadsheet Preview */}
                                                    <div className="hidden md:block overflow-x-auto">
                                                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                                                            <thead>
                                                                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold text-slate-700">
                                                                    <th className="py-2.5 px-3 w-10 text-center">No</th>
                                                                    <th className="py-2.5 px-3 w-1/4">Key Performance Indicators</th>
                                                                    <th className="py-2.5 px-3 w-1/3">Definisi</th>
                                                                    <th className="py-2.5 px-3 text-center w-20">Bobot</th>
                                                                    <th className="py-2.5 px-3 text-right w-32">Target / Bulan</th>
                                                                    <th className="py-2.5 px-3">Formula</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-slate-200 bg-white">
                                                                {(tpl.items || []).map((item, idx) => (
                                                                    <tr key={item.id || idx}>
                                                                        <td className="py-2.5 px-3 text-center text-slate-500 font-semibold">{idx + 1}</td>
                                                                        <td className="py-2.5 px-3 font-semibold text-slate-900">{item.indicator}</td>
                                                                        <td className="py-2.5 px-3 text-slate-600">{item.definition || '-'}</td>
                                                                        <td className="py-2.5 px-3 text-center font-bold text-slate-900 tabular-nums">
                                                                            {formatNumberID(item.weight, 1)}%
                                                                        </td>
                                                                        <td className="py-2.5 px-3 text-right font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                                                                            {formatValueByUnit(item.target_value, item.unit_type, item.target_label)}
                                                                        </td>
                                                                        <td className="py-2.5 px-3 text-slate-600 whitespace-pre-line text-xs">
                                                                            {item.formula_text || '-'}
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                            <tfoot>
                                                                <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                                                                    <td colSpan={3} className="py-2.5 px-3 text-right">TOTAL BOBOT</td>
                                                                    <td className="py-2.5 px-3 text-center tabular-nums">{formatNumberID(totalWeight, 1)}%</td>
                                                                    <td colSpan={2} />
                                                                </tr>
                                                            </tfoot>
                                                        </table>
                                                    </div>

                                                    {/* Mobile Stacked Template Items */}
                                                    <div className="md:hidden p-3 space-y-2.5">
                                                        {(tpl.items || []).map((item, idx) => (
                                                            <div key={item.id || idx} className="bg-white rounded-xl border border-slate-200 p-3 space-y-1.5">
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <span className="text-xs font-bold text-slate-900">
                                                                        {idx + 1}. {item.indicator}
                                                                    </span>
                                                                    <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-bold shrink-0 tabular-nums">
                                                                        {formatNumberID(item.weight, 1)}%
                                                                    </span>
                                                                </div>
                                                                {item.definition && (
                                                                    <p className="text-xs text-slate-600">{item.definition}</p>
                                                                )}
                                                                <div className="pt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                                                                    <span className="text-slate-500">
                                                                        Target: <strong className="text-slate-900">{formatValueByUnit(item.target_value, item.unit_type, item.target_label)}</strong>
                                                                    </span>
                                                                </div>
                                                                {item.formula_text && (
                                                                    <p className="text-[11px] text-slate-500 whitespace-pre-line bg-slate-50 rounded-lg p-2">
                                                                        {item.formula_text}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* MODAL 1: PENILAIAN KPI (CREATE / EDIT / SCORE) */}
            {assessmentModalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="kpi-assessment-modal-title"
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-6xl max-h-[92dvh] flex flex-col overflow-hidden"
                    >
                        {/* Modal Header */}
                        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-white">
                            <div className="min-w-0">
                                <h3 id="kpi-assessment-modal-title" className="text-base sm:text-lg font-bold text-slate-900 truncate">
                                    {editingAssessment ? `Penilaian KPI: ${editingAssessment.employee_name}` : 'Buat Penilaian KPI Baru'}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Isi realisasi bulanan tiap indikator untuk menghitung Score dan Total Score secara otomatis.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAssessmentModalOpen(false)}
                                aria-label="Tutup"
                                className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 inline-flex items-center justify-center shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Single Scroll Body */}
                        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                            {/* Metadata Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 bg-slate-50 rounded-2xl border border-slate-200 p-4">
                                {!editingAssessment && (
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Template Divisi & Jabatan *
                                        </label>
                                        <select
                                            value={assessmentForm.data.kpi_template_id}
                                            onChange={(e) => handleTemplateSelectInAssessment(e.target.value)}
                                            className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                        >
                                            <option value="">-- Pilih Template KPI --</option>
                                            {templates.map((t) => (
                                                <option key={t.id} value={t.id}>
                                                    {t.division} - {t.position_name}{t.default_employees ? ` (${t.default_employees})` : ''}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Pilih Akun Karyawan (Opsional)
                                    </label>
                                    <select
                                        value={assessmentForm.data.user_id}
                                        onChange={(e) => handleUserSelectInAssessment(e.target.value)}
                                        className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                    >
                                        <option value="">-- Pilih Pengguna / Isi Manual --</option>
                                        {users.map((u) => (
                                            <option key={u.id} value={u.id}>
                                                {u.name}{u.division?.name ? ` (${u.division.name})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Nama Karyawan Dinilai *
                                    </label>
                                    <input
                                        type="text"
                                        value={assessmentForm.data.employee_name}
                                        onChange={(e) => assessmentForm.setData('employee_name', e.target.value)}
                                        placeholder="Nama lengkap karyawan"
                                        className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Divisi *</label>
                                    <input
                                        type="text"
                                        value={assessmentForm.data.division}
                                        onChange={(e) => assessmentForm.setData('division', e.target.value)}
                                        className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Jabatan *</label>
                                    <input
                                        type="text"
                                        value={assessmentForm.data.position_name}
                                        onChange={(e) => assessmentForm.setData('position_name', e.target.value)}
                                        className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Bulan *</label>
                                    <select
                                        value={assessmentForm.data.month}
                                        onChange={(e) => assessmentForm.setData('month', Number(e.target.value))}
                                        className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                    >
                                        {MONTHS.map((m) => (
                                            <option key={m.value} value={m.value}>{m.label}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Tahun *</label>
                                    <input
                                        type="number"
                                        min="2020"
                                        max="2100"
                                        value={assessmentForm.data.year}
                                        onChange={(e) => assessmentForm.setData('year', Number(e.target.value))}
                                        className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                        required
                                    />
                                </div>
                            </div>

                            {/* Live Score Banner */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 text-white rounded-2xl p-4">
                                <div className="flex flex-wrap items-center gap-4">
                                    <div>
                                        <p className="text-xs text-slate-300">Total Bobot</p>
                                        <p className="text-lg font-bold tabular-nums">
                                            {formatNumberID(assessmentComputed.totalWeight, 1)}%
                                        </p>
                                    </div>
                                    <div className="h-8 w-px bg-slate-700 hidden sm:block" />
                                    <div>
                                        <p className="text-xs text-slate-300">Total Score KPI</p>
                                        <p className="text-2xl font-black tabular-nums">
                                            {formatNumberID(assessmentComputed.totalScore, 2)}%
                                        </p>
                                    </div>
                                </div>
                                <span className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold self-start sm:self-center ${getGradeBadgeStyle(assessmentComputed.grade)}`}>
                                    Predikat: {assessmentComputed.grade}
                                </span>
                            </div>

                            {/* Desktop KPI Scoring Table */}
                            <div className="hidden lg:block border border-slate-200 rounded-2xl overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="bg-blue-600 text-white font-bold">
                                                <th className="py-3 px-2.5 text-center w-10">No</th>
                                                <th className="py-3 px-2.5 w-60">Key Performance Indicators & Definisi</th>
                                                <th className="py-3 px-2.5 text-center w-16">Bobot</th>
                                                <th className="py-3 px-2.5 text-right w-32">Target / Bulan</th>
                                                <th className="py-3 px-2.5 text-right w-36">Realisasi / Bulan</th>
                                                <th className="py-3 px-2.5 w-44">Formula</th>
                                                <th className="py-3 px-2.5 text-right w-24">Score</th>
                                                <th className="py-3 px-2.5 text-right w-24">Total Score</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 bg-white">
                                            {assessmentComputed.items.map((item, idx) => (
                                                <tr key={idx} className="align-top hover:bg-slate-50">
                                                    <td className="py-3 px-2.5 text-center font-bold text-slate-600">{idx + 1}</td>
                                                    <td className="py-3 px-2.5">
                                                        <div className="font-bold text-slate-900 text-xs leading-snug">{item.indicator}</div>
                                                        {item.definition && (
                                                            <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">{item.definition}</div>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-2.5 text-center font-bold text-slate-900 tabular-nums">
                                                        {formatNumberID(item.weight, 1)}%
                                                    </td>
                                                    <td className="py-3 px-2.5 text-right">
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            value={item.target_value}
                                                            onChange={(e) => updateAssessmentItemField(idx, 'target_value', e.target.value)}
                                                            className="w-full text-right rounded-lg border-slate-300 text-xs font-semibold tabular-nums py-1.5 px-2 focus:border-blue-600 focus:ring-blue-600"
                                                        />
                                                        <div className="text-[10px] text-slate-500 mt-1">
                                                            {formatValueByUnit(item.target_value, item.unit_type, item.target_label)}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-2.5 text-right">
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            value={item.realization_value}
                                                            onChange={(e) => updateAssessmentItemField(idx, 'realization_value', e.target.value)}
                                                            placeholder={item.unit_type === 'percent' ? '0 - 100' : 'Isi realisasi'}
                                                            className="w-full text-right rounded-lg border-blue-400 bg-blue-50/40 text-xs font-bold text-slate-900 tabular-nums py-1.5 px-2 focus:border-blue-600 focus:ring-blue-600"
                                                        />
                                                        {item.realization_value !== '' && item.realization_value !== null && (
                                                            <div className="text-[10px] text-blue-700 font-semibold mt-1">
                                                                {formatValueByUnit(item.realization_value, item.unit_type)}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-2.5 text-[11px] text-slate-600 whitespace-pre-line leading-snug">
                                                        {item.formula_text || '-'}
                                                    </td>
                                                    <td className="py-3 px-2.5 text-right">
                                                        {item.calc_type === 'manual' ? (
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                min="0"
                                                                value={item.score}
                                                                onChange={(e) => updateAssessmentItemField(idx, 'score', e.target.value)}
                                                                placeholder="%"
                                                                className="w-full text-right rounded-lg border-slate-300 text-xs font-bold tabular-nums py-1.5 px-2"
                                                            />
                                                        ) : (
                                                            <span className="font-bold text-slate-900 tabular-nums">
                                                                {formatNumberID(item.computed_score, 1)}%
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-2.5 text-right font-black text-blue-700 tabular-nums">
                                                        {formatNumberID(item.computed_weighted, 2)}%
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Mobile / Tablet Stacked Scoring Cards */}
                            <div className="lg:hidden space-y-3">
                                {assessmentComputed.items.map((item, idx) => (
                                    <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900">
                                                    {idx + 1}. {item.indicator}
                                                </p>
                                                {item.definition && (
                                                    <p className="text-xs text-slate-600 mt-0.5">{item.definition}</p>
                                                )}
                                            </div>
                                            <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-xs font-bold shrink-0 tabular-nums">
                                                Bobot {formatNumberID(item.weight, 1)}%
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                                    Target ({item.unit_type === 'currency' ? 'Rp' : item.unit_type === 'percent' ? '%' : 'Angka'})
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    value={item.target_value}
                                                    onChange={(e) => updateAssessmentItemField(idx, 'target_value', e.target.value)}
                                                    className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm font-semibold tabular-nums"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-blue-700 mb-1">
                                                    Realisasi ({item.unit_type === 'currency' ? 'Rp' : item.unit_type === 'percent' ? '%' : 'Angka'})
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    value={item.realization_value}
                                                    onChange={(e) => updateAssessmentItemField(idx, 'realization_value', e.target.value)}
                                                    placeholder="Isi realisasi"
                                                    className="w-full min-h-[44px] rounded-xl border-blue-400 bg-blue-50/40 text-sm font-bold tabular-nums"
                                                />
                                            </div>
                                        </div>

                                        {item.formula_text && (
                                            <p className="text-[11px] text-slate-600 bg-slate-50 rounded-xl p-2 whitespace-pre-line">
                                                Formula: {item.formula_text}
                                            </p>
                                        )}

                                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                                            <span className="text-slate-600">
                                                Score: <strong className="text-slate-900 tabular-nums">{formatNumberID(item.computed_score, 1)}%</strong>
                                            </span>
                                            <span className="text-slate-600">
                                                Total Score: <strong className="text-blue-700 text-sm tabular-nums">{formatNumberID(item.computed_weighted, 2)}%</strong>
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Evaluation Notes */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Catatan Evaluasi (Opsional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={assessmentForm.data.notes}
                                    onChange={(e) => assessmentForm.setData('notes', e.target.value)}
                                    placeholder="Tambahkan catatan pencapaian, kendala, atau rencana perbaikan..."
                                    className="w-full rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                />
                            </div>
                        </div>

                        {/* Sticky Modal Footer */}
                        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => setAssessmentModalOpen(false)}
                                className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-sm font-semibold"
                            >
                                Batal
                            </button>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={!assessmentForm.data.employee_name || !assessmentForm.data.division || !assessmentForm.data.position_name}
                                    onClick={() => submitAssessment('draft')}
                                    className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold disabled:opacity-50"
                                >
                                    Simpan Draft
                                </button>
                                <button
                                    type="button"
                                    disabled={!assessmentForm.data.employee_name || !assessmentForm.data.division || !assessmentForm.data.position_name}
                                    onClick={() => submitAssessment('final')}
                                    className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                                >
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span>Simpan Final</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 2: TEMPLATE KPI EDITOR (CREATE / EDIT) */}
            {templateModalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60">
                    <form
                        onSubmit={submitTemplate}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="kpi-template-modal-title"
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92dvh] flex flex-col overflow-hidden"
                    >
                        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                            <div>
                                <h3 id="kpi-template-modal-title" className="text-base sm:text-lg font-bold text-slate-900">
                                    {editingTemplate ? `Edit Template KPI: ${editingTemplate.position_name}` : 'Tambah Template KPI Baru'}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Atur daftar indikator KPI, bobot, target bulanan, dan rumus perhitungan.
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
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 bg-slate-50 rounded-2xl border border-slate-200 p-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Divisi *</label>
                                    <input
                                        type="text"
                                        list="kpi-divisions-datalist"
                                        value={templateForm.data.division}
                                        onChange={(e) => templateForm.setData('division', e.target.value)}
                                        placeholder="Misal: FINANCE, SALES, HR"
                                        className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                        required
                                    />
                                    <datalist id="kpi-divisions-datalist">
                                        {divisions.map((d) => <option key={d} value={d} />)}
                                    </datalist>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Jabatan / Nama Template *</label>
                                    <input
                                        type="text"
                                        value={templateForm.data.position_name}
                                        onChange={(e) => templateForm.setData('position_name', e.target.value)}
                                        placeholder="Misal: ACCOUNTING STAFF"
                                        className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Personel Default (Opsional)</label>
                                    <input
                                        type="text"
                                        value={templateForm.data.default_employees}
                                        onChange={(e) => templateForm.setData('default_employees', e.target.value)}
                                        placeholder="Misal: ARI atau HAERUL, EGI"
                                        className="w-full min-h-[44px] rounded-xl border-slate-300 text-sm focus:border-blue-600 focus:ring-blue-600"
                                    />
                                </div>
                            </div>

                            {/* Weight status indicator */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-sm font-bold text-slate-900">
                                    Daftar Indikator KPI ({templateForm.data.items.length})
                                </h4>
                                <div className="flex items-center gap-2">
                                    <span className={`px-3 py-1 rounded-lg text-xs font-bold tabular-nums inline-flex items-center gap-1.5 ${
                                        Math.abs(templateTotalWeight - 100) < 0.01
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-amber-600 text-white'
                                    }`}>
                                        {Math.abs(templateTotalWeight - 100) >= 0.01 && <AlertCircle className="w-3.5 h-3.5" />}
                                        Total Bobot: {formatNumberID(templateTotalWeight, 1)}%
                                    </span>
                                    <button
                                        type="button"
                                        onClick={addTemplateItemRow}
                                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Tambah Indikator</span>
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-3">
                                {templateForm.data.items.map((item, idx) => (
                                    <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold text-slate-700">Indikator #{idx + 1}</span>
                                            {templateForm.data.items.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeTemplateItemRow(idx)}
                                                    className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                    <span>Hapus</span>
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Nama Indikator KPI *</label>
                                                <input
                                                    type="text"
                                                    value={item.indicator}
                                                    onChange={(e) => updateTemplateItemField(idx, 'indicator', e.target.value)}
                                                    className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Definisi</label>
                                                <input
                                                    type="text"
                                                    value={item.definition}
                                                    onChange={(e) => updateTemplateItemField(idx, 'definition', e.target.value)}
                                                    className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Bobot (%) *</label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    max="100"
                                                    value={item.weight}
                                                    onChange={(e) => updateTemplateItemField(idx, 'weight', e.target.value)}
                                                    className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm tabular-nums"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Satuan *</label>
                                                <select
                                                    value={item.unit_type}
                                                    onChange={(e) => updateTemplateItemField(idx, 'unit_type', e.target.value)}
                                                    className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm"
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
                                                    onChange={(e) => updateTemplateItemField(idx, 'target_value', e.target.value)}
                                                    className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm tabular-nums"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Label Target (Opsional)</label>
                                                <input
                                                    type="text"
                                                    value={item.target_label}
                                                    onChange={(e) => updateTemplateItemField(idx, 'target_label', e.target.value)}
                                                    placeholder="Misal: Maks. 3"
                                                    className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Tipe Perhitungan Score</label>
                                                <select
                                                    value={item.calc_type}
                                                    onChange={(e) => updateTemplateItemField(idx, 'calc_type', e.target.value)}
                                                    className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm"
                                                >
                                                    {Object.entries(calcTypes).map(([val, label]) => (
                                                        <option key={val} value={val}>{label}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Keterangan Formula</label>
                                                <input
                                                    type="text"
                                                    value={item.formula_text}
                                                    onChange={(e) => updateTemplateItemField(idx, 'formula_text', e.target.value)}
                                                    className="w-full min-h-[42px] rounded-xl border-slate-300 text-sm"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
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
                                {templateForm.processing ? 'Menyimpan...' : 'Simpan Template'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
