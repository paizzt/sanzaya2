export function getAttachmentExtension(attachment) {
    const name = attachment?.original_name || attachment?.file_path || '';
    const clean = String(name).split('?')[0].split('#')[0];
    const parts = clean.split('.');
    return parts.length > 1 ? parts.pop().toUpperCase() : '';
}

export function isAttachmentImage(attachment) {
    const ext = getAttachmentExtension(attachment);
    const mime = String(attachment?.mime_type || '').toLowerCase();
    return (
        attachment?.attachment_type === 'Lampiran Foto' ||
        ['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF', 'BMP', 'HEIC', 'HEIF'].includes(ext) ||
        (mime.startsWith('image/') && !mime.includes('svg'))
    );
}

export function resolveAttachmentUrl(filePath) {
    if (!filePath || typeof filePath !== 'string') {
        return '';
    }
    const normalized = filePath.replace('://i.ibb.co/', '://i.ibb.co.com/');
    if (normalized.startsWith('http')) {
        return normalized.includes('i.ibb.co')
            ? `https://wsrv.nl/?url=${encodeURIComponent(normalized)}`
            : normalized;
    }
    return `/storage/${normalized.replace(/^\/+/, '')}`;
}

export function resolveAttachmentViewUrl(attachment) {
    if (!attachment) {
        return '';
    }
    if (isAttachmentImage(attachment)) {
        return resolveAttachmentUrl(attachment.file_path);
    }
    return attachment.id
        ? route('payment-requests.attachments.download', attachment.id)
        : resolveAttachmentUrl(attachment.file_path);
}

export function formatFileSizeKb(bytes) {
    const size = Number(bytes) || 0;
    if (size <= 0) {
        return '';
    }
    return `${Math.max(1, Math.round(size / 1024))} KB`;
}
