<?php

namespace App\Support;

class PhoneNumber
{
    public static function normalize(?string $value): string
    {
        $raw = trim((string) $value);

        if ($raw === '') {
            return '';
        }

        $digits = preg_replace('/\D+/', '', $raw) ?? '';

        if ($digits === '') {
            return '';
        }

        if (str_starts_with($digits, '00')) {
            $digits = substr($digits, 2);
        }

        if (str_starts_with($digits, '27')) {
            return '+' . $digits;
        }

        if (str_starts_with($digits, '0') && strlen($digits) === 10) {
            return '+27' . substr($digits, 1);
        }

        if (strlen($digits) === 9) {
            return '+27' . $digits;
        }

        return '+' . $digits;
    }

    public static function emailToken(string $normalizedPhone): string
    {
        $digits = preg_replace('/\D+/', '', $normalizedPhone) ?? '';

        return $digits !== '' ? $digits : sha1($normalizedPhone);
    }

    public static function syntheticEmail(string $role, string $normalizedPhone): string
    {
        return $role . '.' . self::emailToken($normalizedPhone) . '@phone.waterdrops.local';
    }
}
