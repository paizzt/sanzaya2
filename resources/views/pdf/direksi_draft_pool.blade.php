<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $isPurchase ? 'Draft Purchase' : 'Draft Marketing Support' }} - {{ $companyName }}</title>
    <style>
        @page {
            margin: 1.2cm 1.2cm 1.5cm 1.2cm;
        }
        body {
            font-family: DejaVu Sans, Arial, Helvetica, sans-serif;
            font-size: 8.2px;
            color: #000000;
            background-color: #ffffff;
            margin: 0;
            padding: 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
        }
        .header-logo-cell {
            width: 21%;
            background-color: #ffffff;
            border: 0.75pt solid #94a3b8;
            border-bottom: none;
            padding: 6px 10px;
            text-align: center;
            vertical-align: middle;
        }
        .header-logo-img {
            max-height: 38px;
            max-width: 150px;
            background-color: #ffffff;
            display: inline-block;
        }
        .header-title-cell {
            background-color: #1d4ed8;
            color: #ffffff;
            border-top: 0.75pt solid #94a3b8;
            border-bottom: none;
            border-left: 0.75pt solid #94a3b8;
            border-right: none;
            padding: 9px 12px;
            vertical-align: middle;
        }
        .header-status-cell {
            width: 19%;
            background-color: #1d4ed8;
            border-top: 0.75pt solid #94a3b8;
            border-bottom: none;
            border-left: none;
            border-right: 0.75pt solid #94a3b8;
            padding: 9px 12px;
            text-align: right;
            vertical-align: middle;
        }
        .doc-title {
            font-size: 12px;
            font-weight: bold;
            color: #ffffff;
            margin: 0;
            letter-spacing: 0.25px;
        }
        .doc-subtitle {
            font-size: 7.4px;
            font-weight: normal;
            color: #ffffff;
            margin: 3px 0 0 0;
        }
        .status-badge {
            display: inline-block;
            padding: 3.5px 9px;
            font-size: 7.4px;
            font-weight: bold;
            background-color: #ffffff;
            color: #000000;
            border: 0.75pt solid #94a3b8;
            border-radius: 3px;
            letter-spacing: 0.3px;
        }
        .meta-table td {
            border: 0.75pt solid #94a3b8;
            padding: 4.5px 8px;
            font-size: 8.2px;
        }
        .meta-label {
            background-color: #1d4ed8;
            color: #ffffff;
            font-weight: bold;
            width: 16%;
        }
        .meta-val {
            background-color: #ffffff;
            color: #000000;
            font-weight: bold;
            width: 34%;
        }
        .section-bar {
            background-color: #1d4ed8;
            color: #ffffff;
            border: 0.75pt solid #94a3b8;
            border-bottom: none;
            font-weight: bold;
            font-size: 8.2px;
            padding: 5px 8px;
            margin-top: 10px;
            letter-spacing: 0.2px;
        }
        .data-table th {
            background-color: #1d4ed8;
            color: #ffffff;
            border: 0.75pt solid #94a3b8;
            padding: 4px 5px;
            font-size: 7.2px;
            font-weight: bold;
            text-transform: uppercase;
            text-align: center;
        }
        .data-table td {
            background-color: #ffffff;
            border: 0.75pt solid #94a3b8;
            padding: 3.8px 5px;
            font-size: 7.8px;
            color: #000000;
            vertical-align: top;
        }
        .subtotal-row td {
            background-color: #1d4ed8 !important;
            color: #ffffff;
            font-weight: bold;
            font-size: 8px;
            border: 0.75pt solid #94a3b8;
            padding: 4.5px 6px;
        }
        .subtotal-sub td {
            background-color: #ffffff !important;
            color: #000000;
            font-weight: bold;
            font-size: 7.5px;
            border: 0.75pt solid #94a3b8;
            padding: 3.5px 6px;
        }
        .recap-box {
            margin-top: 12px;
            page-break-inside: avoid;
        }
        .recap-header {
            background-color: #1d4ed8;
            color: #ffffff;
            border: 0.75pt solid #94a3b8;
            border-bottom: none;
            font-weight: bold;
            font-size: 8.5px;
            padding: 5px 8px;
            letter-spacing: 0.2px;
        }
        .recap-table td {
            border: 0.75pt solid #94a3b8;
            padding: 5px 8px;
            font-size: 8.5px;
            color: #000000;
        }
        .recap-label {
            font-weight: bold;
            background-color: #ffffff;
            width: 72%;
        }
        .recap-val {
            text-align: right;
            font-weight: bold;
            background-color: #ffffff;
            width: 28%;
            white-space: nowrap;
        }
        .recap-grand td {
            background-color: #1d4ed8;
            color: #ffffff;
            font-size: 9.2px;
            border: 0.75pt solid #94a3b8;
        }
        .sign-table {
            margin-top: 16px;
            page-break-inside: avoid;
        }
        .sign-table th {
            background-color: #1d4ed8;
            color: #ffffff;
            border: 0.75pt solid #94a3b8;
            padding: 5px;
            font-size: 8px;
            text-align: center;
        }
        .sign-table td {
            background-color: #ffffff;
            border: 0.75pt solid #94a3b8;
            padding: 8px 6px;
            text-align: center;
            vertical-align: middle;
        }
        .tag-submitted {
            display: inline-block;
            background-color: #1d4ed8;
            color: #ffffff;
            font-weight: bold;
            font-size: 6.3px;
            padding: 1.5px 5px;
            border-radius: 2px;
        }
        .tag-draft {
            display: inline-block;
            background-color: #ffffff;
            color: #475569;
            font-weight: bold;
            font-size: 6.3px;
            padding: 1.5px 4px;
        }
        .sub-meta {
            color: #475569;
            font-size: 6.8px;
            display: block;
            margin-top: 1px;
        }
        .text-right { text-align: right !important; white-space: nowrap; }
        .text-center { text-align: center !important; }
        .muted { color: #475569; font-style: italic; }
        .footer-note {
            margin-top: 10px;
            font-size: 7px;
            color: #475569;
            text-align: right;
        }
    </style>
</head>
<body>
@php
    $fmtRp = function ($val) {
        $rounded = round((float) $val, 2);
        $abs = abs($rounded);
        $decimals = ($abs - floor($abs)) > 0.0001 ? 2 : 0;
        return ($rounded < 0 ? '-Rp ' : 'Rp ') . number_format($abs, $decimals, ',', '.');
    };
    $fmtQty = function ($val) {
        $num = (float) $val;
        if (abs($num - round($num)) < 0.001) {
            return number_format($num, 0, ',', '.');
        }
        return rtrim(rtrim(number_format($num, 2, ',', '.'), '0'), ',');
    };
    $fmtDate = function ($str) {
        if (empty($str) || $str === 'undated') return '-';
        try {
            return \Carbon\Carbon::parse($str)->locale('id')->translatedFormat('d M Y');
        } catch (\Throwable $e) {
            return (string) $str;
        }
    };

    $docHeading = $isPurchase
        ? 'DRAFT PENGAJUAN PURCHASE | ' . strtoupper((string) $companyName)
        : 'DRAFT PENGAJUAN MARKETING SUPPORT | ' . strtoupper((string) $companyName);
    $docSub = $isPurchase
        ? 'TRADING CASH / HUTANG PENYEDIA / HUTANG EKSPEDISI / PABRIKAN'
        : 'PENGAJUAN CN (RENCANA PENGELUARAN PELATIHAN PENGEMBANGAN)';

    $dateLabel = $selectedDate === null
        ? 'Semua Tanggal'
        : ($selectedDate === 'undated' ? 'Tanpa Tanggal' : $fmtDate($selectedDate));

    $statusText = $statusFilter === 'submitted'
        ? 'TERKIRIM'
        : ($statusFilter === 'all' ? 'SEMUA' : 'DRAFT');

    $creatorsLabel = !empty($creators) ? implode(', ', $creators) : $printedBy;
    $showRowDraftDate = $selectedDate === null;
@endphp

    <table class="header-table">
        <tr>
            @if(!empty($logoSrc))
            <td class="header-logo-cell">
                <img src="{{ $logoSrc }}" alt="Logo" class="header-logo-img">
            </td>
            @endif
            <td class="header-title-cell">
                <div class="doc-title">{{ $docHeading }}</div>
                <div class="doc-subtitle">{{ $docSub }}</div>
            </td>
            <td class="header-status-cell">
                <span class="status-badge">{{ $statusText }}</span>
            </td>
        </tr>
    </table>

    <table class="meta-table">
        <tr>
            <td class="meta-label">TANGGAL DAFTAR</td>
            <td class="meta-val">{{ $dateLabel }}</td>
            <td class="meta-label">TOTAL ITEM</td>
            <td class="meta-val">{{ $totals['total_count'] }} item ({{ $totals['draft_count'] }} Draft, {{ $totals['submitted_count'] }} Terkirim)</td>
        </tr>
        <tr>
            <td class="meta-label">PENGINPUT</td>
            <td class="meta-val">{{ $creatorsLabel }}</td>
            <td class="meta-label">GRAND TOTAL</td>
            <td class="meta-val">{{ $fmtRp($totals['grand_total']) }}</td>
        </tr>
    </table>

    @if($totals['total_count'] === 0)
        <div class="section-bar">DAFTAR ITEM</div>
        <table class="data-table">
            <tr>
                <td class="text-center muted" style="padding: 16px;">Tidak ada data draft untuk filter ini.</td>
            </tr>
        </table>
    @endif

    @if($isPurchase && count($tcItems) > 0)
        <div class="section-bar">01 &nbsp; RENCANA PENGELUARAN PEMBAYARAN TRADING CASH ({{ count($tcItems) }} ITEM)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 4%;">NO.</th>
                    <th style="width: 10%;">TGL PENGAJUAN</th>
                    <th style="width: 17%;">NAMA OUTLET</th>
                    <th style="width: 24%;">NAMA PRODUK</th>
                    <th style="width: 6%;">QTY</th>
                    <th style="width: 8%;">SATUAN</th>
                    <th style="width: 12%;">PENYEDIA</th>
                    <th style="width: 12%;">TOTAL (RP)</th>
                    <th style="width: 7%;">STATUS</th>
                </tr>
            </thead>
            <tbody>
                @foreach($tcItems as $idx => $row)
                    @php $p = $row['payload'] ?? []; @endphp
                    <tr>
                        <td class="text-center">{{ $idx + 1 }}</td>
                        <td class="text-center">
                            {{ $fmtDate($p['tanggal_pengajuan'] ?? ($row['draft_date'] ?? null)) }}
                            @if($showRowDraftDate && !empty($row['draft_date']))
                                <span class="sub-meta">Daftar: {{ $fmtDate($row['draft_date']) }}</span>
                            @endif
                        </td>
                        <td>{{ $p['nama_outlet'] ?: '-' }}</td>
                        <td>{{ $p['nama_produk'] ?: '-' }}</td>
                        <td class="text-center">{{ $fmtQty($p['qty'] ?? 0) }}</td>
                        <td class="text-center">{{ $p['satuan'] ?: '-' }}</td>
                        <td>{{ $p['penyedia'] ?: '-' }}</td>
                        <td class="text-right" style="font-weight: bold;">{{ $fmtRp($p['total_pengajuan'] ?? 0) }}</td>
                        <td class="text-center">
                            @if(($row['status'] ?? 'draft') === 'submitted')
                                <span class="tag-submitted">TERKIRIM</span>
                            @else
                                <span class="tag-draft">DRAFT</span>
                            @endif
                        </td>
                    </tr>
                @endforeach
                <tr class="subtotal-row">
                    <td colspan="7" class="text-right">TOTAL TRADING CASH</td>
                    <td class="text-right">{{ $fmtRp($totals['trading_cash']) }}</td>
                    <td class="text-center">{{ count($tcItems) }} item</td>
                </tr>
            </tbody>
        </table>
    @endif

    @if($isPurchase && count($sdItems) > 0)
        <div class="section-bar">02 &nbsp; PEMBAYARAN HUTANG PENYEDIA ({{ count($sdItems) }} ITEM)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 4%;">NO.</th>
                    <th style="width: 30%;">NAMA PENYEDIA</th>
                    <th style="width: 16%;">TOTAL HUTANG (RP)</th>
                    <th style="width: 16%;">RENCANA REALISASI (RP)</th>
                    <th style="width: 26%;">KETERANGAN</th>
                    <th style="width: 8%;">STATUS</th>
                </tr>
            </thead>
            <tbody>
                @foreach($sdItems as $idx => $row)
                    @php $p = $row['payload'] ?? []; @endphp
                    <tr>
                        <td class="text-center">{{ $idx + 1 }}</td>
                        <td>
                            {{ $p['nama_penyedia'] ?: '-' }}
                            @if($showRowDraftDate && !empty($row['draft_date']))
                                <span class="sub-meta">Daftar: {{ $fmtDate($row['draft_date']) }}</span>
                            @endif
                        </td>
                        <td class="text-right">{{ $fmtRp($p['total_hutang'] ?? 0) }}</td>
                        <td class="text-right" style="font-weight: bold;">{{ $fmtRp($p['rencana_realisasi'] ?? 0) }}</td>
                        <td>{{ $p['keterangan'] ?: '-' }}</td>
                        <td class="text-center">
                            @if(($row['status'] ?? 'draft') === 'submitted')
                                <span class="tag-submitted">TERKIRIM</span>
                            @else
                                <span class="tag-draft">DRAFT</span>
                            @endif
                        </td>
                    </tr>
                @endforeach
                <tr class="subtotal-sub">
                    <td colspan="2" class="text-right">TOTAL HUTANG PENYEDIA</td>
                    <td class="text-right">{{ $fmtRp($totals['supplier_debt']) }}</td>
                    <td colspan="3"></td>
                </tr>
                <tr class="subtotal-row">
                    <td colspan="3" class="text-right">TOTAL RENCANA REALISASI HUTANG PENYEDIA</td>
                    <td class="text-right">{{ $fmtRp($totals['supplier_realization']) }}</td>
                    <td colspan="2" class="text-center">{{ count($sdItems) }} item</td>
                </tr>
            </tbody>
        </table>
    @endif

    @if($isPurchase && count($edItems) > 0)
        <div class="section-bar">03 &nbsp; PEMBAYARAN HUTANG EKSPEDISI ({{ count($edItems) }} ITEM)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 5%;">NO.</th>
                    <th style="width: 63%;">NAMA EKSPEDISI</th>
                    <th style="width: 22%;">TOTAL HUTANG (RP)</th>
                    <th style="width: 10%;">STATUS</th>
                </tr>
            </thead>
            <tbody>
                @foreach($edItems as $idx => $row)
                    @php $p = $row['payload'] ?? []; @endphp
                    <tr>
                        <td class="text-center">{{ $idx + 1 }}</td>
                        <td>
                            {{ $p['nama_ekspedisi'] ?: '-' }}
                            @if($showRowDraftDate && !empty($row['draft_date']))
                                <span class="sub-meta">Daftar: {{ $fmtDate($row['draft_date']) }}</span>
                            @endif
                        </td>
                        <td class="text-right" style="font-weight: bold;">{{ $fmtRp($p['total_hutang'] ?? 0) }}</td>
                        <td class="text-center">
                            @if(($row['status'] ?? 'draft') === 'submitted')
                                <span class="tag-submitted">TERKIRIM</span>
                            @else
                                <span class="tag-draft">DRAFT</span>
                            @endif
                        </td>
                    </tr>
                @endforeach
                <tr class="subtotal-row">
                    <td colspan="2" class="text-right">TOTAL HUTANG EKSPEDISI</td>
                    <td class="text-right">{{ $fmtRp($totals['expedition_debt']) }}</td>
                    <td class="text-center">{{ count($edItems) }} item</td>
                </tr>
            </tbody>
        </table>
    @endif

    @if($isPurchase && !empty($pabItems) && count($pabItems) > 0)
        <div class="section-bar">06 &nbsp; RENCANA PENGELUARAN PEMBAYARAN PABRIKAN ({{ count($pabItems) }} ITEM)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 5%;">NO.</th>
                    <th style="width: 30%;">PENYEDIA / PABRIKAN</th>
                    <th style="width: 16%;">DP (RP)</th>
                    <th style="width: 16%;">PELUNASAN (RP)</th>
                    <th style="width: 25%;">KETERANGAN</th>
                    <th style="width: 8%;">STATUS</th>
                </tr>
            </thead>
            <tbody>
                @foreach($pabItems as $idx => $row)
                    @php $p = $row['payload'] ?? []; @endphp
                    <tr>
                        <td class="text-center">{{ $idx + 1 }}</td>
                        <td>
                            {{ $p['penyedia'] ?: '-' }}
                            @if($showRowDraftDate && !empty($row['draft_date']))
                                <span class="sub-meta">Daftar: {{ $fmtDate($row['draft_date']) }}</span>
                            @endif
                        </td>
                        <td class="text-right" style="font-weight: bold;">{{ $fmtRp($p['dp'] ?? 0) }}</td>
                        <td class="text-right" style="font-weight: bold;">{{ $fmtRp($p['pelunasan'] ?? 0) }}</td>
                        <td>{{ $p['keterangan'] ?: '-' }}</td>
                        <td class="text-center">
                            @if(($row['status'] ?? 'draft') === 'submitted')
                                <span class="tag-submitted">TERKIRIM</span>
                            @else
                                <span class="tag-draft">DRAFT</span>
                            @endif
                        </td>
                    </tr>
                @endforeach
                <tr class="subtotal-sub">
                    <td colspan="2" class="text-right">SUBTOTAL DP / PELUNASAN</td>
                    <td class="text-right">{{ $fmtRp($totals['pabrikan_dp'] ?? 0) }}</td>
                    <td class="text-right">{{ $fmtRp($totals['pabrikan_pelunasan'] ?? 0) }}</td>
                    <td colspan="2"></td>
                </tr>
                <tr class="subtotal-row">
                    <td colspan="4" class="text-right">TOTAL PENGELUARAN PABRIKAN</td>
                    <td class="text-right">{{ $fmtRp($totals['pabrikan'] ?? 0) }}</td>
                    <td class="text-center">{{ count($pabItems) }} item</td>
                </tr>
            </tbody>
        </table>
    @endif

    @if(!$isPurchase && count($cnItems) > 0)
        <div class="section-bar">05 &nbsp; PENGAJUAN CN (RENCANA PENGELUARAN PELATIHAN PENGEMBANGAN) ({{ count($cnItems) }} ITEM)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 4%;">NO.</th>
                    <th style="width: 22%;">OUTLET / TUJUAN CN</th>
                    <th style="width: 14%;">NILAI INV (RP)</th>
                    <th style="width: 10%;">TGL BAYAR</th>
                    <th style="width: 14%;">NILAI CN (RP)</th>
                    <th style="width: 7%;">METODE</th>
                    <th style="width: 21%;">KETERANGAN DETAIL</th>
                    <th style="width: 8%;">STATUS</th>
                </tr>
            </thead>
            <tbody>
                @foreach($cnItems as $idx => $row)
                    @php $p = $row['payload'] ?? []; @endphp
                    <tr>
                        <td class="text-center">{{ $idx + 1 }}</td>
                        <td>
                            {{ $p['nama_tujuan'] ?: '-' }}
                            @if($showRowDraftDate && !empty($row['draft_date']))
                                <span class="sub-meta">Daftar: {{ $fmtDate($row['draft_date']) }}</span>
                            @endif
                        </td>
                        <td class="text-right">{{ $fmtRp($p['nilai_inv'] ?? 0) }}</td>
                        <td class="text-center">{{ $fmtDate($p['tanggal_bayar'] ?? ($row['draft_date'] ?? null)) }}</td>
                        <td class="text-right" style="font-weight: bold;">{{ $fmtRp($p['nilai_cn'] ?? 0) }}</td>
                        <td class="text-center">{{ ($p['metode_bayar'] ?? 'TF') === 'CASH' ? 'CASH' : 'TF' }}</td>
                        <td>{{ $p['keterangan'] ?: '-' }}</td>
                        <td class="text-center">
                            @if(($row['status'] ?? 'draft') === 'submitted')
                                <span class="tag-submitted">TERKIRIM</span>
                            @else
                                <span class="tag-draft">DRAFT</span>
                            @endif
                        </td>
                    </tr>
                @endforeach
                <tr class="subtotal-sub">
                    <td colspan="2" class="text-right">TOTAL NILAI INV</td>
                    <td class="text-right">{{ $fmtRp($totals['cn_invoice']) }}</td>
                    <td colspan="5"></td>
                </tr>
                <tr class="subtotal-row">
                    <td colspan="4" class="text-right">TOTAL PENGAJUAN CN</td>
                    <td class="text-right">{{ $fmtRp($totals['cn']) }}</td>
                    <td colspan="3" class="text-center">{{ count($cnItems) }} item</td>
                </tr>
            </tbody>
        </table>
    @endif

    @if($totals['total_count'] > 0)
        <div class="recap-box">
            <div class="recap-header">REKAPITULASI {{ $isPurchase ? 'DRAFT PURCHASE' : 'DRAFT MARKETING SUPPORT' }}</div>
            <table class="recap-table">
                @if($isPurchase && count($tcItems) > 0)
                <tr>
                    <td class="recap-label">01. Total Trading Cash ({{ count($tcItems) }} item)</td>
                    <td class="recap-val">{{ $fmtRp($totals['trading_cash']) }}</td>
                </tr>
                @endif
                @if($isPurchase && count($sdItems) > 0)
                <tr>
                    <td class="recap-label">02. Total Rencana Realisasi Hutang Penyedia ({{ count($sdItems) }} item, Total Hutang: {{ $fmtRp($totals['supplier_debt']) }})</td>
                    <td class="recap-val">{{ $fmtRp($totals['supplier_realization']) }}</td>
                </tr>
                @endif
                @if($isPurchase && count($edItems) > 0)
                <tr>
                    <td class="recap-label">03. Total Hutang Ekspedisi ({{ count($edItems) }} item)</td>
                    <td class="recap-val">{{ $fmtRp($totals['expedition_debt']) }}</td>
                </tr>
                @endif
                @if($isPurchase && !empty($pabItems) && count($pabItems) > 0)
                <tr>
                    <td class="recap-label">06. Total Pengeluaran Pabrikan ({{ count($pabItems) }} item, DP: {{ $fmtRp($totals['pabrikan_dp'] ?? 0) }}, Pelunasan: {{ $fmtRp($totals['pabrikan_pelunasan'] ?? 0) }})</td>
                    <td class="recap-val">{{ $fmtRp($totals['pabrikan'] ?? 0) }}</td>
                </tr>
                @endif
                @if(!$isPurchase && count($cnItems) > 0)
                <tr>
                    <td class="recap-label">05. Total Pengajuan CN ({{ count($cnItems) }} item, Total INV: {{ $fmtRp($totals['cn_invoice']) }})</td>
                    <td class="recap-val">{{ $fmtRp($totals['cn']) }}</td>
                </tr>
                @endif
                <tr class="recap-grand">
                    <td style="font-weight: bold;">GRAND TOTAL {{ $isPurchase ? 'PURCHASE' : 'MARKETING SUPPORT' }}</td>
                    <td class="text-right" style="font-weight: bold;">{{ $fmtRp($totals['grand_total']) }}</td>
                </tr>
            </table>
        </div>

        <table class="sign-table">
            <thead>
                <tr>
                    <th style="width: 50%;">DISUSUN OLEH ({{ $isPurchase ? 'PURCHASE' : 'MARKETING SUPPORT' }})</th>
                    <th style="width: 50%;">DIPERIKSA OLEH (FINANCE)</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td style="height: 54px; vertical-align: bottom;">
                        <strong>{{ $creatorsLabel }}</strong>
                    </td>
                    <td style="height: 54px; vertical-align: bottom;">
                        <strong>______________________________</strong>
                    </td>
                </tr>
            </tbody>
        </table>
    @endif

    <div class="footer-note">
        Dicetak oleh {{ $printedBy }} pada {{ $printedAt->locale('id')->translatedFormat('d M Y H:i') }} WITA
    </div>
</body>
</html>
