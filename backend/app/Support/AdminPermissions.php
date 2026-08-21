<?php

namespace App\Support;

class AdminPermissions
{
    public const ROLE_SUPER_ADMIN = 'Super Admin';

    public const VIEW_DASHBOARD = 'view dashboard';

    public const VIEW_USERS = 'view users';

    public const MANAGE_USERS = 'manage users';

    public const MANAGE_ADMINS = 'manage admins';

    public const VIEW_AUDIT_LOGS = 'view audit logs';

    public const VIEW_ORDERS = 'view orders';

    public const MANAGE_ORDERS = 'manage orders';

    public const MANAGE_DRIVERS = 'manage drivers';

    public const VIEW_FEES = 'view fees';

    public const MANAGE_PAYMENTS = 'manage payments';

    public const MANAGE_SETTINGS = 'manage settings';

    public const MANAGE_FEEDBACK = 'manage feedback';

    public const MANAGE_SUPPORT = 'manage support';

    public const MANAGE_MARKETPLACE = 'manage marketplace';

    public const MODERATE_REVIEWS = 'moderate marketplace reviews';

    public const MANAGE_PURIFIED_WATER_PRODUCTS = 'manage purified water products';

    /**
     * @return array<string, array{label: string, group: string}>
     */
    public static function catalogue(): array
    {
        return [
            self::VIEW_DASHBOARD => ['label' => 'View dashboard', 'group' => 'Core'],
            self::VIEW_USERS => ['label' => 'View users', 'group' => 'Users'],
            self::MANAGE_USERS => ['label' => 'Create, edit, and delete users', 'group' => 'Users'],
            self::MANAGE_ADMINS => ['label' => 'Create admins and admin types', 'group' => 'Admin access'],
            self::VIEW_AUDIT_LOGS => ['label' => 'View audit logs', 'group' => 'Admin access'],
            self::VIEW_ORDERS => ['label' => 'View orders', 'group' => 'Orders'],
            self::MANAGE_ORDERS => ['label' => 'Assign drivers and update orders', 'group' => 'Orders'],
            self::MANAGE_DRIVERS => ['label' => 'Approve and suspend drivers', 'group' => 'Drivers'],
            self::VIEW_FEES => ['label' => 'View platform fees', 'group' => 'Finance'],
            self::MANAGE_PAYMENTS => ['label' => 'Review driver payment submissions', 'group' => 'Finance'],
            self::MANAGE_SETTINGS => ['label' => 'Manage pricing and platform settings', 'group' => 'Settings'],
            self::MANAGE_MARKETPLACE => ['label' => 'Manage suppliers, stores, categories, and products', 'group' => 'Marketplace'],
            self::MODERATE_REVIEWS => ['label' => 'Moderate marketplace reviews', 'group' => 'Marketplace'],
            self::MANAGE_PURIFIED_WATER_PRODUCTS => ['label' => 'Manage purified water suppliers and products', 'group' => 'Settings'],
            self::MANAGE_FEEDBACK => ['label' => 'Manage feedback inbox', 'group' => 'Support'],
            self::MANAGE_SUPPORT => ['label' => 'Reply to support tickets', 'group' => 'Support'],
        ];
    }

    /**
     * @return string[]
     */
    public static function names(): array
    {
        return array_keys(self::catalogue());
    }

    /**
     * @return array<string, string[]>
     */
    public static function defaultAdminTypes(): array
    {
        return [
            self::ROLE_SUPER_ADMIN => self::names(),
            'Operations Admin' => [
                self::VIEW_DASHBOARD,
                self::VIEW_USERS,
                self::MANAGE_USERS,
                self::VIEW_ORDERS,
                self::MANAGE_ORDERS,
                self::MANAGE_DRIVERS,
                self::MANAGE_MARKETPLACE,
                self::MODERATE_REVIEWS,
                self::MANAGE_PURIFIED_WATER_PRODUCTS,
                self::MANAGE_FEEDBACK,
                self::MANAGE_SUPPORT,
            ],
            'Finance Admin' => [
                self::VIEW_DASHBOARD,
                self::VIEW_ORDERS,
                self::VIEW_FEES,
                self::MANAGE_PAYMENTS,
            ],
            'Support Admin' => [
                self::VIEW_DASHBOARD,
                self::VIEW_USERS,
                self::VIEW_ORDERS,
                self::MANAGE_FEEDBACK,
                self::MANAGE_SUPPORT,
            ],
            'Viewer Admin' => [
                self::VIEW_DASHBOARD,
                self::VIEW_USERS,
                self::VIEW_ORDERS,
                self::VIEW_FEES,
            ],
        ];
    }
}
