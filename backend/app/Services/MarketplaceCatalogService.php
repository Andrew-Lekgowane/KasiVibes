<?php

namespace App\Services;

use App\Enums\ListingStatus;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Store;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MarketplaceCatalogService
{
    public function categories(bool $includeInactive = false): Collection
    {
        return Category::query()
            ->withCount(['products' => fn ($query) => $query->active()])
            ->when(! $includeInactive, fn ($query) => $query->active())
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();
    }

    /** @param array<string, mixed> $filters */
    public function suppliers(array $filters = [], bool $includeInactive = false): LengthAwarePaginator
    {
        return Supplier::query()
            ->with('store')
            ->withCount(['products' => function ($query) use ($filters) {
                $query->active()
                    ->when($filters['category_id'] ?? null, fn ($nested, $id) => $nested->where('category_id', $id))
                    ->when($filters['category'] ?? null, fn ($nested, $slug) => $nested->whereHas('category', fn ($category) => $category->where('slug', $slug)));
            }])
            ->when(! $includeInactive, fn ($query) => $query->active())
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['category_id'] ?? null, fn ($query, $id) => $query->whereHas('products', fn ($products) => $products->active()->where('category_id', $id)))
            ->when($filters['category'] ?? null, fn ($query, $slug) => $query->whereHas('products', fn ($products) => $products->active()->whereHas('category', fn ($category) => $category->where('slug', $slug))))
            ->when($filters['search'] ?? null, function ($query, $search) {
                $query->where(function ($nested) use ($search) {
                    $nested->where('business_name', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%")
                        ->orWhere('address', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('rating_average')
            ->orderBy('business_name')
            ->paginate($this->perPage($filters));
    }

    /** @param array<string, mixed> $filters */
    public function stores(array $filters = [], bool $includeInactive = false): LengthAwarePaginator
    {
        return Store::query()
            ->with('supplier')
            ->withCount(['products' => fn ($query) => $query->active()])
            ->when(! $includeInactive, fn ($query) => $query->active()->whereHas('supplier', fn ($supplier) => $supplier->active()))
            ->when($filters['search'] ?? null, function ($query, $search) {
                $query->where(function ($nested) use ($search) {
                    $nested->where('name', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%")
                        ->orWhere('address', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('rating_average')
            ->orderBy('name')
            ->paginate($this->perPage($filters));
    }

    /** @param array<string, mixed> $filters */
    public function products(array $filters = [], bool $includeInactive = false): LengthAwarePaginator
    {
        return Product::query()
            ->with(['category', 'store.supplier', 'images'])
            ->when(! $includeInactive, function ($query) {
                $query->active()
                    ->whereHas('category', fn ($category) => $category->active())
                    ->whereHas('store', fn ($store) => $store->active())
                    ->whereHas('supplier', fn ($supplier) => $supplier->active());
            })
            ->when($filters['search'] ?? null, function ($query, $search) {
                $query->where(function ($nested) use ($search) {
                    $nested->where('name', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%")
                        ->orWhere('sku', 'like', "%{$search}%");
                });
            })
            ->when($filters['category_id'] ?? null, fn ($query, $id) => $query->where('category_id', $id))
            ->when($filters['category'] ?? null, fn ($query, $slug) => $query->whereHas('category', fn ($category) => $category->where('slug', $slug)))
            ->when($filters['store_id'] ?? null, fn ($query, $id) => $query->where('store_id', $id))
            ->when($filters['supplier_id'] ?? null, fn ($query, $id) => $query->where('supplier_id', $id))
            ->when(array_key_exists('featured', $filters), fn ($query) => $query->where('is_featured', (bool) $filters['featured']))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->orderByDesc('is_featured')
            ->orderByDesc('rating_average')
            ->orderByDesc('created_at')
            ->paginate($this->perPage($filters));
    }

    public function showStore(Store $store, bool $includeInactive = false): Store
    {
        if (! $includeInactive && ($store->status !== ListingStatus::Active || $store->supplier?->status !== ListingStatus::Active)) {
            abort(404);
        }

        return $store->load(['supplier'])->loadCount('products');
    }

    public function showProduct(Product $product, bool $includeInactive = false): Product
    {
        $product->loadMissing(['category', 'store.supplier']);
        if (! $includeInactive && (
            $product->status !== ListingStatus::Active
            || ! $product->category?->is_active
            || $product->store?->status !== ListingStatus::Active
            || $product->supplier?->status !== ListingStatus::Active
        )) {
            abort(404);
        }

        return $product->load(['category', 'store.supplier', 'images']);
    }

    /** @param array<string, mixed> $data */
    public function createCategory(array $data): Category
    {
        $payload = $this->categoryPayload($data);
        $payload['slug'] = $this->uniqueSlug(Category::class, $data['name']);

        return Category::create($payload);
    }

    /** @param array<string, mixed> $data */
    public function updateCategory(Category $category, array $data): Category
    {
        $payload = $this->categoryPayload($data, $category);
        if (isset($data['name']) && $data['name'] !== $category->name) {
            $payload['slug'] = $this->uniqueSlug(Category::class, $data['name'], $category->id);
        }

        $category->update($payload);

        return $category->fresh()->loadCount('products');
    }

    public function deleteCategory(Category $category): void
    {
        if ($category->products()->exists()) {
            throw ValidationException::withMessages([
                'category' => ['Move or remove this category\'s products before deleting it.'],
            ]);
        }

        $this->deleteAsset($category->image_path);
        $category->delete();
    }

    /** @param array<string, mixed> $data */
    public function createSupplier(array $data): Supplier
    {
        return DB::transaction(function () use ($data) {
            $payload = $this->supplierPayload($data);
            $payload['slug'] = $this->uniqueSlug(Supplier::class, $data['business_name']);
            $supplier = Supplier::create($payload);

            $storeData = $data['store'] ?? [];
            $storeName = $storeData['name'] ?? $supplier->business_name.' Store';
            $supplier->store()->create([
                'name' => $storeName,
                'slug' => $this->uniqueSlug(Store::class, $storeName),
                'description' => $supplier->description,
                'logo_path' => $supplier->logo_path,
                'address' => $storeData['address'] ?? $supplier->address,
                'latitude' => $storeData['latitude'] ?? null,
                'longitude' => $storeData['longitude'] ?? null,
                'delivery_radius_km' => $storeData['delivery_radius_km'] ?? 10,
                'status' => $supplier->status,
            ]);

            return $supplier->load('store');
        });
    }

    /** @param array<string, mixed> $data */
    public function updateSupplier(Supplier $supplier, array $data, User $actor): Supplier
    {
        if (! $actor->isAdmin()) {
            unset($data['status'], $data['user_id']);
        }

        $payload = $this->supplierPayload($data, $supplier);
        if (isset($data['business_name']) && $data['business_name'] !== $supplier->business_name) {
            $payload['slug'] = $this->uniqueSlug(Supplier::class, $data['business_name'], $supplier->id);
        }

        $supplier->update($payload);

        return $supplier->fresh()->load('store')->loadCount('products');
    }

    public function deleteSupplier(Supplier $supplier): void
    {
        DB::transaction(function () use ($supplier): void {
            $supplier->products()->with('images')->get()->each(fn (Product $product) => $this->deleteProductAssets($product));
            $this->deleteAsset($supplier->logo_path);
            $this->deleteAsset($supplier->banner_path);
            $this->deleteAsset($supplier->store?->logo_path);
            $this->deleteAsset($supplier->store?->banner_path);
            $supplier->delete();
        });
    }

    /** @param array<string, mixed> $data */
    public function updateStore(Store $store, array $data, User $actor): Store
    {
        if (! $actor->isAdmin()) {
            if (isset($data['status'])) {
                if (! in_array($data['status'], [ListingStatus::Active->value, ListingStatus::Inactive->value], true)) {
                    throw ValidationException::withMessages([
                        'status' => ['Suppliers can only open or close their stores.'],
                    ]);
                }

                if ($data['status'] === ListingStatus::Active->value && $store->supplier?->status !== ListingStatus::Active) {
                    throw ValidationException::withMessages([
                        'status' => ['Your supplier account must be active before opening the store.'],
                    ]);
                }
            }
        }

        $payload = $this->storePayload($data, $store);
        if (isset($data['name']) && $data['name'] !== $store->name) {
            $payload['slug'] = $this->uniqueSlug(Store::class, $data['name'], $store->id);
        }

        $store->update($payload);

        return $store->fresh()->load('supplier')->loadCount('products');
    }

    /** @param array<string, mixed> $data */
    public function createProduct(array $data, User $actor): Product
    {
        $supplier = $this->supplierForProductWrite($data, $actor);
        $store = $supplier->store;

        if (! $store) {
            throw ValidationException::withMessages(['store' => ['This supplier does not have a store yet.']]);
        }

        if (isset($data['store_id']) && (int) $data['store_id'] !== $store->id) {
            throw ValidationException::withMessages(['store_id' => ['The selected store does not belong to this supplier.']]);
        }

        $payload = $this->productPayload($data);
        $payload += [
            'supplier_id' => $supplier->id,
            'store_id' => $store->id,
            'slug' => $this->uniqueProductSlug($store, $data['name']),
        ];

        if (! $actor->isAdmin()) {
            $payload['is_featured'] = false;
            if (($payload['status'] ?? null) === ListingStatus::Active->value && $supplier->status !== ListingStatus::Active) {
                $payload['status'] = ListingStatus::Pending->value;
            }
        }

        return DB::transaction(function () use ($payload, $data) {
            $product = Product::create($payload);
            $this->storeProductImages($product, $data['images'] ?? []);

            return $product->load(['category', 'store.supplier', 'images']);
        });
    }

    /** @param array<string, mixed> $data */
    public function updateProduct(Product $product, array $data, User $actor): Product
    {
        if (! $actor->isAdmin()) {
            unset($data['is_featured']);
            if (($data['status'] ?? null) === ListingStatus::Active->value && $product->supplier?->status !== ListingStatus::Active) {
                $data['status'] = ListingStatus::Pending->value;
            }
        }

        $payload = $this->productPayload($data, $product);
        if (isset($data['name']) && $data['name'] !== $product->name) {
            $payload['slug'] = $this->uniqueProductSlug($product->store, $data['name'], $product->id);
        }

        DB::transaction(function () use ($product, $payload, $data): void {
            $product->update($payload);

            $removeIds = collect($data['remove_image_ids'] ?? [])->map(fn ($id) => (int) $id);
            $product->images()->whereIn('id', $removeIds)->get()->each(function (ProductImage $image): void {
                $this->deleteAsset($image->path);
                $image->delete();
            });

            $this->storeProductImages($product, $data['images'] ?? []);
        });

        return $product->fresh()->load(['category', 'store.supplier', 'images']);
    }

    public function deleteProduct(Product $product): void
    {
        DB::transaction(function () use ($product): void {
            $this->deleteProductAssets($product->load('images'));
            $product->delete();
        });
    }

    /** @param array<string, mixed> $data */
    private function categoryPayload(array $data, ?Category $category = null): array
    {
        $payload = collect($data)->only(['name', 'description', 'is_active', 'sort_order'])->all();
        $payload = $this->handleAsset($payload, $data, 'image', 'image_path', 'marketplace/categories', $category?->image_path);

        return $payload;
    }

    /** @param array<string, mixed> $data */
    private function supplierPayload(array $data, ?Supplier $supplier = null): array
    {
        $payload = collect($data)->only([
            'user_id', 'business_name', 'description', 'email', 'phone', 'address',
            'delivery_areas', 'business_hours', 'status',
        ])->all();
        if ($supplier === null) {
            $payload['status'] = $payload['status'] ?? ListingStatus::Pending->value;
        }
        $payload = $this->handleAsset($payload, $data, 'logo', 'logo_path', 'marketplace/suppliers', $supplier?->logo_path);

        return $this->handleAsset($payload, $data, 'banner', 'banner_path', 'marketplace/suppliers', $supplier?->banner_path);
    }

    /** @param array<string, mixed> $data */
    private function storePayload(array $data, Store $store): array
    {
        $payload = collect($data)->only([
            'name', 'description', 'address', 'latitude', 'longitude', 'delivery_radius_km', 'status',
        ])->all();
        $payload = $this->handleAsset($payload, $data, 'logo', 'logo_path', 'marketplace/stores', $store->logo_path);

        return $this->handleAsset($payload, $data, 'banner', 'banner_path', 'marketplace/stores', $store->banner_path);
    }

    /** @param array<string, mixed> $data */
    private function productPayload(array $data, ?Product $product = null): array
    {
        $payload = collect($data)->only([
            'category_id', 'name', 'description', 'price', 'stock', 'weight', 'unit', 'sku', 'status', 'is_featured',
        ])->all();
        if ($product === null) {
            $payload['status'] = $payload['status'] ?? ListingStatus::Draft->value;
        }

        return $this->handleAsset($payload, $data, 'image', 'image_path', 'marketplace/products', $product?->image_path);
    }

    /** @param array<string, mixed> $payload @param array<string, mixed> $data */
    private function handleAsset(array $payload, array $data, string $input, string $column, string $directory, ?string $current): array
    {
        if (($data["remove_{$input}"] ?? false) && $current) {
            $this->deleteAsset($current);
            $payload[$column] = null;
        }

        if (($data[$input] ?? null) instanceof UploadedFile) {
            $this->deleteAsset($current);
            $payload[$column] = $data[$input]->store($directory, 'public');
        }

        return $payload;
    }

    /** @param array<int, UploadedFile> $images */
    private function storeProductImages(Product $product, array $images): void
    {
        $nextOrder = (int) $product->images()->max('sort_order') + 1;
        foreach ($images as $image) {
            if (! $image instanceof UploadedFile) {
                continue;
            }

            $product->images()->create([
                'path' => $image->store('marketplace/products', 'public'),
                'alt_text' => $product->name,
                'sort_order' => $nextOrder++,
            ]);
        }
    }

    /** @param array<string, mixed> $data */
    private function supplierForProductWrite(array $data, User $actor): Supplier
    {
        if ($actor->isSupplier()) {
            $supplier = $actor->supplier;
        } else {
            $supplier = isset($data['supplier_id']) ? Supplier::find((int) $data['supplier_id']) : null;
        }

        if (! $supplier) {
            throw ValidationException::withMessages(['supplier_id' => ['A valid supplier is required.']]);
        }

        return $supplier->loadMissing('store');
    }

    private function uniqueSlug(string $modelClass, string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'listing';
        $slug = $base;
        $suffix = 2;

        while ($modelClass::query()->where('slug', $slug)->when($ignoreId, fn ($query) => $query->whereKeyNot($ignoreId))->exists()) {
            $slug = $base.'-'.$suffix++;
        }

        return $slug;
    }

    private function uniqueProductSlug(Store $store, string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'product';
        $slug = $base;
        $suffix = 2;

        while (Product::query()->where('store_id', $store->id)->where('slug', $slug)->when($ignoreId, fn ($query) => $query->whereKeyNot($ignoreId))->exists()) {
            $slug = $base.'-'.$suffix++;
        }

        return $slug;
    }

    private function deleteProductAssets(Product $product): void
    {
        $this->deleteAsset($product->image_path);
        $product->images->each(fn (ProductImage $image) => $this->deleteAsset($image->path));
    }

    private function deleteAsset(?string $path): void
    {
        if ($path) {
            Storage::disk('public')->delete($path);
        }
    }

    /** @param array<string, mixed> $filters */
    private function perPage(array $filters): int
    {
        return min(50, max(1, (int) ($filters['per_page'] ?? 15)));
    }
}
