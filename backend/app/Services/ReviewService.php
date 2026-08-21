<?php

namespace App\Services;

use App\Enums\ReviewTarget;
use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\Store;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReviewService
{
    /** @param array<string, mixed> $data */
    public function save(User $customer, array $data): Review
    {
        $order = Order::with('orderItems')->findOrFail((int) $data['order_id']);

        if ($order->customer_id !== $customer->id || $order->status !== Order::STATUS_DELIVERED) {
            throw ValidationException::withMessages([
                'order_id' => ['Reviews can only be left for your delivered orders.'],
            ]);
        }

        $target = ReviewTarget::from($data['reviewable_type']);
        $targetId = (int) $data['reviewable_id'];
        $this->assertTargetBelongsToOrder($order, $target, $targetId);

        return DB::transaction(function () use ($customer, $order, $target, $targetId, $data): Review {
            $review = Review::updateOrCreate(
                [
                    'customer_id' => $customer->id,
                    'order_id' => $order->id,
                    'reviewable_type' => $target->value,
                    'reviewable_id' => $targetId,
                ],
                [
                    'rating' => (int) $data['rating'],
                    'comment' => $data['comment'] ?? null,
                ],
            );

            $this->recalculateRating($target, $targetId);

            return $review->load('customer');
        });
    }

    public function list(ReviewTarget $target, int $targetId, int $perPage = 15): LengthAwarePaginator
    {
        return Review::query()
            ->with('customer:id,name')
            ->where('reviewable_type', $target->value)
            ->where('reviewable_id', $targetId)
            ->latest()
            ->paginate(min(50, max(1, $perPage)));
    }

    public function delete(Review $review): void
    {
        $target = ReviewTarget::from($review->reviewable_type);
        $targetId = $review->reviewable_id;

        DB::transaction(function () use ($review, $target, $targetId): void {
            $review->delete();
            $this->recalculateRating($target, $targetId);
        });
    }

    private function assertTargetBelongsToOrder(Order $order, ReviewTarget $target, int $targetId): void
    {
        $valid = match ($target) {
            ReviewTarget::Supplier => $order->supplier_id === $targetId,
            ReviewTarget::Store => $order->store_id === $targetId,
            ReviewTarget::Driver => $order->driver_id === $targetId,
            ReviewTarget::Product => $order->orderItems->contains('product_id', $targetId),
        };

        if (! $valid) {
            throw ValidationException::withMessages([
                'reviewable_id' => ['The selected review target was not part of this order.'],
            ]);
        }
    }

    private function recalculateRating(ReviewTarget $target, int $targetId): void
    {
        $query = Review::query()
            ->where('reviewable_type', $target->value)
            ->where('reviewable_id', $targetId);
        $average = round((float) $query->avg('rating'), 2);
        $count = $query->count();

        match ($target) {
            ReviewTarget::Supplier => Supplier::whereKey($targetId)->update(['rating_average' => $average, 'rating_count' => $count]),
            ReviewTarget::Store => Store::whereKey($targetId)->update(['rating_average' => $average, 'rating_count' => $count]),
            ReviewTarget::Product => Product::whereKey($targetId)->update(['rating_average' => $average, 'rating_count' => $count]),
            ReviewTarget::Driver => User::find($targetId)?->driverProfile?->update(['rating_average' => $average, 'rating_count' => $count]),
        };
    }
}
