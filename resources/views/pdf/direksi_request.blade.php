<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Pengajuan Kebutuhan Anggaran - {{ $direksi->reference_number }}</title>
    <style>
        @page {
            margin: 1.2cm 1.2cm 1.5cm 1.2cm;
        }
        body {
            font-family: DejaVu Sans, Arial, Helvetica, sans-serif;
            font-size: 8.5px;
            color: #0f172a;
            margin: 0;
            padding: 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        .doc-banner {
            background-color: #0f172a;
            color: #ffffff;
            padding: 9px 12px;
        }
        .doc-title {
            font-size: 13px;
            font-weight: bold;
            margin: 0;
            letter-spacing: 0.3px;
        }
        .doc-subtitle {
            font-size: 8px;
            color: #cbd5e1;
            margin: 2px 0 0 0;
        }
        .meta-table td {
            border: 1px solid #cbd5e1;
            padding: 4.5px 8px;
            font-size: 8.5px;
        }
        .meta-label {
            background-color: #f1f5f9;
            color: #334155;
            font-weight: bold;
            width: 16%;
        }
        .meta-val {
            background-color: #ffffff;
            color: #0f172a;
            font-weight: bold;
            width: 34%;
        }
        .section-bar {
            background-color: #1e293b;
            color: #ffffff;
            font-weight: bold;
            font-size: 8.5px;
            padding: 5px 8px;
            margin-top: 10px;
            letter-spacing: 0.2px;
        }
        .data-table th {
            background-color: #e2e8f0;
            color: #0f172a;
            border: 1px solid #94a3b8;
            padding: 4.5px 5px;
            font-size: 7.5px;
            font-weight: bold;
            text-transform: uppercase;
            text-align: center;
        }
        .data-table td {
            border: 1px solid #cbd5e1;
            padding: 4px 5px;
            font-size: 8px;
            vertical-align: top;
        }
        .data-table tbody tr:nth-child(even) td {
            background-color: #f8fafc;
        }
        .subcat-row td {
            background-color: #f1f5f9 !important;
            color: #0f172a;
            font-weight: bold;
            font-size: 8px;
            padding: 4.5px 6px;
            text-align: left;
            border: 1px solid #94a3b8;
        }
        .subtotal-row td {
            background-color: #e2e8f0 !important;
            color: #0f172a;
            font-weight: bold;
            font-size: 8.5px;
            border: 1px solid #64748b;
            padding: 5px 6px;
        }
        .recap-box {
            margin-top: 12px;
            page-break-inside: avoid;
        }
        .recap-header {
            background-color: #0f172a;
            color: #ffffff;
            font-weight: bold;
            font-size: 9px;
            padding: 6px 8px;
            text-align: center;
        }
        .recap-table td {
            border: 1px solid #94a3b8;
            padding: 5.5px 8px;
            font-size: 9px;
        }
        .recap-label {
            text-align: right;
            font-weight: bold;
            color: #1e293b;
            background-color: #f8fafc;
            width: 72%;
        }
        .recap-val {
            text-align: right;
            font-weight: bold;
            width: 28%;
            white-space: nowrap;
        }
        .recap-grand td {
            background-color: #e2e8f0;
            font-size: 9.5px;
            border-top: 1.5px solid #0f172a;
            border-bottom: 1.5px solid #0f172a;
        }
        .sign-table {
            margin-top: 16px;
            page-break-inside: avoid;
        }
        .sign-table th {
            background-color: #f1f5f9;
            border: 1px solid #94a3b8;
            padding: 5px;
            font-size: 8px;
            text-align: center;
        }
        .sign-table td {
            border: 1px solid #94a3b8;
            padding: 8px 6px;
            text-align: center;
            vertical-align: middle;
        }
        .text-right { text-align: right !important; white-space: nowrap; }
        .text-center { text-align: center !important; }
        .muted { color: #64748b; font-style: italic; }
        .status-badge {
            display: inline-block;
            padding: 2px 7px;
            font-size: 7.5px;
            font-weight: bold;
            color: #ffffff;
            border-radius: 3px;
        }
        .footer {
            position: fixed;
            bottom: -1.1cm;
            left: 0;
            right: 0;
            border-top: 1px solid #cbd5e1;
            padding-top: 4px;
            font-size: 7.5px;
            color: #475569;
        }
        .page-num:after {
            content: "Halaman " counter(page);
        }
    </style>
</head>
<body>
    @php
        $fmtRp = fn ($n) => ($n < 0 ? '-Rp ' : 'Rp ') . number_format(abs((float) $n), 0, ',', '.');
        $fmtDate = fn ($d) => $d ? \Carbon\Carbon::parse($d)->locale('id')->translatedFormat('d M Y') : '-';
        $statusMap = [
            'pending' => ['MENUNGGU PERSETUJUAN', '#b45309'],
            'revision' => ['PERLU REVISI', '#b45309'],
            'approved' => ['DISETUJUI DIREKSI', '#047857'],
            'rejected' => ['DITOLAK', '#b91c1c'],
        ];
        [$statusLabel, $statusColor] = $statusMap[$direksi->status] ?? ['MENUNGGU', '#475569'];
        $tradingCash = is_array($direksi->trading_cash_items) ? $direksi->trading_cash_items : [];
        $supplierDebts = is_array($direksi->supplier_debt_items) ? $direksi->supplier_debt_items : [];
        $expeditionDebts = is_array($direksi->expedition_debt_items) ? $direksi->expedition_debt_items : [];
        $operationalGroups = is_array($direksi->operational_groups) ? $direksi->operational_groups : [];
    @endphp

    <div class="footer">
        <table>
            <tr>
                <td>{{ $direksi->company_name }} | {{ $direksi->reference_number }}</td>
                <td class="text-right"><span class="page-num"></span></td>
            </tr>
        </table>
    </div>

    <div class="doc-banner">
        <table>
            <tr>
                <td style="width: 78%; vertical-align: middle;">
                    <p class="doc-title">PENGAJUAN KEBUTUHAN ANGGARAN | {{ strtoupper($direksi->company_name) }}</p>
                    <p class="doc-subtitle">TRADING CASH / HUTANG PENYEDIA / EKSPEDISI / OPERASIONAL</p>
                </td>
                <td style="width: 22%; text-align: right; vertical-align: middle;">
                    <span class="status-badge" style="background-color: {{ $statusColor }};">{{ $statusLabel }}</span>
                </td>
            </tr>
        </table>
    </div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">NO. PENGAJUAN</td>
            <td class="meta-val">{{ $direksi->reference_number }}</td>
            <td class="meta-label">TANGGAL ANGGARAN</td>
            <td class="meta-val">{{ $fmtDate($direksi->budget_date) }}</td>
        </tr>
        <tr>
            <td class="meta-label">DIAJUKAN OLEH</td>
            <td class="meta-val">{{ $direksi->requester->name ?? '-' }}{{ $direksi->division?->name ? ' (' . $direksi->division->name . ')' : '' }}</td>
            <td class="meta-label">TANGGAL INPUT</td>
            <td class="meta-val">{{ $direksi->created_at ? $direksi->created_at->locale('id')->translatedFormat('d M Y, H:i') : '-' }}</td>
        </tr>
        @if(!empty($direksi->notes))
            <tr>
                <td class="meta-label">CATATAN PENGAJU</td>
                <td colspan="3" style="background-color: #ffffff; color: #1e293b;">{{ $direksi->notes }}</td>
            </tr>
        @endif
    </table>

    {{-- 01 TRADING CASH --}}
    <div class="section-bar">01 &nbsp; RENCANA PENGELUARAN PEMBAYARAN TRADING CASH</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">NO.</th>
                <th style="width: 10%;">TGL PENGAJUAN</th>
                <th style="width: 13%;">NO PESANAN / KLIKKAN</th>
                <th style="width: 15%;">NAMA OUTLET</th>
                <th style="width: 21%;">NAMA PRODUK</th>
                <th style="width: 6%;">QTY</th>
                <th style="width: 7%;">SATUAN</th>
                <th style="width: 12%;">PENYEDIA</th>
                <th style="width: 12%;">TOTAL PENGAJUAN (Rp)</th>
            </tr>
        </thead>
        <tbody>
            @forelse($tradingCash as $row)
                <tr>
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td class="text-center">{{ $fmtDate($row['tanggal_pengajuan'] ?? null) }}</td>
                    <td>{{ ($row['no_pesanan'] ?? '') !== '' ? $row['no_pesanan'] : '-' }}</td>
                    <td>{{ ($row['nama_outlet'] ?? '') !== '' ? $row['nama_outlet'] : '-' }}</td>
                    <td>{{ ($row['nama_produk'] ?? '') !== '' ? $row['nama_produk'] : '-' }}</td>
                    <td class="text-center">{{ rtrim(rtrim(number_format((float) ($row['qty'] ?? 0), 2, ',', '.'), '0'), ',') }}</td>
                    <td class="text-center">{{ ($row['satuan'] ?? '') !== '' ? $row['satuan'] : '-' }}</td>
                    <td>{{ ($row['penyedia'] ?? '') !== '' ? $row['penyedia'] : '-' }}</td>
                    <td class="text-right">{{ $fmtRp($row['total_pengajuan'] ?? 0) }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" class="text-center muted">Tidak ada item pada seksi Trading Cash.</td>
                </tr>
            @endforelse
            <tr class="subtotal-row">
                <td colspan="8" class="text-right">TOTAL TRADING CASH</td>
                <td class="text-right">{{ $fmtRp($direksi->total_trading_cash) }}</td>
            </tr>
        </tbody>
    </table>

    {{-- 02 HUTANG PENYEDIA --}}
    <div class="section-bar">02 &nbsp; PEMBAYARAN HUTANG PENYEDIA</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">NO.</th>
                <th style="width: 38%;">NAMA PENYEDIA</th>
                <th style="width: 17%;">TOTAL HUTANG (Rp)</th>
                <th style="width: 17%;">RENCANA REALISASI (Rp)</th>
                <th style="width: 24%;">KETERANGAN</th>
            </tr>
        </thead>
        <tbody>
            @forelse($supplierDebts as $row)
                <tr>
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td>{{ ($row['nama_penyedia'] ?? '') !== '' ? $row['nama_penyedia'] : '-' }}</td>
                    <td class="text-right">{{ $fmtRp($row['total_hutang'] ?? 0) }}</td>
                    <td class="text-right">{{ $fmtRp($row['rencana_realisasi'] ?? 0) }}</td>
                    <td>{{ ($row['keterangan'] ?? '') !== '' ? $row['keterangan'] : '-' }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="5" class="text-center muted">Tidak ada item pada seksi Pembayaran Hutang Penyedia.</td>
                </tr>
            @endforelse
            <tr class="subtotal-row">
                <td colspan="2" class="text-right">TOTAL</td>
                <td class="text-right">{{ $fmtRp($direksi->total_supplier_debt) }}</td>
                <td class="text-right">{{ $fmtRp($direksi->total_supplier_realization) }}</td>
                <td></td>
            </tr>
        </tbody>
    </table>

    {{-- 03 HUTANG EKSPEDISI --}}
    <div class="section-bar">03 &nbsp; PEMBAYARAN HUTANG EKSPEDISI</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">NO.</th>
                <th style="width: 72%;">NAMA EKSPEDISI</th>
                <th style="width: 24%;">TOTAL HUTANG (Rp)</th>
            </tr>
        </thead>
        <tbody>
            @forelse($expeditionDebts as $row)
                <tr>
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td>{{ ($row['nama_ekspedisi'] ?? '') !== '' ? $row['nama_ekspedisi'] : '-' }}</td>
                    <td class="text-right">{{ $fmtRp($row['total_hutang'] ?? 0) }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="3" class="text-center muted">Tidak ada item pada seksi Pembayaran Hutang Ekspedisi.</td>
                </tr>
            @endforelse
            <tr class="subtotal-row">
                <td colspan="2" class="text-right">TOTAL HUTANG EKSPEDISI</td>
                <td class="text-right">{{ $fmtRp($direksi->total_expedition_debt) }}</td>
            </tr>
        </tbody>
    </table>

    {{-- 04 KEBUTUHAN OPERASIONAL --}}
    <div class="section-bar">04 &nbsp; KEBUTUHAN OPERASIONAL</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">NO.</th>
                <th style="width: 48%;">KETERANGAN</th>
                <th style="width: 18%;">NOMINAL (Rp)</th>
                <th style="width: 30%;">KETERANGAN TAMBAHAN</th>
            </tr>
        </thead>
        <tbody>
            @forelse($operationalGroups as $group)
                <tr class="subcat-row">
                    <td colspan="4">{{ strtoupper($group['title'] ?? 'OPERASIONAL') }}</td>
                </tr>
                @foreach(($group['items'] ?? []) as $row)
                    <tr>
                        <td class="text-center">{{ $loop->iteration }}</td>
                        <td>{{ ($row['keterangan'] ?? '') !== '' ? $row['keterangan'] : '-' }}</td>
                        <td class="text-right">{{ $fmtRp($row['nominal'] ?? 0) }}</td>
                        <td>{{ ($row['keterangan_tambahan'] ?? '') !== '' ? $row['keterangan_tambahan'] : '-' }}</td>
                    </tr>
                @endforeach
            @empty
                <tr>
                    <td colspan="4" class="text-center muted">Tidak ada item pada seksi Kebutuhan Operasional.</td>
                </tr>
            @endforelse
            <tr class="subtotal-row">
                <td colspan="2" class="text-right">TOTAL KEBUTUHAN OPERASIONAL</td>
                <td class="text-right">{{ $fmtRp($direksi->total_operational) }}</td>
                <td></td>
            </tr>
        </tbody>
    </table>

    {{-- REKAPITULASI KEBUTUHAN DAN SALDO --}}
    <div class="recap-box">
        <div class="recap-header">REKAPITULASI KEBUTUHAN DAN SALDO</div>
        <table class="recap-table">
            <tr>
                <td class="recap-label">SALDO SAAT INI</td>
                <td class="recap-val">{{ $fmtRp($direksi->current_balance) }}</td>
            </tr>
            <tr class="recap-grand">
                <td class="recap-label">GRAND TOTAL KEBUTUHAN ANGGARAN</td>
                <td class="recap-val">{{ $fmtRp($direksi->grand_total) }}</td>
            </tr>
            <tr>
                <td class="recap-label">UPDATE SALDO SETELAH PENGELUARAN</td>
                <td class="recap-val" style="color: {{ $direksi->remaining_balance < 0 ? '#b91c1c' : '#047857' }};">
                    {{ $fmtRp($direksi->remaining_balance) }}{{ $direksi->remaining_balance < 0 ? ' (DEFISIT)' : '' }}
                </td>
            </tr>
        </table>
    </div>

    @if(!empty($direksi->approval_notes))
        <table class="meta-table" style="margin-top: 10px; page-break-inside: avoid;">
            <tr>
                <td class="meta-label">CATATAN DIREKSI</td>
                <td style="background-color: #ffffff; color: #0f172a;">{{ $direksi->approval_notes }}</td>
            </tr>
        </table>
    @endif

    <table class="sign-table">
        <tr>
            <th style="width: 34%;">Diajukan Oleh</th>
            <th style="width: 34%;">Disetujui Oleh (Direksi)</th>
            <th style="width: 32%;">Verifikasi Dokumen</th>
        </tr>
        <tr>
            <td style="height: 62px; vertical-align: bottom;">
                <div style="font-weight: bold;">{{ $direksi->requester->name ?? '-' }}</div>
                <div style="font-size: 7.5px; color: #475569;">{{ $direksi->division->name ?? 'Staf' }}</div>
            </td>
            <td style="height: 62px; vertical-align: bottom;">
                @if($direksi->status === 'approved')
                    <div style="font-size: 7.5px; font-weight: bold; color: #047857; margin-bottom: 12px;">
                        DISETUJUI {{ $direksi->approved_at ? $direksi->approved_at->format('d/m/Y H:i') : '' }}
                    </div>
                    <div style="font-weight: bold;">{{ $direksi->approver->name ?? 'Direksi' }}</div>
                    <div style="font-size: 7.5px; color: #475569;">Direksi / Superadmin</div>
                @elseif($direksi->status === 'rejected')
                    <div style="font-size: 7.5px; font-weight: bold; color: #b91c1c; margin-bottom: 12px;">DITOLAK</div>
                    <div style="font-weight: bold;">{{ $direksi->approver->name ?? 'Direksi' }}</div>
                @else
                    <div style="font-size: 7.5px; color: #64748b;">Menunggu Persetujuan Direksi</div>
                @endif
            </td>
            <td>
                <img src="data:image/svg+xml;base64,{!! $qrCode !!}" width="52" height="52" alt="QR" />
                <div style="font-size: 7px; color: #475569; margin-top: 2px;">{{ $direksi->reference_number }}</div>
            </td>
        </tr>
    </table>
</body>
</html>
