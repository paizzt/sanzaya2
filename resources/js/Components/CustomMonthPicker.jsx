import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Portal } from '@headlessui/react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';
import {
    ID_MONTHS,
    formatIndonesianMonth,
    getLocalTodayParts,
    getTodayMonthIso,
    pad2,
    parseIsoMonth,
} from '@/Utils/indonesianCalendar';

export default function CustomMonthPicker({
    id,
    value,
    onChange,
    placeholder = 'Pilih Bulan',
    className = '',
    inputClassName = '',
    disabled = false,
    clearable = true,
    compact = false,
    ariaLabel,
}) {
    const parsed = useMemo(() => parseIsoMonth(value), [value]);
    const todayParts = useMemo(() => getLocalTodayParts(), []);
    const todayMonthIso = useMemo(() => getTodayMonthIso(), []);

    const [isOpen, setIsOpen] = useState(false);
    const [viewYear, setViewYear] = useState(() => parsed?.year ?? todayParts.year);

    const triggerRef = useRef(null);
    const menuRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setViewYear(parseIsoMonth(value)?.year ?? todayParts.year);
        }
    }, [isOpen, value]);

    const { style: menuStyle, ready } = useFloatingDropdown({
        isOpen,
        triggerRef,
        minWidth: 296,
        preferredMaxHeight: 300,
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

    const displayLabel = parsed ? formatIndonesianMonth(parsed.iso) : '';
    const showClear = clearable && !disabled && Boolean(displayLabel);

    const selectMonth = (mIdx) => {
        onChange?.(`${viewYear}-${pad2(mIdx + 1)}`);
        setIsOpen(false);
    };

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
                        compact ? 'min-h-[34px] py-1.5 pl-2.5 pr-8 text-xs' : 'min-h-[42px] py-2.5 pl-3.5 pr-9 text-sm',
                        disabled
                            ? 'bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed opacity-75'
                            : isOpen
                                ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm cursor-pointer'
                                : 'bg-white border-gray-300 hover:border-gray-400 shadow-sm cursor-pointer focus:border-blue-600 focus:ring-2 focus:ring-blue-100',
                        inputClassName
                    )}
                >
                    <span className={`block truncate ${displayLabel ? 'text-gray-900 font-medium' : 'text-gray-400 font-normal'}`}>
                        {displayLabel || placeholder}
                    </span>
                </button>

                <div className="absolute right-0 inset-y-0 flex items-center pr-2.5 pointer-events-none">
                    {showClear ? (
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={(e) => {
                                e.stopPropagation();
                                onChange?.('');
                                setIsOpen(false);
                            }}
                            aria-label="Hapus bulan"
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
                        style={{ ...menuStyle, width: 'min(296px, calc(100vw - 16px))' }}
                        role="dialog"
                        aria-label="Pemilih bulan"
                        className="z-[130] max-h-[calc(100vh-16px)] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl animate-dropdown-enter select-none"
                    >
                        <div className="flex items-center justify-between gap-1 px-3 py-2.5 bg-slate-50 border-b border-slate-100">
                            <button
                                type="button"
                                onClick={() => setViewYear((y) => y - 1)}
                                aria-label="Tahun sebelumnya"
                                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="text-sm font-bold text-slate-900 tabular-nums">{viewYear}</span>
                            <button
                                type="button"
                                onClick={() => setViewYear((y) => y + 1)}
                                aria-label="Tahun berikutnya"
                                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 grid grid-cols-3 gap-1.5">
                            {ID_MONTHS.map((mName, mIdx) => {
                                const isSelected = parsed?.year === viewYear && parsed?.month === mIdx;
                                const isCurrentMonth = todayParts.year === viewYear && todayParts.month === mIdx;
                                return (
                                    <button
                                        key={mName}
                                        type="button"
                                        onClick={() => selectMonth(mIdx)}
                                        className={`h-10 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                            isSelected
                                                ? 'bg-blue-600 text-white shadow-sm'
                                                : isCurrentMonth
                                                    ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-300'
                                                    : 'text-slate-700 hover:bg-slate-100'
                                        }`}
                                    >
                                        {mName}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="px-3 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    onChange?.(todayMonthIso);
                                    setIsOpen(false);
                                }}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                            >
                                Bulan Ini
                            </button>
                            {clearable && parsed && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onChange?.('');
                                        setIsOpen(false);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                >
                                    Hapus
                                </button>
                            )}
                        </div>
                    </div>
                </Portal>
            )}
        </div>
    );
}
