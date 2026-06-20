<?php

require __DIR__ . '/vendor/autoload.php';

$app = require __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

App\Models\User::select('id', 'name', 'email', 'phone', 'role')
    ->orderBy('id')
    ->get()
    ->each(fn ($user) => print(json_encode($user->toArray()) . PHP_EOL));
