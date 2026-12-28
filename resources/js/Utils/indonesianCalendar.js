export const ID_MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

export const MONTH_NAMES_ID = ID_MONTHS;

export const ID_MONTHS_SHORT = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
];

// Mulai Senin (standar kalender kerja Indonesia)
export const ID_DAYS_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function pad2(n) {
    return String(n).padStart(2, '0');
}

export function getLocalTodayParts() {
    const now = new Date();
    return {
        year: now.getFullYear(),
        month: now.getMonth(), // 0-11
        day: now.getDate(),
    };
}

export function formatIsoDate(year, monthIndex, day) {
    return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function getTodayIso() {
    const t = getLocalTodayParts();
    return formatIsoDate(t.year, t.month, t.day);
}

export function getTodayMonthIso() {
    const t = getLocalTodayParts();
    return `${t.year}-${pad2(t.month + 1)}`;
}

export function parseIsoDate(value) {
    if (!value) return null;
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return {
            year: value.getFullYear(),
            month: value.getMonth(),
            day: value.getDate(),
            iso: formatIsoDate(value.getFullYear(), value.getMonth(), value.getDate()),
        };
    }
    const str = String(value).trim();
    if (!str) return null;

    // Match YYYY-MM-DD (including ISO timestamps like 2026-12-24T00:00:00Z)
    const m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) {
        const year = parseInt(m[1], 10);
        const month = parseInt(m[2], 10) - 1;
        const day = parseInt(m[3], 10);
        if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
            return { year, month, day, iso: formatIsoDate(year, month, day) };
        }
    }

    // Fallback DD/MM/YYYY
    const m2 = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m2) {
        const day = parseInt(m2[1], 10);
        const month = parseInt(m2[2], 10) - 1;
        const year = parseInt(m2[3], 10);
        if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
            return { year, month, day, iso: formatIsoDate(year, month, day) };
        }
    }

    return null;
}

export function parseIsoMonth(value) {
    if (!value) return null;
    const str = String(value).trim();
    const m = str.match(/^(\d{4})-(\d{1,2})/);
    if (!m) return null;
    const year = parseInt(m[1], 10);
    const month = parseInt(m[2], 10) - 1;
    if (month < 0 || month > 11) return null;
    return { year, month, iso: `${year}-${pad2(month + 1)}` };
}

export function formatIndonesianDate(value, displayFormat = 'DD MMM YYYY') {
    const parsed = parseIsoDate(value);
    if (!parsed) return '';
    const { year, month, day } = parsed;
    if (displayFormat === 'DD/MM/YYYY') {
        return `${pad2(day)}/${pad2(month + 1)}/${year}`;
    }
    if (displayFormat === 'DD MMMM YYYY') {
        return `${pad2(day)} ${ID_MONTHS[month]} ${year}`;
    }
    return `${pad2(day)} ${ID_MONTHS_SHORT[month]} ${year}`;
}

export function formatIndonesianMonth(value) {
    const parsed = parseIsoMonth(value);
    if (!parsed) return '';
    return `${ID_MONTHS[parsed.month]} ${parsed.year}`;
}

export function addDaysIso(iso, deltaDays) {
    const p = parseIsoDate(iso);
    if (!p) return '';
    const d = new Date(p.year, p.month, p.day + deltaDays);
    return formatIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

export const shiftIsoDays = addDaysIso;

/**
 * Build a 42-cell (6 weeks x 7 days) Monday-first calendar grid for (year, monthIndex).
 */
export function buildCalendarDays(year, monthIndex) {
    const firstDay = new Date(year, monthIndex, 1);
    const jsDow = firstDay.getDay(); // 0=Sun..6=Sat
    const mondayOffset = (jsDow + 6) % 7; // 0=Mon..6=Sun

    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const prevMonthLastDay = new Date(year, monthIndex, 0).getDate();

    const prevYear = monthIndex === 0 ? year - 1 : year;
    const prevMonth = monthIndex === 0 ? 11 : monthIndex - 1;
    const nextYear = monthIndex === 11 ? year + 1 : year;
    const nextMonth = monthIndex === 11 ? 0 : monthIndex + 1;

    const cells = [];

    for (let i = mondayOffset - 1; i >= 0; i--) {
        const day = prevMonthLastDay - i;
        cells.push({
            year: prevYear,
            month: prevMonth,
            day,
            iso: formatIsoDate(prevYear, prevMonth, day),
            inCurrentMonth: false,
        });
    }

    for (let day = 1; day <= daysInMonth; day++) {
        cells.push({
            year,
            month: monthIndex,
            day,
            iso: formatIsoDate(year, monthIndex, day),
            inCurrentMonth: true,
        });
    }

    let nextDay = 1;
    while (cells.length < 42) {
        cells.push({
            year: nextYear,
            month: nextMonth,
            day: nextDay,
            iso: formatIsoDate(nextYear, nextMonth, nextDay),
            inCurrentMonth: false,
        });
        nextDay++;
    }

    return cells;
}
