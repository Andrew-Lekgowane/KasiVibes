<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureFrontendOrigin
{
    private const CLIENT_HEADER = 'X-WaterDrops-Client';
    private const CLIENT_HEADER_VALUE = 'waterdrops-web';

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->isMethod('OPTIONS')) {
            return $next($request);
        }

        $allowedOrigins = $this->allowedOrigins();
        $requestOrigin = $this->requestOrigin($request);

        if ($requestOrigin !== null && in_array($requestOrigin, $allowedOrigins, true)) {
            if ($request->headers->get(self::CLIENT_HEADER) !== self::CLIENT_HEADER_VALUE) {
                return response()->json([
                    'message' => 'Pricing is available from the WaterDrops website.',
                ], 403);
            }

            return $next($request);
        }

        return response()->json([
            'message' => 'Pricing is available from the WaterDrops website.',
        ], 403);
    }

    /**
     * @return string[]
     */
    private function allowedOrigins(): array
    {
        $origins = array_merge(
            (array) config('cors.allowed_origins', []),
            [(string) config('payfast.frontend_url')]
        );

        return array_values(array_unique(array_filter(array_map(
            fn (string $origin): ?string => $this->normaliseOrigin($origin),
            $origins
        ))));
    }

    private function requestOrigin(Request $request): ?string
    {
        $origin = $request->headers->get('Origin');
        if (is_string($origin) && $origin !== '') {
            return $this->normaliseOrigin($origin);
        }

        return null;
    }

    private function normaliseOrigin(string $url): ?string
    {
        if (str_contains($url, 'your-vercel-app.vercel.app')) {
            return null;
        }

        $parts = parse_url($url);
        $scheme = $parts['scheme'] ?? null;
        $host = $parts['host'] ?? null;

        if (!is_string($scheme) || !is_string($host)) {
            return null;
        }

        $origin = strtolower($scheme) . '://' . strtolower($host);

        if (isset($parts['port'])) {
            $origin .= ':' . $parts['port'];
        }

        return rtrim($origin, '/');
    }
}
