<?php

namespace Database\Seeders;

use App\Models\MarketingArea;
use Illuminate\Database\Seeder;

class KotaKabupatenSeeder extends Seeder
{
    public function run(): void
    {
        MarketingArea::ensureCatalog();

        if ($this->command) {
            $total = MarketingArea::count();
            $this->command->info("{$total} Kota/Kabupaten (7 Provinsi) telah disinkronkan ke Marketing Areas.");
        }
    }
}
