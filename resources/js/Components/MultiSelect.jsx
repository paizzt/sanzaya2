import React, { useState, useRef, useEffect, useMemo } from 'react';
import { X } from 'lucide-react';

export default function MultiSelect({
    value = [],
    onChange,
    options = [],
    placeholder = 'Pilih...',
    className = '',
    icon: Icon,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const listRef = useRef(null);

    const normalizedValues = useMemo(() => {
        const raw = Array.isArray(value)
            ? value
            : (value ? String(value).split(',') : []);
        const seen = new Set();
        const result = [];
        for (const item of raw) {
            const str = String(item ?? '').trim();
            if (str !== '' && !seen.has(str)) {
                seen.add(str);
                result.push(str);
            }
        }
        return result;
    }, [value]);

    const optionMap = useMemo(() => {
        const map = new Map();
        for (const opt of options) {
            if (opt === null || opt === undefined) continue;
            const key = String(opt.value ?? '');
            if (key !== '') {
                map.set(key, { value: key, label: String(opt.label ?? key) });
            }
        }
        return map;
    }, [options]);

    const selectedOptions = useMemo(() => {
        return normalizedValues.map((val) => optionMap.get(val) || { value: val, label: val });
    }, [normalizedValues, optionMap]);

    const availableOptions = useMemo(() => {
        const query = search.trim().toLowerCase();
        return options
            .filter((opt) => opt !== null && opt !== undefined && String(opt.value ?? '') !== '')
            .map((opt) => ({ value: String(opt.value), label: String(opt.label ?? opt.value) }))
            .filter((opt) => !normalizedValues.includes(opt.value))
            .filter((opt) => (query === '' ? true : opt.label.toLowerCase().includes(query)));
    }, [options, normalizedValues, search]);

    useEffect(() => {
        setHighlightedIndex(0);
    }, [search, availableOptions.length]);

    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
                setSearch('');
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, []);

    useEffect(() => {
        if (!isOpen || !listRef.current) return;
        const activeEl = listRef.current.children[highlightedIndex];
        if (activeEl && typeof activeEl.scrollIntoView === 'function') {
            activeEl.scrollIntoView({ block: 'nearest' });
        }
    }, [highlightedIndex, isOpen]);

    const handleAddOption = (optValue) => {
        const strVal = String(optValue);
        if (normalizedValues.includes(strVal)) return;
        onChange?.([...normalizedValues, strVal]);
        setSearch('');
        setHighlightedIndex(0);
        requestAnimationFrame(() => {
            inputRef.current?.focus();
        });
    };

    const handleRemoveOption = (optValue, event) => {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const strVal = String(optValue);
        onChange?.(normalizedValues.filter((v) => v !== strVal));
        requestAnimationFrame(() => {
            inputRef.current?.focus();
        });
    };

    const handleKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!isOpen) {
                setIsOpen(true);
                return;
            }
            if (availableOptions.length > 0) {
                setHighlightedIndex((prev) => (prev + 1) % availableOptions.length);
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!isOpen) {
                setIsOpen(true);
                return;
            }
            if (availableOptions.length > 0) {
                setHighlightedIndex((prev) => (prev - 1 + availableOptions.length) % availableOptions.length);
            }
        } else if (e.key === 'Enter') {
            if (isOpen && availableOptions.length > 0) {
                e.preventDefault();
                const target = availableOptions[highlightedIndex] || availableOptions[0];
                if (target) handleAddOption(target.value);
            }
        } else if (e.key === 'Backspace' && search === '' && normalizedValues.length > 0) {
            e.preventDefault();
            const lastVal = normalizedValues[normalizedValues.length - 1];
            handleRemoveOption(lastVal);
        } else if (e.key === 'Escape') {
            setIsOpen(false);
            setSearch('');
            inputRef.current?.blur();
        }
    };

    const handleContainerClick = () => {
        setIsOpen(true);
        inputRef.current?.focus();
    };

    const handleCaretClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isOpen) {
            setIsOpen(false);
            setSearch('');
        } else {
            setIsOpen(true);
            inputRef.current?.focus();
        }
    };

    return (
        <div
            ref={containerRef}
            className={`relative w-full ${isOpen ? 'z-50' : 'z-10'} ${className}`}
        >
            {/* Selection Input Container */}
            <div
                onClick={handleContainerClick}
                className={`relative flex items-center w-full min-h-[42px] bg-white border px-2.5 py-1.5 pr-8 cursor-text transition-colors ${
                    isOpen
                        ? 'border-sky-500 rounded-t-lg rounded-b-none'
                        : 'border-gray-300 hover:border-gray-400 rounded-lg shadow-xs'
                }`}
            >
                {Icon && (
                    <span className="text-gray-500 mr-2 shrink-0 flex items-center">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                )}

                <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                    {selectedOptions.map((opt) => (
                        <span
                            key={opt.value}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-gray-200 border border-gray-300 text-gray-800 text-xs font-medium leading-tight max-w-full"
                        >
                            <span className="truncate max-w-[180px] sm:max-w-[220px]" title={opt.label}>
                                {opt.label}
                            </span>
                            <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={(e) => handleRemoveOption(opt.value, e)}
                                aria-label={`Hapus ${opt.label}`}
                                className="inline-flex items-center justify-center text-gray-500 hover:text-gray-900 rounded cursor-pointer shrink-0 transition-colors"
                            >
                                <X className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                        </span>
                    ))}

                    <input
                        ref={inputRef}
                        type="text"
                        value={search}
                        onFocus={() => setIsOpen(true)}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            if (!isOpen) setIsOpen(true);
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder={selectedOptions.length === 0 ? placeholder : ''}
                        aria-label={placeholder}
                        aria-expanded={isOpen}
                        aria-autocomplete="list"
                        style={{ boxShadow: 'none' }}
                        className="flex-1 min-w-[64px] border-0 bg-white p-0 py-0.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-0"
                    />
                </div>

                {/* Dropdown Caret Button */}
                <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleCaretClick}
                    aria-label={isOpen ? 'Tutup daftar pilihan' : 'Buka daftar pilihan'}
                    className="absolute right-0 top-0 bottom-0 w-8 flex items-center justify-center text-gray-600 hover:text-gray-900 cursor-pointer"
                >
                    <svg
                        className={`w-2.5 h-2.5 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                        viewBox="0 0 10 6"
                        fill="currentColor"
                        aria-hidden="true"
                    >
                        <path d="M0 0.5L5 5.5L10 0.5H0Z" />
                    </svg>
                </button>
            </div>

            {/* Dropdown Options List */}
            {isOpen && (
                <div className="absolute left-0 right-0 top-full -mt-px z-50 bg-white border border-sky-500 border-t border-t-gray-200 rounded-b-lg shadow-lg overflow-hidden">
                    <div
                        ref={listRef}
                        role="listbox"
                        aria-multiselectable="true"
                        className="max-h-60 overflow-y-auto custom-scrollbar divide-y divide-gray-100"
                    >
                        {availableOptions.length > 0 ? (
                            availableOptions.map((option, idx) => {
                                const isHighlighted = idx === highlightedIndex;
                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        role="option"
                                        aria-selected={false}
                                        onMouseEnter={() => setHighlightedIndex(idx)}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            handleAddOption(option.value);
                                        }}
                                        className={`w-full text-left px-3.5 py-2.5 text-sm transition-colors cursor-pointer block ${
                                            isHighlighted
                                                ? 'bg-gray-100 text-gray-900 font-medium'
                                                : 'bg-white text-gray-800 hover:bg-gray-100'
                                        }`}
                                    >
                                        <span className="block truncate">{option.label}</span>
                                    </button>
                                );
                            })
                        ) : (
                            <div className="px-3.5 py-3 text-sm text-gray-500 text-center bg-white">
                                {search.trim() !== ''
                                    ? 'Tidak ada pilihan yang cocok.'
                                    : 'Semua pilihan sudah terpilih.'}
                            </div>
                        )}
                    </div>

                    {selectedOptions.length > 0 && (
                        <div className="px-3 py-2 bg-gray-100 border-t border-gray-200 flex items-center justify-between gap-2 text-xs">
                            <span className="text-gray-600 font-medium">
                                {selectedOptions.length} terpilih
                            </span>
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    onChange?.([]);
                                    setSearch('');
                                }}
                                className="font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                            >
                                Hapus semua ({placeholder})
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
