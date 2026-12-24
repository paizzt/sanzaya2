import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Portal } from '@headlessui/react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';
import {
    ID_DAYS_SHORT,
    ID_MONTHS,
    addDaysIso,
    buildCalendarDays,
    formatIndonesianDate,
    formatIsoDate,
    getLocalTodayParts,
    getTodayIso,
    parseIsoDate,
} from '@/Utils/indonesianCalendar';

export default function CustomDateRangePicker({
    value = {},
    onChange,
    placeholder = 'Pilih Rentang Tanggal...',
    showShortcuts = true,
    showFooter = false,
    displayFormat = 'DD MMM YYYY',
    separator = 's/d',
    disabled = false,
    inputClassName = '',
}) {
    const startParsed = useMemo(() => parseIsoDate(value?.startDate || value?.start_date), [value]);
    const endParsed = useMemo(() => parseIsoDate(value?.endDate || value?.end_date), [value]);
    const todayIso = useMemo(() => getTodayIso(), []);
    const todayParts = useMemo(() => getLocalTodayParts(), []);

    const [isOpen, setIsOpen] = useState(false);
    const [draftStart, setDraftStart] = useState(startParsed?.iso || null);
    const [draftEnd, setDraftEnd] = useState(endParsed?.iso || null);
    const [hoverIso, setHoverIso] = useState(null);
    const [viewMode, setViewMode] = useState('days');
    const [viewYear, setViewYear] = useState(() => startParsed?.year ?? todayParts.year);
    const [viewMonth, setViewMonth] = useState(() => startParsed?.month ?? todayParts.month);

    const triggerRef = useRef(null);
    const menuRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            const sp = parseIsoDate(value?.startDate || value?.start_date);
            const ep = parseIsoDate(value?.endDate || value?.end_date);
            setDraftStart(sp?.iso || null);
            setDraftEnd(ep?.iso || null);
            setHoverIso(null);
            setViewMode('days');
            setViewYear(sp?.year ?? todayParts.year);
            setViewMonth(sp?.month ?? todayParts.month);
        }
    }, [isOpen, value]);

    const { style: menuStyle, ready } = useFloatingDropdown({
        isOpen,
        triggerRef,
        minWidth: showShortcuts ? 470 : 312,
        preferredMaxHeight: 420,
        gap: 6,
    });

    useEffect(() => {
        if (!isOpen) return;

        const handleOutside = (event) => {
            const target = event.target;
            if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
                return;
            }
            setIsOpen(false);
        };

        const handleKey = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setIsOpen(false);
                triggerRef.current?.focus();
            }
        };

        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('touchstart', handleOutside);
        window.addEventListener('keydown', handleKey, true);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('touchstart', handleOutside);
            window.removeEventListener('keydown', handleKey, true);
        };
    }, [isOpen]);

    const emitRange = (sIso, eIso) => {
        onChange?.({
            startDate: sIso || null,
            endDate: eIso || null,
            start_date: sIso || null,
            end_date: eIso || null,
        });
    };

    const handleDayClick = (iso) => {
        if (!draftStart || (draftStart && draftEnd)) {
            setDraftStart(iso);
            setDraftEnd(null);
        } else {
            let s = draftStart;
            let e = iso;
            if (e < s) {
                [s, e] = [e, s];
            }
            setDraftStart(s);
            setDraftEnd(e);
            if (!showFooter) {
                emitRange(s, e);
                setIsOpen(false);
            }
        }
    };

    const shortcuts = useMemo(() => {
        const y = todayParts.year;
        const m = todayParts.month;
        const currMonthStart = formatIsoDate(y, m, 1);
        const currMonthEnd = formatIsoDate(y, m, new Date(y, m + 1, 0).getDate());
        const prevY = m === 0 ? y - 1 : y;
        const prevM = m === 0 ? 11 : m - 1;
        const prevMonthStart = formatIsoDate(prevY, prevM, 1);
        const prevMonthEnd = formatIsoDate(prevY, prevM, new Date(prevY, prevM + 1, 0).getDate());

        return [
            { label: 'Hari Ini', start: todayIso, end: todayIso },
            { label: 'Kemarin', start: addDaysIso(todayIso, -1), end: addDaysIso(todayIso, -1) },
            { label: '7 Hari Terakhir', start: addDaysIso(todayIso, -6), end: todayIso },
            { label: '30 Hari Terakhir', start: addDaysIso(todayIso, -29), end: todayIso },
            { label: 'Bulan Ini', start: currMonthStart, end: currMonthEnd },
            { label: 'Bulan Lalu', start: prevMonthStart, end: prevMonthEnd },
        ];
    }, [todayIso, todayParts]);

    const applyShortcut = (sc) => {
        setDraftStart(sc.start);
        setDraftEnd(sc.end);
        emitRange(sc.start, sc.end);
        setIsOpen(false);
    };

    const handleApply = () => {
        if (draftStart) {
            emitRange(draftStart, draftEnd || draftStart);
        } else {
            emitRange(null, null);
        }
        setIsOpen(false);
    };

    const handleClear = (e) => {
        e.stopPropagation();
        setDraftStart(null);
        setDraftEnd(null);
        emitRange(null, null);
        setIsOpen(false);
    };

    const days = useMemo(() => buildCalendarDays(viewYear, viewMonth), [viewYear, viewMonth]);
    const yearBlockStart = Math.floor(viewYear / 12) * 12;
    const yearGrid = useMemo(
        () => Array.from({ length: 12 }, (_, idx) => yearBlockStart + idx),
        [yearBlockStart]
    );

    const handlePrev = () => {
        if (viewMode === 'days') {
            if (viewMonth === 0) {
                setViewMonth(11);
                setViewYear((y) => y - 1);
            } else {
                setViewMonth((m) => m - 1);
            }
        } else if (viewMode === 'months') {
            setViewYear((y) => y - 1);
        } else {
            setViewYear((y) => y - 12);
        }
    };

    const handleNext = () => {
        if (viewMode === 'days') {
            if (viewMonth === 11) {
                setViewMonth(0);
                setViewYear((y) => y + 1);
            } else {
                setViewMonth((m) => m + 1);
            }
        } else if (viewMode === 'months') {
            setViewYear((y) => y + 1);
        } else {
            setViewYear((y) => y + 12);
        }
    };

    const effectiveEnd = draftEnd || (draftStart && hoverIso ? hoverIso : null);
    const rangeMin = draftStart && effectiveEnd ? (draftStart <= effectiveEnd ? draftStart : effectiveEnd) : draftStart;
    const rangeMax = draftStart && effectiveEnd ? (draftStart <= effectiveEnd ? effectiveEnd : draftStart) : draftStart;

    const formattedText = startParsed
        ? endParsed
            ? `${formatIndonesianDate(startParsed.iso, displayFormat)} ${separator} ${formatIndonesianDate(endParsed.iso, displayFormat)}`
            : formatIndonesianDate(startParsed.iso, displayFormat)
        : '';

    return (
        <div className="w-full relative">
            <div ref={triggerRef} className="relative flex items-center w-full">
                <button
                    type="button"
                    disabled={disabled}
                    aria-haspopup="dialog"
                    aria-expanded={isOpen}
                    onClick={() => {
                        if (disabled) return;
                        setIsOpen((prev) => !prev);
                    }}
                    className={twMerge(
                        'w-full min-h-[42px] pl-3.5 pr-9 py-2.5 flex items-center justify-between text-left bg-white border rounded-xl shadow-sm text-sm transition-all duration-150 focus:outline-none',
                        disabled
                            ? 'bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed'
                            : isOpen
                                ? 'border-blue-600 ring-2 ring-blue-100 cursor-pointer'
                                : 'border-gray-300 hover:border-gray-400 cursor-pointer focus:border-blue-600 focus:ring-2 focus:ring-blue-100',
                        inputClassName
                    )}
                >
                    <span className={`block truncate tabular-nums ${formattedText ? 'text-gray-900 font-medium' : 'text-gray-400 font-normal'}`}>
                        {formattedText || placeholder}
                    </span>
                </button>

                <div className="absolute right-0 inset-y-0 flex items-center pr-2.5 pointer-events-none">
                    {formattedText && !disabled ? (
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={handleClear}
                            aria-label="Hapus rentang tanggal"
                            className="pointer-events-auto p-1 text-gray-400 hover:text-gray-700 rounded-md cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    ) : (
                        <Calendar className={`w-4 h-4 ${isOpen ? 'text-blue-600' : 'text-gray-400'}`} />
                    )}
                </div>
            </div>

            {isOpen && ready && (
                <Portal>
                    <div
                        ref={menuRef}
                        style={{ ...menuStyle, width: showShortcuts ? 'min(470px, calc(100vw - 16px))' : 'min(312px, calc(100vw - 16px))' }}
                        role="dialog"
                        aria-label="Kalender rentang tanggal"
                        className="z-[130] max-h-[calc(100vh-16px)] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl animate-dropdown-enter select-none"
                    >
                        <div className={`flex flex-col ${showShortcuts ? 'sm:flex-row' : ''}`}>
                            {/* Pintasan Cepat Bahasa Indonesia */}
                            {showShortcuts && (
                                <div className="p-2.5 bg-slate-50 border-b sm:border-b-0 sm:border-r border-slate-100 sm:w-40 shrink-0">
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1.5 pb-1.5 hidden sm:block">
                                        Pintasan
                                    </div>
                                    <div className="flex sm:flex-col gap-1 overflow-x-auto hide-scrollbar">
                                        {shortcuts.map((sc) => (
                                            <button
                                                key={sc.label}
                                                type="button"
                                                onClick={() => applyShortcut(sc)}
                                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 text-left whitespace-nowrap transition-colors cursor-pointer shrink-0"
                                            >
                                                {sc.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Panel Kalender */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1 px-3 py-2.5 bg-slate-50 border-b border-slate-100">
                                    <button
                                        type="button"
                                        onClick={handlePrev}
                                        aria-label="Sebelumnya"
                                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </button>

                                    <div className="flex items-center gap-1">
                                        {viewMode === 'days' && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => setViewMode('months')}
                                                    className="px-2 py-1 rounded-lg text-sm font-bold text-slate-900 hover:bg-white hover:text-blue-700 transition-colors cursor-pointer"
                                                >
                                                    {ID_MONTHS[viewMonth]}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setViewMode('years')}
                                                    className="px-2 py-1 rounded-lg text-sm font-bold text-slate-900 hover:bg-white hover:text-blue-700 transition-colors tabular-nums cursor-pointer"
                                                >
                                                    {viewYear}
                                                </button>
                                            </>
                                        )}
                                        {viewMode === 'months' && (
                                            <button
                                                type="button"
                                                onClick={() => setViewMode('years')}
                                                className="px-2.5 py-1 rounded-lg text-sm font-bold text-slate-900 hover:bg-white hover:text-blue-700 transition-colors tabular-nums cursor-pointer"
                                            >
                                                {viewYear}
                                            </button>
                                        )}
                                        {viewMode === 'years' && (
                                            <span className="px-2 py-1 text-sm font-bold text-slate-900 tabular-nums">
                                                {yearBlockStart} - {yearBlockStart + 11}
                                            </span>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleNext}
                                        aria-label="Berikutnya"
                                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>

                                <div className="p-3">
                                    {viewMode === 'days' && (
                                        <>
                                            <div className="grid grid-cols-7 mb-1.5">
                                                {ID_DAYS_SHORT.map((d, idx) => (
                                                    <div
                                                        key={d}
                                                        className={`text-center text-[11px] font-bold py-1 ${
                                                            idx === 6 ? 'text-red-500' : 'text-slate-500'
                                                        }`}
                                                    >
                                                        {d}
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="grid grid-cols-7 gap-y-0.5">
                                                {days.map((cell) => {
                                                    const isEdge = cell.iso === rangeMin || cell.iso === rangeMax;
                                                    const isInRange = Boolean(rangeMin && rangeMax && cell.iso > rangeMin && cell.iso < rangeMax);
                                                    const isToday = cell.iso === todayIso;
                                                    return (
                                                        <button
                                                            key={cell.iso}
                                                            type="button"
                                                            onMouseEnter={() => {
                                                                if (draftStart && !draftEnd) setHoverIso(cell.iso);
                                                            }}
                                                            onClick={() => handleDayClick(cell.iso)}
                                                            className={`h-9 w-full text-xs font-medium tabular-nums inline-flex items-center justify-center transition-colors cursor-pointer ${
                                                                isEdge
                                                                    ? 'bg-blue-600 text-white font-bold rounded-lg shadow-sm'
                                                                    : isInRange
                                                                        ? 'bg-blue-50 text-blue-800 font-semibold'
                                                                        : isToday
                                                                            ? 'rounded-lg bg-slate-100 text-blue-700 font-bold ring-1 ring-blue-300'
                                                                            : cell.inCurrentMonth
                                                                                ? 'rounded-lg text-slate-800 hover:bg-slate-100'
                                                                                : 'rounded-lg text-slate-400 hover:bg-slate-50'
                                                            }`}
                                                        >
                                                            {cell.day}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </>
                                    )}

                                    {viewMode === 'months' && (
                                        <div className="grid grid-cols-3 gap-1.5 py-1">
                                            {ID_MONTHS.map((mName, mIdx) => (
                                                <button
                                                    key={mName}
                                                    type="button"
                                                    onClick={() => {
                                                        setViewMonth(mIdx);
                                                        setViewMode('days');
                                                    }}
                                                    className={`h-10 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                                        viewMonth === mIdx
                                                            ? 'bg-blue-600 text-white'
                                                            : 'text-slate-700 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    {mName}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {viewMode === 'years' && (
                                        <div className="grid grid-cols-3 gap-1.5 py-1">
                                            {yearGrid.map((yr) => (
                                                <button
                                                    key={yr}
                                                    type="button"
                                                    onClick={() => {
                                                        setViewYear(yr);
                                                        setViewMode('months');
                                                    }}
                                                    className={`h-10 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                                                        viewYear === yr
                                                            ? 'bg-blue-600 text-white'
                                                            : 'text-slate-700 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    {yr}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Status & Footer */}
                                <div className="px-3 py-2 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                                        {draftStart && !draftEnd
                                            ? `Mulai: ${formatIndonesianDate(draftStart, 'DD MMM YYYY')} (pilih tanggal akhir)`
                                            : draftStart && draftEnd
                                                ? `${formatIndonesianDate(draftStart, 'DD MMM YYYY')} ${separator} ${formatIndonesianDate(draftEnd, 'DD MMM YYYY')}`
                                                : 'Pilih tanggal mulai & selesai'}
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        {(draftStart || formattedText) && (
                                            <button
                                                type="button"
                                                onClick={handleClear}
                                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                            >
                                                Hapus
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setIsOpen(false)}
                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                        >
                                            Batal
                                        </button>
                                        {showFooter && (
                                            <button
                                                type="button"
                                                onClick={handleApply}
                                                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
                                            >
                                                Terapkan
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </Portal>
            )}
        </div>
    );
}
