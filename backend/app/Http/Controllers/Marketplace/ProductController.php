<?php

namespace App\Http\Controllers\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\StoreProductRequest;
use App\Http\Requests\Marketplace\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\MarketplaceCatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProductController extends Controller
{
    public function __construct(private readonly MarketplaceCatalogService $catalog) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->only([
            'search', 'category_id', 'store_id', 'supplier_id', 'status', 'featured', 'per_page',
        ]);

        if ($request->user()->isSupplier()) {
            $filters['supplier_id'] = $request->user()->supplier?->id ?? -1;
        }

        return ProductResource::collection($this->catalog->products($filters, true));
    }

    public function store(StoreProductRequest $request): ProductResource
    {
        $this->authorize('create', Product::class);

        return new ProductResource($this->catalog->createProduct($request->validated(), $request->user()));
    }

    public function update(UpdateProductRequest $request, Product $product): ProductResource
    {
        $this->authorize('update', $product);

        return new ProductResource($this->catalog->updateProduct($product, $request->validated(), $request->user()));
    }

    public function destroy(Product $product): JsonResponse
    {
        $this->authorize('delete', $product);
        $this->catalog->deleteProduct($product);

        return response()->json(['message' => 'Product deleted.']);
    }
}
