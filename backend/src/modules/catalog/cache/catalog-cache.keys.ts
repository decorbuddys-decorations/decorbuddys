import { CACHE_KEY_PREFIX } from "@/infrastructure/cache/cache.config.js";

const CATALOG_PREFIX = `${CACHE_KEY_PREFIX}catalog:`;

export const CATALOG_CACHE_TTL = {
    categoriesActiveTreeSeconds: 600,
    productDetailSeconds: 300,
    sectionsPublicSeconds: 180,
} as const;

export function catalogCategoriesActiveTreeKey(): string {
    return `${CATALOG_PREFIX}categories:active-tree`;
}

export const CATALOG_CATEGORIES_PREFIX = `${CATALOG_PREFIX}categories:`;

export const CATALOG_PRODUCT_DETAIL_PREFIX = `${CATALOG_PREFIX}product-detail:`;

export function catalogProductDetailKey(productId: string, cityId: string): string {
    return `${CATALOG_PRODUCT_DETAIL_PREFIX}${productId}:${cityId}`;
}

export function catalogProductDetailPrefixForProduct(productId: string): string {
    return `${CATALOG_PRODUCT_DETAIL_PREFIX}${productId}:`;
}

export const CATALOG_SECTIONS_PUBLIC_PREFIX = `${CATALOG_PREFIX}sections-public:`;

export function catalogSectionsPublicKey(cityId: string, pincode?: string): string {
    return `${CATALOG_SECTIONS_PUBLIC_PREFIX}${cityId}:${pincode?.trim() || "_"}`;
}
