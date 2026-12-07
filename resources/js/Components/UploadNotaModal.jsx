import React, { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import Modal from '@/Components/Modal';
import InputError from '@/Components/InputError';
import { compressImageFile } from '@/Utils/imageUpload';
import {
    formatFileSizeKb,
    getAttachmentExtension,
    isAttachmentImage,
    resolveAttachmentUrl,
    resolveAttachmentViewUrl,
} from '@/Utils/paymentAttachment';
import { ExternalLink, FileImage, FileText, Trash2, UploadCloud, X } from 'lucide-react';

const MAX_FILES = 10;
const MAX_BYTES = 15 * 1024 * 1024;

export default function UploadNotaModal({
    show,
    onClose,
    paymentRequest,
    onPreviewImage,
    onDeleteNota,
    canDeleteNota = false,
    isApprovalView = false,
}) {
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [previewUrls, setPreviewUrls] = useState([]);
    const [isCompressing, setIsCompressing] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        if (!show) {
            setSelectedFiles([]);
            setErrorMessage('');
            setIsCompressing(false);
            setUploading(false);
        }
    }, [show, paymentRequest?.id]);

    useEffect(() => {
        const urls = selectedFiles.map((file) => {
            const isImg =
                file.type?.startsWith('image/') ||
                /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);
            return isImg ? URL.createObjectURL(file) : null;
        });
        setPreviewUrls(urls);

        return () => {
            urls.forEach((url) => {
                if (url) {
                    URL.revokeObjectURL(url);
                }
            });
        };
    }, [selectedFiles]);

    const handleClose = () => {
        if (uploading || isCompressing) {
            return;
        }
        onClose();
    };

    const handleFileSelect = async (e) => {
        const picked = Array.from(e.target.files || []);
        e.target.value = '';
        if (picked.length === 0) {
            return;
        }

        setErrorMessage('');

        if (selectedFiles.length + picked.length > MAX_FILES) {
            setErrorMessage(`Maksimal ${MAX_FILES} file nota dalam satu kali unggah.`);
            return;
        }

        const oversized = picked.find((f) => f.size > MAX_BYTES);
        if (oversized) {
            setErrorMessage(`Ukuran file "${oversized.name}" melebihi batas 15 MB.`);
            return;
        }

        setIsCompressing(true);
        try {
            const processed = await Promise.all(
                picked.map((file) =>
                    compressImageFile(file, {
                        maxDimension: 1400,
                        quality: 0.82,
                    })
                )
            );
            setSelectedFiles((prev) => [...prev, ...processed]);
        } catch {
            setErrorMessage('Gagal memproses salah satu file gambar. Coba pilih ulang file tersebut.');
        } finally {
            setIsCompressing(false);
        }
    };

    const removeSelectedFile = (index) => {
        setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
        setErrorMessage('');
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!paymentRequest?.id || isCompressing || uploading) {
            return;
        }
        if (selectedFiles.length === 0) {
            setErrorMessage('Pilih minimal satu foto atau file PDF nota terlebih dahulu.');
            return;
        }

        setErrorMessage('');
        setUploading(true);

        const formData = new FormData();
        selectedFiles.forEach((file) => {
            formData.append('notas[]', file);
        });
        formData.append('isApprovalView', isApprovalView ? '1' : '0');

        router.post(route('payment-requests.upload-nota', paymentRequest.id), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setSelectedFiles([]);
                onClose();
            },
            onError: (errors) => {
                const firstError =
                    errors?.notas ||
                    Object.entries(errors || {}).find(([key]) => key.startsWith('notas'))?.[1] ||
                    'Gagal mengunggah bukti nota. Periksa format dan ukuran file Anda.';
                setErrorMessage(firstError);
            },
            onFinish: () => {
                setUploading(false);
            },
        });
    };

    const existingNotas = paymentRequest?.notas || [];
    const inputId = `upload-nota-input-${paymentRequest?.id || 'modal'}`;

    return (
        <Modal show={show} onClose={handleClose} maxWidth="2xl">
            <div className="bg-white">
                <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200">
                    <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900">
                            Upload Lampiran Nota
                        </h3>
                        {paymentRequest && (
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5 truncate">
                                <span className="font-semibold text-slate-800">{paymentRequest.reference_number}</span>
                                {' - '}
                                {paymentRequest.purpose || '-'}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={uploading || isCompressing}
                        aria-label="Tutup dialog upload nota"
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-5 space-y-5">
                    {existingNotas.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                    Nota Sudah Terunggah ({existingNotas.length})
                                </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                                {existingNotas.map((nota, idx) => {
                                    const isImg = isAttachmentImage(nota);
                                    const viewUrl = resolveAttachmentViewUrl(nota);
                                    const ext = getAttachmentExtension(nota) || 'FILE';
                                    const label = nota.original_name || `Nota ${idx + 1}`;
                                    const sizeText = formatFileSizeKb(nota.file_size);

                                    return (
                                        <div
                                            key={nota.id || idx}
                                            className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                                                    {isImg ? (
                                                        <FileImage className="w-4 h-4 text-blue-700" />
                                                    ) : (
                                                        <FileText className="w-4 h-4 text-red-700" />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-semibold text-slate-900 truncate" title={label}>
                                                        Nota {idx + 1}: {label}
                                                    </p>
                                                    <p className="text-[11px] text-slate-600">
                                                        {ext}
                                                        {sizeText ? ` (${sizeText})` : ''}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                {isImg && onPreviewImage ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onPreviewImage({
                                                                url: resolveAttachmentUrl(nota.file_path),
                                                                title: `Nota ${idx + 1}: ${label}`,
                                                            })
                                                        }
                                                        className="px-2.5 py-1.5 min-h-[36px] text-xs font-semibold text-blue-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
                                                    >
                                                        Lihat
                                                    </button>
                                                ) : (
                                                    <a
                                                        href={viewUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="px-2.5 py-1.5 min-h-[36px] inline-flex items-center gap-1 text-xs font-semibold text-blue-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" /> Buka
                                                    </a>
                                                )}
                                                {canDeleteNota && onDeleteNota && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onDeleteNota(nota)}
                                                        aria-label={`Hapus ${label}`}
                                                        title="Hapus nota"
                                                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-red-700 bg-white border border-slate-300 rounded-lg hover:bg-red-600 hover:text-white hover:border-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 transition-colors cursor-pointer"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div>
                        <label
                            htmlFor={inputId}
                            className="flex flex-col items-center justify-center w-full border-2 border-dashed border-slate-300 hover:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600 rounded-xl p-5 sm:p-6 text-center bg-slate-50 cursor-pointer transition-colors"
                        >
                            <input
                                id={inputId}
                                type="file"
                                multiple
                                accept="image/*,.pdf"
                                onChange={handleFileSelect}
                                disabled={uploading || isCompressing}
                                className="sr-only"
                            />
                            <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center mb-2.5">
                                <UploadCloud className="w-5 h-5" />
                            </div>
                            <span className="text-sm font-semibold text-slate-900">
                                {isCompressing ? 'Sedang memproses foto...' : 'Pilih foto nota atau file PDF'}
                            </span>
                            <span className="text-xs text-slate-600 mt-1">
                                Format JPG, PNG, WEBP, HEIC, atau PDF. Maksimal 15 MB per file.
                            </span>
                        </label>

                        {errorMessage && (
                            <div role="alert" className="mt-2.5 p-3 rounded-lg bg-white border border-red-600 text-xs sm:text-sm font-medium text-red-700">
                                <InputError message={errorMessage} className="text-red-700 font-medium" />
                            </div>
                        )}
                    </div>

                    {selectedFiles.length > 0 && (
                        <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                    Siap Diunggah ({selectedFiles.length} file)
                                </span>
                                <label
                                    htmlFor={inputId}
                                    className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                                >
                                    + Tambah file lagi
                                </label>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-60 overflow-y-auto pr-1">
                                {selectedFiles.map((file, idx) => {
                                    const url = previewUrls[idx];
                                    const sizeText = formatFileSizeKb(file.size);
                                    const ext = (file.name.split('.').pop() || 'FILE').toUpperCase();

                                    return (
                                        <div
                                            key={`${file.name}-${idx}`}
                                            className="relative border border-slate-200 rounded-xl bg-white p-2 flex flex-col"
                                        >
                                            <div className="w-full h-24 rounded-lg overflow-hidden bg-slate-50 border border-slate-200 flex items-center justify-center mb-2">
                                                {url ? (
                                                    <img
                                                        src={url}
                                                        alt={file.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex flex-col items-center justify-center text-center p-2">
                                                        <FileText className="w-7 h-7 text-red-700 mb-1" />
                                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white">
                                                            {ext}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                            <p className="text-xs font-semibold text-slate-900 truncate" title={file.name}>
                                                {file.name}
                                            </p>
                                            <span className="text-[11px] text-slate-600">
                                                {sizeText || 'File siap'}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => removeSelectedFile(idx)}
                                                disabled={uploading}
                                                aria-label={`Hapus file ${file.name}`}
                                                title="Hapus file ini"
                                                className="absolute top-1.5 right-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center bg-red-600 hover:bg-red-700 text-white rounded-full shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 cursor-pointer disabled:opacity-50"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-4 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={uploading || isCompressing}
                            className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors cursor-pointer disabled:opacity-50"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={uploading || isCompressing || selectedFiles.length === 0}
                            className="w-full sm:w-auto min-h-[44px] px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isCompressing
                                ? 'Memproses Foto...'
                                : uploading
                                  ? 'Mengunggah Nota...'
                                  : 'Simpan Nota'}
                        </button>
                    </div>
                </form>
            </div>
        </Modal>
    );
}
