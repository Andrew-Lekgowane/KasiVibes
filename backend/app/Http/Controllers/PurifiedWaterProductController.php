<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePurifiedWaterProductRequest;
use App\Http\Requests\UpdatePurifiedWaterProductRequest;
use App\Models\PlatformSetting;
use App\Models\PurifiedWaterProduct;
use App\Models\PurifiedWaterSupplier;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class PurifiedWaterProductController extends Controller
{
    public function __construct(private readonly AuditLogService $auditLog) {}

    public function active(Request $request): JsonResponse
    {
        $supplierId = $request->query('supplier_id');

        return response()
            ->json($this->activeProducts($supplierId !== null ? (int) $supplierId : null))
            ->header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    }

    public function index(Request $request): JsonResponse
    {
        $products = PurifiedWaterProduct::query()
            ->with('supplier')
            ->when($request->query('search'), function ($query, string $search): void {
                $query->where(function ($inner) use ($search): void {
                    $inner->where('product_name', 'like', "%{$search}%")
                        ->orWhere('brand_name', 'like', "%{$search}%")
                        ->orWhere('water_size', 'like', "%{$search}%")
                        ->orWhereHas('supplier', static function ($supplierQuery) use ($search): void {
                            $supplierQuery->where('supplier_name', 'like', "%{$search}%");
                        });
                });
            })
            ->when($request->query('status'), function ($query, string $status): void {
                if ($status === 'active') {
                    $query->where('is_active', true);
                } elseif ($status === 'inactive') {
                    $query->where('is_active', false);
                }
            })
            ->when($request->query('supplier_id'), function ($query, string $supplierId): void {
                $query->where('supplier_id', (int) $supplierId);
            })
            ->orderByRaw('display_order IS NULL')
            ->orderBy('display_order')
            ->orderBy('product_name')
            ->orderBy('water_size')
            ->paginate(10, ['*'], 'page', (int) $request->query('page', 1));

        $products->getCollection()->transform(
            fn (PurifiedWaterProduct $product): array => $this->productResource($product)
        );

        return response()->json($products);
    }

    public function store(StorePurifiedWaterProductRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $payload = $this->payloadFrom($validated);

        if ($request->hasFile('product_image') && $request->file('product_image')->isValid()) {
            $payload['image_path'] = $request->file('product_image')->store('purified_water_products', 'public');
        }

        $product = PurifiedWaterProduct::create($payload)->load('supplier');
        PlatformSetting::clearPublicPricingCache();

        $this->auditLog->record(
            $request->user(),
            'purified_water_product.created',
            $this->auditLog->actorLabel($request->user()) . ' created purified water product ' . $this->productLabel($product),
            $product,
            $this->productLabel($product),
        );

        return response()->json($this->productResource($product), 201);
    }

    public function show(PurifiedWaterProduct $purifiedWaterProduct): JsonResponse
    {
        return response()->json($this->productResource($purifiedWaterProduct->load('supplier')));
    }

    public function update(
        UpdatePurifiedWaterProductRequest $request,
        PurifiedWaterProduct $purifiedWaterProduct
    ): JsonResponse {
        $validated = $request->validated();
        $payload = $this->payloadFrom($validated, $purifiedWaterProduct);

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
        $freshProduct = $purifiedWaterProduct->fresh('supplier') ?? $purifiedWaterProduct->load('supplier');
        PlatformSetting::clearPublicPricingCache();

        $this->auditLog->record(
            $request->user(),
            'purified_water_product.updated',
            $this->auditLog->actorLabel($request->user()) . ' updated purified water product ' . $this->productLabel($freshProduct),
            $freshProduct,
            $this->productLabel($freshProduct),
        );

        return response()->json($this->productResource($freshProduct));
    }

    public function destroy(Request $request, PurifiedWaterProduct $purifiedWaterProduct): JsonResponse
    {
        $purifiedWaterProduct->load('supplier');
        $label = $this->productLabel($purifiedWaterProduct);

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
    private function activeProducts(?int $supplierId = null): array
    {
        return PurifiedWaterProduct::query()
            ->with('supplier')
            ->availableToCustomers()
            ->when($supplierId !== null, static fn ($query) => $query->where('supplier_id', $supplierId))
            ->orderByRaw('display_order IS NULL')
            ->orderBy('display_order')
            ->orderBy('product_name')
            ->orderBy('water_size')
            ->get()
            ->map(fn (PurifiedWaterProduct $product): array => $this->productResource($product))
            ->values()
            ->all();
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    private function payloadFrom(array $validated, ?PurifiedWaterProduct $existing = null): array
    {
        $payload = [];

        if (array_key_exists('supplier_id', $validated)) {
            $supplier = PurifiedWaterSupplier::find((int) $validated['supplier_id']);

            $payload['supplier_id'] = (int) $validated['supplier_id'];
            $payload['brand_name'] = $supplier?->supplier_name ?? $existing?->brand_name;
        }

        if (array_key_exists('product_name', $validated)) {
            $payload['product_name'] = trim((string) $validated['product_name']);
        }

        if (array_key_exists('water_size', $validated)) {
            $payload['water_size'] = trim((string) $validated['water_size']);
        }

        if (array_key_exists('selling_price', $validated)) {
            $payload['selling_price'] = $validated['selling_price'];
        }

        if (array_key_exists('is_active', $validated)) {
            $payload['is_active'] = $validated['is_active'];
        }

        if (array_key_exists('display_order', $validated)) {
            $payload['display_order'] = $validated['display_order'] === null || $validated['display_order'] === ''
                ? null
                : (int) $validated['display_order'];
        }

        return $payload;
    }

    /**
     * @return array<string, mixed>
     */
    private function productResource(PurifiedWaterProduct $product): array
    {
        $supplier = $product->supplier;
        $supplierName = $supplier?->supplier_name ?? $product->brand_name;
        $productName = $product->product_name ?: $product->brand_name;

        return [
            'id' => $product->id,
            'supplier_id' => $product->supplier_id,
            'supplier' => $supplier ? [
                'id' => $supplier->id,
                'supplier_name' => $supplier->supplier_name,
                'logo_url' => $supplier->logo_url,
                'is_active' => $supplier->is_active,
            ] : null,
            'supplier_name' => $supplierName,
            'brand_name' => $supplierName,
            'product_name' => $productName,
            'water_size' => $product->water_size,
            'selling_price' => (float) $product->selling_price,
            'image_path' => $product->image_path,
            'image_url' => $product->image_url,
            'is_active' => $product->is_active,
            'display_order' => $product->display_order,
            'created_at' => $product->created_at,
            'updated_at' => $product->updated_at,
        ];
    }

    private function productLabel(PurifiedWaterProduct $product): string
    {
        $productName = $product->product_name ?: $product->brand_name;
        $supplierName = $product->supplier?->supplier_name ?? $product->brand_name;

        return trim($supplierName . ' ' . $productName . ' ' . $product->water_size);
    }
}
