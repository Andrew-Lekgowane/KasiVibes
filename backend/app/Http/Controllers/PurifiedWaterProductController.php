<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePurifiedWaterProductRequest;
use App\Http\Requests\UpdatePurifiedWaterProductRequest;
use App\Models\PlatformSetting;
use App\Models\PurifiedWaterProduct;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class PurifiedWaterProductController extends Controller
{
    public function __construct(private readonly AuditLogService $auditLog) {}

    public function active(): JsonResponse
    {
        return response()
            ->json($this->activeProducts())
            ->header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    }

    public function index(Request $request): JsonResponse
    {
        $products = PurifiedWaterProduct::query()
            ->when($request->query('search'), function ($query, string $search): void {
                $query->where(function ($inner) use ($search): void {
                    $inner->where('brand_name', 'like', "%{$search}%")
                        ->orWhere('water_size', 'like', "%{$search}%");
                });
            })
            ->when($request->query('status'), function ($query, string $status): void {
                if ($status === 'active') {
                    $query->where('is_active', true);
                } elseif ($status === 'inactive') {
                    $query->where('is_active', false);
                }
            })
            ->orderBy('brand_name')
            ->orderBy('water_size')
            ->paginate(10, ['*'], 'page', (int) $request->query('page', 1));

        return response()->json($products);
    }

    public function store(StorePurifiedWaterProductRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $payload = $this->payloadFrom($validated);

        if ($request->hasFile('product_image') && $request->file('product_image')->isValid()) {
            $payload['image_path'] = $request->file('product_image')->store('purified_water_products', 'public');
        }

        $product = PurifiedWaterProduct::create($payload);
        PlatformSetting::clearPublicPricingCache();

        $this->auditLog->record(
            $request->user(),
            'purified_water_product.created',
            $this->auditLog->actorLabel($request->user()) . ' created purified water product ' . $product->brand_name . ' ' . $product->water_size,
            $product,
            $product->brand_name . ' ' . $product->water_size,
        );

        return response()->json($product, 201);
    }

    public function show(PurifiedWaterProduct $purifiedWaterProduct): JsonResponse
    {
        return response()->json($purifiedWaterProduct);
    }

    public function update(
        UpdatePurifiedWaterProductRequest $request,
        PurifiedWaterProduct $purifiedWaterProduct
    ): JsonResponse {
        $validated = $request->validated();
        $payload = $this->payloadFrom($validated);

        if (($validated['remove_product_image'] ?? false) && $purifiedWaterProduct->image_path) {
            Storage::disk('public')->delete($purifiedWaterProduct->image_path);
            $payload['image_path'] = null;
        }

        if ($request->hasFile('product_image') && $request->file('product_image')->isValid()) {
            if ($purifiedWaterProduct->image_path) {
                Storage::disk('public')->delete($purifiedWaterProduct->image_path);
            }
            $payload['image_path'] = $request->file('product_image')->store('purified_water_products', 'public');
        }

        $purifiedWaterProduct->update($payload);
        PlatformSetting::clearPublicPricingCache();

        $this->auditLog->record(
            $request->user(),
            'purified_water_product.updated',
            $this->auditLog->actorLabel($request->user()) . ' updated purified water product ' . $purifiedWaterProduct->brand_name . ' ' . $purifiedWaterProduct->water_size,
            $purifiedWaterProduct,
            $purifiedWaterProduct->brand_name . ' ' . $purifiedWaterProduct->water_size,
        );

        return response()->json($purifiedWaterProduct->fresh());
    }

    public function destroy(Request $request, PurifiedWaterProduct $purifiedWaterProduct): JsonResponse
    {
        $label = $purifiedWaterProduct->brand_name . ' ' . $purifiedWaterProduct->water_size;

        if ($purifiedWaterProduct->image_path) {
            Storage::disk('public')->delete($purifiedWaterProduct->image_path);
        }

        $purifiedWaterProduct->delete();
        PlatformSetting::clearPublicPricingCache();

        $this->auditLog->record(
            $request->user(),
            'purified_water_product.deleted',
            $this->auditLog->actorLabel($request->user()) . ' deleted purified water product ' . $label,
            null,
            $label,
        );

        return response()->json(['message' => 'Purified water product deleted.']);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function activeProducts(): array
    {
        return PurifiedWaterProduct::active()
            ->orderBy('brand_name')
            ->orderBy('water_size')
            ->get()
            ->map(static fn (PurifiedWaterProduct $product): array => [
                'id' => $product->id,
                'brand_name' => $product->brand_name,
                'water_size' => $product->water_size,
                'selling_price' => (float) $product->selling_price,
                'image_url' => $product->image_url,
                'is_active' => $product->is_active,
                'created_at' => $product->created_at,
                'updated_at' => $product->updated_at,
            ])
            ->values()
            ->all();
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    private function payloadFrom(array $validated): array
    {
        return array_filter([
            'brand_name' => isset($validated['brand_name']) ? trim((string) $validated['brand_name']) : null,
            'water_size' => isset($validated['water_size']) ? trim((string) $validated['water_size']) : null,
            'selling_price' => $validated['selling_price'] ?? null,
            'is_active' => $validated['is_active'] ?? null,
        ], static fn ($value): bool => $value !== null);
    }
}
