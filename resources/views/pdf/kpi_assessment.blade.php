<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Lembar KPI - {{ $assessment->employee_name }}</title>
    <style>
        @page { margin: 14mm 14mm; }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9.5px;
            color: #111827;
            margin: 0;
            padding: 0;
        }
        .header-bar {
            background-color: #1d4ed8;
            color: #ffffff;
            padding: 12px 16px;
            margin-bottom: 12px;
        }
        .header-bar h1 {
            margin: 0 0 3px 0;
            font-size: 14px;
            letter-spacing: 0.4px;
        }
        .header-bar p {
            margin: 0;
            font-size: 9.5px;
            color: #dbeafe;
        }
        .meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 12px;
        }
        .meta-table td {
            padding: 4px 8px;
            border: 1px solid #cbd5e1;
            font-size: 9.5px;
        }
        .meta-label {
            background-color: #f1f5f9;
            font-weight: bold;
            width: 14%;
            color: #334155;
        }
        .meta-val {
            width: 36%;
            color: #0f172a;
        }
        table.kpi {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
        }
        table.kpi th {
            background-color: #1d4ed8;
            color: #ffffff;
            padding: 7px 6px;
            border: 1px solid #1e40af;
            font-size: 8.8px;
            text-align: center;
            vertical-align: middle;
        }
        table.kpi td {
            padding: 6px;
            border: 1px solid #cbd5e1;
            vertical-align: top;
            word-wrap: break-word;
            font-size: 8.8px;
            line-height: 1.35;
        }
        table.kpi tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .font-bold { font-weight: bold; }
        .total-row td {
            background-color: #eff6ff !important;
            border-top: 2px solid #1d4ed8;
            font-weight: bold;
            font-size: 9.5px;
            color: #1e3a8a;
        }
        .notes-box {
            margin-top: 10px;
            padding: 8px 10px;
            border: 1px solid #cbd5e1;
            background-color: #f8fafc;
        }
        .sign-table {
            width: 100%;
            margin-top: 22px;
            border-collapse: collapse;
        }
        .sign-table td {
            width: 33.33%;
            text-align: center;
            vertical-align: top;
            padding: 4px 10px;
        }
        .sign-space {
            height: 46px;
        }
        .sign-line {
            border-top: 1px solid #334155;
            width: 70%;
            margin: 0 auto 4px auto;
        }
        .badge {
            display: inline-block;
            padding: 2px 8px;
            font-weight: bold;
            font-size: 8.5px;
            color: #ffffff;
            background-color: #1d4ed8;
        }
        .badge-green { background-color: #15803d; }
        .badge-blue { background-color: #1d4ed8; }
        .badge-amber { background-color: #b45309; }
        .badge-red { background-color: #b91c1c; }
        .badge-gray { background-color: #475569; }
    </style>
</head>
<body>
    @php
        $formatVal = function ($val, $unitType, $label = null) {
            if ($label !== null && $label !== '') {
                return $label;
            }
            if ($val === null) {
                return '-';
            }
            $num = (float) $val;
            if ($unitType === 'currency') {
                return 'Rp ' . number_format($num, 0, ',', '.');
            }
            if ($unitType === 'percent') {
                $str = fmod($num, 1.0) == 0.0 ? number_format($num, 0, ',', '.') : number_format($num, 1, ',', '.');
                return $str . '%';
            }
            return fmod($num, 1.0) == 0.0 ? number_format($num, 0, ',', '.') : number_format($num, 2, ',', '.');
        };

        $gradeBadgeClass = match ($assessment->grade) {
            'Sangat Baik' => 'badge-green',
            'Baik' => 'badge-blue',
            'Cukup' => 'badge-amber',
            'Perlu Perbaikan' => 'badge-red',
            default => 'badge-gray',
        };
    @endphp

    <div class="header-bar">
        <h1>KEY PERFORMANCE INDICATORS (KPI) - {{ strtoupper($assessment->position_name) }}</h1>
        <p>Divisi: {{ strtoupper($assessment->division) }} | Periode: {{ strtoupper($monthName) }} {{ $assessment->year }}</p>
    </div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">Nama Karyawan</td>
            <td class="meta-val font-bold">{{ $assessment->employee_name }}</td>
            <td class="meta-label">Periode Penilaian</td>
            <td class="meta-val">{{ $monthName }} {{ $assessment->year }}</td>
        </tr>
        <tr>
            <td class="meta-label">Divisi / Jabatan</td>
            <td class="meta-val">{{ $assessment->division }} / {{ $assessment->position_name }}</td>
            <td class="meta-label">Predikat & Status</td>
            <td class="meta-val">
                <span class="badge {{ $gradeBadgeClass }}">{{ $assessment->grade ?? 'Belum Dinilai' }}</span>
                &nbsp;({{ $assessment->status === 'final' ? 'Final' : 'Draft' }})
            </td>
        </tr>
    </table>

    <table class="kpi">
        <thead>
            <tr>
                <th style="width: 4%;">No.</th>
                <th style="width: 19%;">Key Performance Indicators</th>
                <th style="width: 24%;">Definisi</th>
                <th style="width: 6%;">Bobot</th>
                <th style="width: 10%;">Target Per Bulan</th>
                <th style="width: 10%;">Realisasi Per Bulan</th>
                <th style="width: 14%;">Formula</th>
                <th style="width: 6%;">Score</th>
                <th style="width: 7%;">Total Score</th>
            </tr>
        </thead>
        <tbody>
            @foreach($assessment->items as $idx => $item)
                <tr>
                    <td class="text-center">{{ $idx + 1 }}</td>
                    <td class="font-bold">{{ $item->indicator }}</td>
                    <td>{{ $item->definition ?: '-' }}</td>
                    <td class="text-center">{{ number_format((float) $item->weight, 0, ',', '.') }}%</td>
                    <td class="text-right">{{ $formatVal($item->target_value, $item->unit_type, $item->target_label) }}</td>
                    <td class="text-right font-bold">{{ $formatVal($item->realization_value, $item->unit_type, null) }}</td>
                    <td>{!! nl2br(e($item->formula_text ?: '-')) !!}</td>
                    <td class="text-right">{{ number_format((float) $item->score, 1, ',', '.') }}%</td>
                    <td class="text-right font-bold">{{ number_format((float) $item->weighted_score, 2, ',', '.') }}%</td>
                </tr>
            @endforeach
            <tr class="total-row">
                <td colspan="3" class="text-right">TOTAL</td>
                <td class="text-center">{{ number_format((float) $assessment->total_weight, 0, ',', '.') }}%</td>
                <td colspan="4" class="text-right">TOTAL SCORE KPI</td>
                <td class="text-right">{{ number_format((float) $assessment->total_score, 2, ',', '.') }}%</td>
            </tr>
        </tbody>
    </table>

    @if(!empty($assessment->notes))
        <div class="notes-box">
            <strong>Catatan Evaluasi:</strong><br>
            {!! nl2br(e($assessment->notes)) !!}
        </div>
    @endif

    <table class="sign-table">
        <tr>
            <td>
                <div>Karyawan Dinilai</div>
                <div class="sign-space"></div>
                <div class="sign-line"></div>
                <div class="font-bold">{{ $assessment->employee_name }}</div>
            </td>
            <td>
                <div>Penilai / Atasan</div>
                <div class="sign-space"></div>
                <div class="sign-line"></div>
                <div class="font-bold">{{ $assessment->evaluator->name ?? 'Manajemen / HR' }}</div>
            </td>
            <td>
                <div>Mengetahui, Direksi / HR</div>
                <div class="sign-space"></div>
                <div class="sign-line"></div>
                <div class="font-bold">Pimpinan</div>
            </td>
        </tr>
    </table>
</body>
</html>
