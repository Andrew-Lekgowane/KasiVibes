<?php

namespace App\Http\Controllers\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\StoreSupplierRequest;
use App\Http\Requests\Marketplace\UpdateSupplierRequest;
use App\Http\Resources\SupplierResource;
use App\Models\Supplier;
use App\Services\MarketplaceCatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SupplierController extends Controller
{
    public function __construct(private readonly MarketplaceCatalogService $catalog) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        return SupplierResource::collection($this->catalog->suppliers($request->only([
            'search', 'status', 'per_page',
        ]), true));
    }

    public function store(StoreSupplierRequest $request): SupplierResource
    {
        $this->authorize('create', Supplier::class);

        return new SupplierResource($this->catalog->createSupplier($request->validated()));
    }

    public function show(Supplier $supplier): SupplierResource
    {
        $this->authorize('view', $supplier);

        return new SupplierResource($supplier->load('store')->loadCount('products'));
    }

    public function update(UpdateSupplierRequest $request, Supplier $supplier): SupplierResource
    {
        $this->authorize('update', $supplier);

        return new SupplierResource($this->catalog->updateSupplier($supplier, $request->validated(), $request->user()));
    }

    public function destroy(Supplier $supplier): JsonResponse
    {
        $this->authorize('delete', $supplier);
        $this->catalog->deleteSupplier($supplier);

        return response()->json(['message' => 'Supplier deleted.']);
    }

    public function mine(Request $request): SupplierResource
    {
        $supplier = $request->user()->supplier;
        abort_unless($supplier, 404, 'Supplier profile not found.');
        $this->authorize('view', $supplier);

        return new SupplierResource($supplier->load('store')->loadCount('products'));
    }

    public function updateMine(UpdateSupplierRequest $request): SupplierResource
    {
        $supplier = $request->user()->supplier;
        abort_unless($supplier, 404, 'Supplier profile not found.');
        $this->authorize('update', $supplier);

        return new SupplierResource($this->catalog->updateSupplier($supplier, $request->validated(), $request->user()));
    }
}
