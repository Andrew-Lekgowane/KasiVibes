<?php

namespace App\Http\Controllers\Marketplace;

use App\Enums\ReviewTarget;
use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\StoreReviewRequest;
use App\Http\Resources\ReviewResource;
use App\Models\Review;
use App\Services\ReviewService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ReviewController extends Controller
{
    public function __construct(private readonly ReviewService $reviews) {}

    public function index(Request $request, string $target, int $targetId): AnonymousResourceCollection
    {
        return ReviewResource::collection(
            $this->reviews->list(ReviewTarget::from($target), $targetId, (int) $request->query('per_page', 15)),
        );
    }

    public function store(StoreReviewRequest $request): ReviewResource
    {
        return new ReviewResource($this->reviews->save($request->user(), $request->validated()));
    }

    public function destroy(Review $review): JsonResponse
    {
        $this->reviews->delete($review);

        return response()->json(['message' => 'Review deleted.']);
    }
}
