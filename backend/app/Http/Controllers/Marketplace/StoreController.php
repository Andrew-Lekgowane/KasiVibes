<?php

namespace App\Http\Controllers\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\UpdateStoreRequest;
use App\Http\Resources\StoreResource;
use App\Models\Store;
use App\Services\MarketplaceCatalogService;

class StoreController extends Controller
{
    public function __construct(private readonly MarketplaceCatalogService $catalog) {}

    public function update(UpdateStoreRequest $request, Store $store): StoreResource
    {
        $this->authorize('update', $store);

        return new StoreResource($this->catalog->updateStore($store, $request->validated(), $request->user()));
    }

    public function updateMine(UpdateStoreRequest $request): StoreResource
    {
        $store = $request->user()->supplier?->store;
        abort_unless($store, 404, 'Store not found.');
        $this->authorize('update', $store);

        return new StoreResource($this->catalog->updateStore($store, $request->validated(), $request->user()));
    }
}
