<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $username = $this->input('username');
        if ($username === null || trim((string) $username) === '') {
            $username = $this->input('email');
        }

        $pin = $this->input('pin');
        if ($pin === null || (string) $pin === '') {
            $pin = $this->input('password');
        }

        $this->merge([
            'username' => trim((string) ($username ?? '')),
            'pin' => (string) ($pin ?? ''),
        ]);
    }

    public function rules(): array
    {
        return [
            'username' => ['required', 'string'],
            'pin' => ['required', 'string'],
        ];
    }

    public function messages(): array
    {
        return [
            'username.required' => 'Username wajib diisi.',
            'pin.required' => 'PIN wajib diisi.',
        ];
    }

    public function authenticate(): void
    {
        $this->ensureIsNotRateLimited();

        $login = trim((string) $this->input('username'));
        $loginLower = mb_strtolower($login);
        $secret = (string) $this->input('pin');
        $remember = $this->boolean('remember');

        // Cari kandidat user berdasarkan:
        // 1. Kolom email sama persis (bisa berisi username maupun email)
        // 2. Kolom name (nama lengkap) sama persis (case-insensitive)
        // 3. Jika input tanpa '@', cocokkan juga dengan bagian depan email sebelum '@'
        $candidates = User::where(function ($query) use ($loginLower) {
            $query->whereRaw('LOWER(email) = ?', [$loginLower])
                ->orWhereRaw('LOWER(name) = ?', [$loginLower]);

            if (! str_contains($loginLower, '@') && $loginLower !== '') {
                $escapedLogin = addcslashes($loginLower, '%_\\');
                $query->orWhereRaw('LOWER(email) LIKE ?', [$escapedLogin . '@%']);
            }
        })->get();

        $matchedUser = null;
        foreach ($candidates as $candidate) {
            if (Hash::check($secret, $candidate->password)) {
                $matchedUser = $candidate;
                break;
            }
        }

        if (! $matchedUser) {
            RateLimiter::hit($this->throttleKey());

            throw ValidationException::withMessages([
                'username' => 'Username atau PIN salah.',
            ]);
        }

        if ($matchedUser->is_active === false) {
            RateLimiter::hit($this->throttleKey());

            throw ValidationException::withMessages([
                'username' => 'Akun Anda telah dinonaktifkan. Hubungi administrator.',
            ]);
        }

        Auth::login($matchedUser, $remember);

        RateLimiter::clear($this->throttleKey());
    }

    public function ensureIsNotRateLimited(): void
    {
        if (! RateLimiter::tooManyAttempts($this->throttleKey(), 5)) {
            return;
        }

        event(new Lockout($this));

        $seconds = RateLimiter::availableIn($this->throttleKey());

        throw ValidationException::withMessages([
            'username' => trans('auth.throttle', [
                'seconds' => $seconds,
                'minutes' => ceil($seconds / 60),
            ]),
        ]);
    }

    public function throttleKey(): string
    {
        return Str::transliterate(Str::lower($this->string('username')) . '|' . $this->ip());
    }
}
