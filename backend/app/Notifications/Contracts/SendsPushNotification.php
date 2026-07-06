<?php

namespace App\Notifications\Contracts;

interface SendsPushNotification
{
    /**
     * @return array<string, mixed>
     */
    public function toPushPayload(): array;
}
