import { router } from '@inertiajs/react';
import Swal from 'sweetalert2';
import { formatRupiah } from '@/Utils/direksiFormat';

const DECISION_CONFIG = {
    approve: {
        routeName: 'direksi.approve',
        title: 'Setujui Pengajuan Direksi?',
        confirmText: 'Ya, Setujui',
        confirmColor: '#047857',
        icon: 'question',
        inputLabel: 'Catatan Persetujuan (Opsional)',
        inputPlaceholder: 'Tambahkan catatan arahan Direksi jika diperlukan...',
        required: false,
    },
    revise: {
        routeName: 'direksi.revise',
        title: 'Minta Revisi Pengajuan',
        confirmText: 'Kirim Permintaan Revisi',
        confirmColor: '#b45309',
        icon: 'warning',
        inputLabel: 'Catatan Revisi *',
        inputPlaceholder: 'Tuliskan bagian anggaran atau nominal yang perlu diperbaiki...',
        required: true,
        requiredMessage: 'Catatan revisi wajib diisi.',
    },
    reject: {
        routeName: 'direksi.reject',
        title: 'Tolak Pengajuan Direksi',
        confirmText: 'Ya, Tolak Pengajuan',
        confirmColor: '#dc2626',
        icon: 'warning',
        inputLabel: 'Alasan Penolakan *',
        inputPlaceholder: 'Tuliskan alasan penolakan pengajuan ini...',
        required: true,
        requiredMessage: 'Alasan penolakan wajib diisi.',
    },
};

export function promptDireksiDecision(record, action, { onStart, onFinish } = {}) {
    const cfg = DECISION_CONFIG[action];
    if (!cfg || !record?.id) {
        return;
    }

    Swal.fire({
        title: cfg.title,
        text: `${record.reference_number} (${formatRupiah(record.grand_total)})`,
        icon: cfg.icon,
        input: 'textarea',
        inputLabel: cfg.inputLabel,
        inputPlaceholder: cfg.inputPlaceholder,
        inputAttributes: { 'aria-label': cfg.inputLabel },
        showCancelButton: true,
        confirmButtonColor: cfg.confirmColor,
        cancelButtonColor: '#475569',
        confirmButtonText: cfg.confirmText,
        cancelButtonText: 'Batal',
        preConfirm: (value) => {
            const trimmed = String(value || '').trim();
            if (cfg.required && trimmed === '') {
                Swal.showValidationMessage(cfg.requiredMessage);
                return false;
            }
            return trimmed;
        },
    }).then((result) => {
        if (!result.isConfirmed) {
            return;
        }
        onStart?.(record.id);
        router.post(
            route(cfg.routeName, record.id),
            { notes: result.value || '' },
            {
                preserveScroll: true,
                onFinish: () => onFinish?.(),
            }
        );
    });
}

export function promptDeleteDireksi(record, { onStart, onFinish } = {}) {
    if (!record?.id) {
        return;
    }

    Swal.fire({
        title: 'Hapus Pengajuan Direksi?',
        text: `Pengajuan ${record.reference_number} (${formatRupiah(record.grand_total)}) akan dihapus.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#475569',
        confirmButtonText: 'Ya, Hapus',
        cancelButtonText: 'Batal',
    }).then((result) => {
        if (!result.isConfirmed) {
            return;
        }
        onStart?.(record.id);
        router.delete(route('direksi.destroy', record.id), {
            preserveScroll: true,
            onFinish: () => onFinish?.(),
        });
    });
}
