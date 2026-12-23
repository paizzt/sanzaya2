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

            $existingMap = [];
            foreach (self::all(['id', 'name', 'province']) as $row) {
                $norm = mb_strtoupper(trim((string) $row->name));
                if (!isset($existingMap[$norm])) {
                    $existingMap[$norm] = $row;
                }
            }

            $now = now();
            $toInsert = [];

            foreach (self::PROVINCE_AREAS as $province => $cities) {
                foreach ($cities as $city) {
                    $norm = mb_strtoupper(trim($city));
                    if (isset($existingMap[$norm])) {
                        $row = $existingMap[$norm];
                        if ((string) ($row->province ?? '') !== $province) {
                            $row->province = $province;
                            $row->save();
                        }
                    } else {
                        $toInsert[] = [
                            'name' => $city,
                            'province' => $province,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                        $existingMap[$norm] = true;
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
