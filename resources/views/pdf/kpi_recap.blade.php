<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap KPI - {{ $periodLabel }}</title>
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
        }
        .header-bar p {
            margin: 0;
            font-size: 9.5px;
            color: #dbeafe;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        th {
            background-color: #1d4ed8;
            color: #ffffff;
            padding: 7px 6px;
            border: 1px solid #1e40af;
            font-size: 9px;
            text-align: left;
        }
        td {
            padding: 6px;
            border: 1px solid #cbd5e1;
            font-size: 9px;
            vertical-align: top;
        }
        tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .font-bold { font-weight: bold; }
        .summary-row td {
            background-color: #eff6ff !important;
            border-top: 2px solid #1d4ed8;
            font-weight: bold;
            color: #1e3a8a;
        }
    </style>
</head>
<body>
    <div class="header-bar">
        <h1>REKAP PENILAIAN KPI KARYAWAN</h1>
        <p>Periode: {{ $periodLabel }} | Divisi: {{ $divisionFilter }} | Total Data: {{ $assessments->count() }}</p>
    </div>

    <table>
        <thead>
            <tr>
                <th class="text-center" style="width: 4%;">No</th>
                <th style="width: 12%;">Periode</th>
                <th style="width: 14%;">Divisi</th>
                <th style="width: 19%;">Jabatan</th>
                <th style="width: 17%;">Nama Karyawan</th>
                <th class="text-right" style="width: 9%;">Total Score</th>
                <th class="text-center" style="width: 11%;">Predikat</th>
                <th class="text-center" style="width: 7%;">Status</th>
                <th style="width: 7%;">Penilai</th>
            </tr>
        </thead>
        <tbody>
            @forelse($assessments as $idx => $a)
                <tr>
                    <td class="text-center">{{ $idx + 1 }}</td>
                    <td>{{ \App\Support\KpiTemplateDefaults::monthName((int) $a->month) }} {{ $a->year }}</td>
                    <td class="font-bold">{{ $a->division }}</td>
                    <td>{{ $a->position_name }}</td>
                    <td class="font-bold">{{ $a->employee_name }}</td>
                    <td class="text-right font-bold">{{ number_format((float) $a->total_score, 2, ',', '.') }}%</td>
                    <td class="text-center">{{ $a->grade ?? 'Belum Dinilai' }}</td>
                    <td class="text-center">{{ $a->status === 'final' ? 'Final' : 'Draft' }}</td>
                    <td>{{ $a->evaluator->name ?? '-' }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" class="text-center" style="padding: 18px; color: #64748b;">
                        Belum ada data penilaian KPI untuk periode dan filter yang dipilih.
                    </td>
                </tr>
            @endforelse
            @if($assessments->count() > 0)
                <tr class="summary-row">
                    <td colspan="5" class="text-right">RATA-RATA TOTAL SCORE KPI</td>
                    <td class="text-right">{{ number_format((float) $avgScore, 2, ',', '.') }}%</td>
                    <td colspan="3"></td>
                </tr>
            @endif
        </tbody>
    </table>
</body>
</html>
