<?php

namespace App\Http\Controllers\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\ProductResource;
use App\Http\Resources\StoreResource;
use App\Http\Resources\SupplierResource;
use App\Models\Product;
use App\Models\Store;
use App\Services\MarketplaceCatalogService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MarketplaceCatalogController extends Controller
{
    public function __construct(private readonly MarketplaceCatalogService $catalog) {}

    public function categories(): AnonymousResourceCollection
    {
        return CategoryResource::collection($this->catalog->categories());
    }

    public function suppliers(Request $request): AnonymousResourceCollection
    {
        return SupplierResource::collection($this->catalog->suppliers($request->only([
            'search', 'category_id', 'category', 'per_page',
        ])));
    }

    public function stores(Request $request): AnonymousResourceCollection
    {
        return StoreResource::collection($this->catalog->stores($request->only(['search', 'per_page'])));
    }

    public function showStore(Store $store): StoreResource
    {
        return new StoreResource($this->catalog->showStore($store));
    }

    public function products(Request $request): AnonymousResourceCollection
    {
        return ProductResource::collection($this->catalog->products($request->only([
            'search', 'category_id', 'category', 'store_id', 'supplier_id', 'featured', 'per_page',
        ])));
    }

    public function showProduct(Product $product): ProductResource
    {
        return new ProductResource($this->catalog->showProduct($product));
    }
}
