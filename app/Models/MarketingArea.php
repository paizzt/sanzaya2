<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class MarketingArea extends Model
{
    protected $guarded = [];

    public const PROVINCE_AREAS = [
        'SUMATERA BARAT' => [
            'AGAM',
            'DHARMASRAYA',
            'KEPULAUAN MENTAWAI',
            'LIMA PULUH KOTA',
            'PADANG PARIAMAN',
            'PASAMAN',
            'PASAMAN BARAT',
            'PESISIR SELATAN',
            'SIJUNJUNG',
            'SOLOK',
            'SOLOK SELATAN',
            'TANAH DATAR',
            'BUKITTINGGI',
            'PADANG',
            'PADANG PANJANG',
            'PARIAMAN',
            'PAYAKUMBUH',
            'SAWAHLUNTO',
            'KOTA SOLOK',
        ],
        'SULAWESI SELATAN' => [
            'BANTAENG',
            'BARRU',
            'BONE',
            'BULUKUMBA',
            'ENREKANG',
            'GOWA',
            'JENEPONTO',
            'KEPULAUAN SELAYAR',
            'LUWU',
            'LUWU TIMUR',
            'LUWU UTARA',
            'MAROS',
            'PANGKAJENE DAN KEPULAUAN',
            'PINRANG',
            'SIDENRENG RAPPANG',
            'SINJAI',
            'SOPPENG',
            'TAKALAR',
            'TANA TORAJA',
            'TORAJA UTARA',
            'WAJO',
            'MAKASSAR',
            'PALOPO',
            'PAREPARE',
        ],
        'SULAWESI TENGGARA' => [
            'BOMBANA',
            'BUTON',
            'BUTON SELATAN',
            'BUTON TENGAH',
            'BUTON UTARA',
            'KOLAKA',
            'KOLAKA TIMUR',
            'KOLAKA UTARA',
            'KONAWE',
            'KONAWE KEPULAUAN',
            'KONAWE SELATAN',
            'KONAWE UTARA',
            'MUNA',
            'MUNA BARAT',
            'WAKATOBI',
            'BAUBAU',
            'KENDARI',
        ],
        'SULAWESI BARAT' => [
            'MAJENE',
            'MAMASA',
            'MAMUJU',
            'MAMUJU TENGAH',
            'PASANGKAYU',
            'POLEWALI MANDAR',
        ],
        'SULAWESI TENGAH' => [
            'BANGGAI',
            'BANGGAI KEPULAUAN',
            'BANGGAI LAUT',
            'BUOL',
            'DONGGALA',
            'MOROWALI',
            'MOROWALI UTARA',
            'PARIGI MOUTONG',
            'POSO',
            'SIGI',
            'TOJO UNA-UNA',
            'TOLITOLI',
            'PALU',
        ],
        'GORONTALO' => [
            'BOALEMO',
            'BONE BOLANGO',
            'GORONTALO',
            'GORONTALO UTARA',
            'POHUWATO',
            'KOTA GORONTALO',
        ],
        'SULAWESI UTARA' => [
            'BOLAANG MONGONDOW',
            'BOLAANG MONGONDOW SELATAN',
            'BOLAANG MONGONDOW TIMUR',
            'BOLAANG MONGONDOW UTARA',
            'KEPULAUAN SANGIHE',
            'KEPULAUAN SIAU TAGULANDANG BIARO',
            'KEPULAUAN TALAUD',
            'MINAHASA',
            'MINAHASA SELATAN',
            'MINAHASA TENGGARA',
            'MINAHASA UTARA',
            'BITUNG',
            'KOTAMOBAGU',
            'MANADO',
            'TOMOHON',
        ],
    ];

    public static function resolveProvinceForName(?string $name): ?string
    {
        $norm = mb_strtoupper(trim((string) ($name ?? '')));
        if ($norm === '') {
            return null;
        }
        foreach (self::PROVINCE_AREAS as $province => $cities) {
            foreach ($cities as $city) {
                if (mb_strtoupper(trim($city)) === $norm) {
                    return $province;
                }
            }
        }
        return null;
    }

    /**
     * Ensure province column exists and all 7 provinces + 100 regencies/cities are synced.
     * Safe to invoke on FTP deployments without manual migration/seeding.
     */
    public static function ensureCatalog(): void
    {
        static $synced = false;
        if ($synced) {
            return;
        }
        $synced = true;

        try {
            if (!Schema::hasTable('marketing_areas')) {
                Schema::create('marketing_areas', function (Blueprint $table) {
                    $table->id();
                    $table->string('name');
                    $table->string('province', 120)->nullable()->index();
                    $table->timestamps();
                });
            } elseif (!Schema::hasColumn('marketing_areas', 'province')) {
                Schema::table('marketing_areas', function (Blueprint $table) {
                    $table->string('province', 120)->nullable()->after('name')->index();
                });
            }

            $hasProvinceCol = Schema::hasColumn('marketing_areas', 'province');
            $cols = $hasProvinceCol ? ['id', 'name', 'province'] : ['id', 'name'];

            $existingMap = [];
            foreach (self::all($cols) as $row) {
                $norm = mb_strtoupper(trim((string) $row->name));
                $existingMap[$norm][] = $row;
            }

            $now = now();
            $toInsert = [];

            foreach (self::PROVINCE_AREAS as $province => $cities) {
                foreach ($cities as $city) {
                    $norm = mb_strtoupper(trim($city));
                    if (!empty($existingMap[$norm])) {
                        foreach ($existingMap[$norm] as $row) {
                            $dirty = false;
                            if ($hasProvinceCol && (string) ($row->province ?? '') !== $province) {
                                $row->province = $province;
                                $dirty = true;
                            }
                            if (trim((string) $row->name) !== $city) {
                                $row->name = $city;
                                $dirty = true;
                            }
                            if ($dirty) {
                                $row->save();
                            }
                        }
                    } else {
                        $entry = [
                            'name' => $city,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                        if ($hasProvinceCol) {
                            $entry['province'] = $province;
                        }
                        $toInsert[] = $entry;
                        $existingMap[$norm] = [true];
                    }
                }
            }

            if (!empty($toInsert)) {
                self::insert($toInsert);
            }
        } catch (\Throwable $e) {
            // Allow graceful degradation if DB is unavailable
        }
    }
}
