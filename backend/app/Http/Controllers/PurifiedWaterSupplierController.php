<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePurifiedWaterSupplierRequest;
use App\Http\Requests\UpdatePurifiedWaterSupplierRequest;
use App\Models\PlatformSetting;
use App\Models\PurifiedWaterProduct;
use App\Models\PurifiedWaterSupplier;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class PurifiedWaterSupplierController extends Controller
{
    public function __construct(private readonly AuditLogService $auditLog) {}

    public function active(): JsonResponse
    {
        $query = PurifiedWaterSupplier::query()
            ->active()
            ->orderBy('supplier_name');

        if (Schema::hasTable('purified_water_products')
            && Schema::hasColumn('purified_water_products', 'supplier_id')) {
            $query->withCount([
                'products as active_products_count' => static fn ($products) => $products->active(),
            ]);
        }

        $suppliers = $query
            ->get()
            ->map(fn (PurifiedWaterSupplier $supplier): array => $this->supplierResource($supplier))
            ->values()
            ->all();

        return response()
            ->json($suppliers)
            ->header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    }

    public function index(Request $request): JsonResponse
    {
        $query = PurifiedWaterSupplier::query()
            ->when($request->query('search'), function ($query, string $search): void {
                $query->where(function ($inner) use ($search): void {
                    $inner->where('supplier_name', 'like', "%{$search}%")
                        ->orWhere('contact_number', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($request->query('status'), function ($query, string $status): void {
                if ($status === 'active') {
                    $query->where('is_active', true);
                } elseif ($status === 'inactive') {
                    $query->where('is_active', false);
                }
            })
            ->orderBy('supplier_name');

        if (Schema::hasTable('purified_water_products')
            && Schema::hasColumn('purified_water_products', 'supplier_id')) {
            $query->withCount('products');
        }

        $perPage = min(max((int) $request->query('per_page', 10), 1), 100);

        $suppliers = $query
            ->paginate($perPage, ['*'], 'page', (int) $request->query('page', 1));

        $suppliers->getCollection()->transform(
            fn (PurifiedWaterSupplier $supplier): array => $this->supplierResource($supplier)
        );

        return response()->json($suppliers);
    }

    public function store(StorePurifiedWaterSupplierRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $payload = $this->payloadFrom($validated);

        if ($request->hasFile('supplier_logo') && $request->file('supplier_logo')->isValid()) {
            $payload['logo_path'] = $request->file('supplier_logo')->store('purified_water_suppliers', 'public');
        }

        $supplier = PurifiedWaterSupplier::create($payload);
        PlatformSetting::clearPublicPricingCache();

        $this->auditLog->record(
            $request->user(),
            'purified_water_supplier.created',
            $this->auditLog->actorLabel($request->user()) . ' created purified water supplier ' . $supplier->supplier_name,
            $supplier,
            $supplier->supplier_name,
        );

        return response()->json($this->supplierResource($supplier), 201);
    }

    public function show(PurifiedWaterSupplier $purifiedWaterSupplier): JsonResponse
    {
        return response()->json($this->supplierResource($purifiedWaterSupplier->loadCount('products')));
    }

    public function update(
        UpdatePurifiedWaterSupplierRequest $request,
        PurifiedWaterSupplier $purifiedWaterSupplier
    ): JsonResponse {
        $validated = $request->validated();
        $payload = $this->payloadFrom($validated);

        if (($validated['remove_supplier_logo'] ?? false) && $purifiedWaterSupplier->logo_path) {
            Storage::disk('public')->delete($purifiedWaterSupplier->logo_path);
            $payload['logo_path'] = null;
        }

        if ($request->hasFile('supplier_logo') && $request->file('supplier_logo')->isValid()) {
            if ($purifiedWaterSupplier->logo_path) {
                Storage::disk('public')->delete($purifiedWaterSupplier->logo_path);
            }
            $payload['logo_path'] = $request->file('supplier_logo')->store('purified_water_suppliers', 'public');
        }

        $purifiedWaterSupplier->update($payload);
        PurifiedWaterProduct::where('supplier_id', $purifiedWaterSupplier->id)
            ->update(['brand_name' => $purifiedWaterSupplier->supplier_name]);
        PlatformSetting::clearPublicPricingCache();

        $freshSupplier = $purifiedWaterSupplier->fresh() ?? $purifiedWaterSupplier;
        if (Schema::hasTable('purified_water_products')
            && Schema::hasColumn('purified_water_products', 'supplier_id')) {
            $freshSupplier->loadCount('products');
        }

        $this->auditLog->record(
            $request->user(),
            'purified_water_supplier.updated',
            $this->auditLog->actorLabel($request->user()) . ' updated purified water supplier ' . $freshSupplier->supplier_name,
            $freshSupplier,
            $freshSupplier->supplier_name,
        );

        return response()->json($this->supplierResource($freshSupplier));
    }

    public function destroy(Request $request, PurifiedWaterSupplier $purifiedWaterSupplier): JsonResponse
    {
        $label = $purifiedWaterSupplier->supplier_name;

        if ($purifiedWaterSupplier->logo_path) {
            Storage::disk('public')->delete($purifiedWaterSupplier->logo_path);
        }

        $purifiedWaterSupplier->products()->get()->each(static function (PurifiedWaterProduct $product): void {
            if ($product->image_path) {
                Storage::disk('public')->delete($product->image_path);
            }
        });

        $purifiedWaterSupplier->delete();
        PlatformSetting::clearPublicPricingCache();

        $this->auditLog->record(
            $request->user(),
            'purified_water_supplier.deleted',
            $this->auditLog->actorLabel($request->user()) . ' deleted purified water supplier ' . $label,
            null,
            $label,
        );

        return response()->json(['message' => 'Purified water supplier deleted.']);
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    private function payloadFrom(array $validated): array
    {
        $payload = [];

        foreach (['supplier_name', 'description', 'contact_number', 'email', 'physical_address'] as $field) {
            if (array_key_exists($field, $validated)) {
                $value = $validated[$field];
                $payload[$field] = $value === null ? null : trim((string) $value);
            }
        }

        if (array_key_exists('is_active', $validated)) {
            $payload['is_active'] = $validated['is_active'];
        }

        return $payload;
    }

    /**
     * @return array<string, mixed>
     */
    private function supplierResource(PurifiedWaterSupplier $supplier): array
    {
        return [
            'id' => $supplier->id,
            'supplier_name' => $supplier->supplier_name,
            'logo_path' => $supplier->logo_path,
            'logo_url' => $supplier->logo_url,
            'description' => $supplier->description,
            'contact_number' => $supplier->contact_number,
            'email' => $supplier->email,
            'physical_address' => $supplier->physical_address,
            'is_active' => $supplier->is_active,
            'products_count' => $supplier->products_count ?? null,
            'active_products_count' => $supplier->active_products_count ?? null,
            'created_at' => $supplier->created_at,
            'updated_at' => $supplier->updated_at,
        ];
    }
}
