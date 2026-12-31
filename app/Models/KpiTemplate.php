<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class KpiTemplate extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(KpiTemplateItem::class, 'kpi_template_id')->orderBy('sort_order')->orderBy('id');
    }

    public function assessments(): HasMany
    {
        return $this->hasMany(KpiAssessment::class, 'kpi_template_id');
    }
}
