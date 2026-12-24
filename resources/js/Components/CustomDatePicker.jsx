import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Portal } from '@headlessui/react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';
import {
    ID_DAYS_SHORT,
    ID_MONTHS,
    ID_MONTHS_SHORT,
    buildCalendarDays,
    formatIndonesianDate,
    getLocalTodayParts,
    getTodayIso,
    parseIsoDate,
} from '@/Utils/indonesianCalendar';

export default function CustomDatePicker({
    id,
    value,
    onChange,
    placeholder = 'Pilih Tanggal',
    displayFormat = 'DD MMM YYYY',
    className = 'mt-1',
    inputClassName = '',
    disabled = false,
    required = false,
    clearable = true,
    size = 'md',
    ariaLabel,
}) {
    const parsed = useMemo(() => parseIsoDate(value), [value]);
    const todayIso = useMemo(() => getTodayIso(), []);
    const todayParts = useMemo(() => getLocalTodayParts(), []);

    const [isOpen, setIsOpen] = useState(false);
    const [viewMode, setViewMode] = useState('days'); // 'days' | 'months' | 'years'
    const [viewYear, setViewYear] = useState(() => parsed?.year ?? todayParts.year);
    const [viewMonth, setViewMonth] = useState(() => parsed?.month ?? todayParts.month);

    const triggerRef = useRef(null);
    const menuRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            const base = parseIsoDate(value) || getLocalTodayParts();
            setViewYear(base.year);
            setViewMonth(base.month);
            setViewMode('days');
        }
    }, [isOpen, value]);

    const { style: menuStyle, ready } = useFloatingDropdown({
        isOpen,
        triggerRef,
        minWidth: 308,
        preferredMaxHeight: 360,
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

    const handleSelectIso = (iso) => {
        onChange?.(iso);
        setIsOpen(false);
    };

    const handleClear = (e) => {
        e.stopPropagation();
        onChange?.('');
        setIsOpen(false);
    };

    const displayLabel = parsed ? formatIndonesianDate(parsed.iso, displayFormat) : '';
    const isSm = size === 'sm';
    const showClear = clearable && !required && !disabled && Boolean(displayLabel);

    return (
        <div className={twMerge('w-full relative', className)}>
            <div ref={triggerRef} className="relative flex items-center w-full">
                <button
                    id={id}
                    type="button"
                    disabled={disabled}
                    aria-label={ariaLabel || placeholder}
                    aria-haspopup="dialog"
                    aria-expanded={isOpen}
                    onClick={() => {
                        if (disabled) return;
                        setIsOpen((prev) => !prev);
                    }}
                    className={twMerge(
                        'w-full flex items-center justify-between text-left rounded-xl border transition-all duration-150 focus:outline-none',
                        isSm ? 'min-h-[34px] py-1.5 pl-2.5 pr-8 text-xs' : 'min-h-[42px] py-2.5 pl-3.5 pr-9 text-sm',
                        disabled
                            ? 'bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed opacity-75'
                            : isOpen
                                ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm cursor-pointer'
                                : 'bg-white border-gray-300 hover:border-gray-400 shadow-sm cursor-pointer focus:border-blue-600 focus:ring-2 focus:ring-blue-100',
                        inputClassName
                    )}
                >
                    <span
                        className={`block truncate tabular-nums ${
                            displayLabel ? 'text-gray-900 font-medium' : 'text-gray-400 font-normal'
                        }`}
                    >
                        {displayLabel || placeholder}
                    </span>
                </button>

                <div className={`absolute right-0 inset-y-0 flex items-center ${isSm ? 'pr-2' : 'pr-2.5'} gap-0.5 pointer-events-none`}>
                    {showClear ? (
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={handleClear}
                            aria-label="Hapus tanggal"
                            className="pointer-events-auto p-1 text-gray-400 hover:text-gray-700 rounded-md cursor-pointer"
                        >
                            <X className={isSm ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                        </button>
                    ) : (
                        <Calendar className={`${isSm ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${isOpen ? 'text-blue-600' : 'text-gray-400'}`} />
                    )}
                </div>
            </div>

            {isOpen && ready && (
                <Portal>
                    <div
                        ref={menuRef}
                        style={{ ...menuStyle, width: 'min(308px, calc(100vw - 16px))' }}
                        role="dialog"
                        aria-label="Kalender pemilih tanggal"
                        className="z-[130] max-h-[calc(100vh-16px)] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl animate-dropdown-enter select-none"
                    >
                        {/* Header Bulan & Tahun */}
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

                        {/* Body Kalender */}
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
                                    <div className="grid grid-cols-7 gap-0.5">
                                        {days.map((cell) => {
                                            const isSelected = parsed?.iso === cell.iso;
                                            const isToday = todayIso === cell.iso;
                                            return (
                                                <button
                                                    key={cell.iso}
                                                    type="button"
                                                    onClick={() => handleSelectIso(cell.iso)}
                                                    className={`h-9 w-full rounded-lg text-xs font-medium tabular-nums inline-flex items-center justify-center transition-colors cursor-pointer ${
                                                        isSelected
                                                            ? 'bg-blue-600 text-white font-bold shadow-sm'
                                                            : isToday
                                                                ? 'bg-blue-50 text-blue-700 font-bold ring-1 ring-blue-300'
                                                                : cell.inCurrentMonth
                                                                    ? 'text-slate-800 hover:bg-slate-100'
                                                                    : 'text-slate-400 hover:bg-slate-50'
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
                                    {ID_MONTHS_SHORT.map((mLabel, mIdx) => {
                                        const isCurrent = viewMonth === mIdx;
                                        return (
                                            <button
                                                key={mLabel}
                                                type="button"
                                                onClick={() => {
                                                    setViewMonth(mIdx);
                                                    setViewMode('days');
                                                }}
                                                className={`h-10 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                                    isCurrent
                                                        ? 'bg-blue-600 text-white'
                                                        : 'text-slate-700 hover:bg-slate-100'
                                                }`}
                                            >
                                                {ID_MONTHS[mIdx]}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {viewMode === 'years' && (
                                <div className="grid grid-cols-3 gap-1.5 py-1">
                                    {yearGrid.map((yr) => {
                                        const isCurrent = viewYear === yr;
                                        return (
                                            <button
                                                key={yr}
                                                type="button"
                                                onClick={() => {
                                                    setViewYear(yr);
                                                    setViewMode('months');
                                                }}
                                                className={`h-10 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                                                    isCurrent
                                                        ? 'bg-blue-600 text-white'
                                                        : 'text-slate-700 hover:bg-slate-100'
                                                }`}
                                            >
                                                {yr}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-3 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => handleSelectIso(todayIso)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                            >
                                Hari Ini
                            </button>
                            <div className="flex items-center gap-1.5">
                                {clearable && !required && parsed && (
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
                                    Tutup
                                </button>
                            </div>
                        </div>
                    </div>
                </Portal>
            )}
        </div>
    );
}
