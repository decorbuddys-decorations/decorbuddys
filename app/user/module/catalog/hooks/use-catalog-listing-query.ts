import { listProductsForCatalogLocation } from '@/lib/catalog-location';
import { isBackendCityId } from '@/lib/location-label';
import { queryKeys } from '@/lib/query-keys';
import type { CatalogSortId } from '@/module/catalog/lib/catalog-listing-sort';
import {
  normalizeProduct,
  type HomeCatalogProduct,
} from '@/module/home/lib/home-catalog';
import { useLocationStore } from '@/store/location.store';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

export const CATALOG_LISTING_LIMIT = 24;
const LISTING_STALE_MS = 60_000;

export type CatalogPriceFacet = {
  minPaise: number;
  maxPaise: number;
};

export type CatalogListingResult = {
  items: HomeCatalogProduct[];
  rawCount: number;
  total: number;
  priceFacet: CatalogPriceFacet;
};

type UseCatalogListingQueryOptions = {
  enabled?: boolean;
  categoryIds?: string[];
  /** City-wide listing with no category filter (explore “All”). */
  unfiltered?: boolean;
  instantOnly?: boolean;
  sort: CatalogSortId;
  minPriceRupees?: number | null;
  maxPriceRupees?: number | null;

  limit?: number;
};

export function useCatalogListingQuery({
  enabled = true,
  categoryIds,
  unfiltered = false,
  instantOnly = false,
  sort,
  minPriceRupees,
  maxPriceRupees,
  limit = CATALOG_LISTING_LIMIT,
}: UseCatalogListingQueryOptions) {
  const city = useLocationStore((s) => s.city);
  const pincode = useLocationStore((s) => s.pincode);
  const locationChosen = useLocationStore((s) => s.isLocationChosen());

  const cityId = city?.id && isBackendCityId(city.id) ? city.id : undefined;
  const pincodeCode = pincode?.code?.replace(/\D/g, '').slice(0, 6) || undefined;
  const hasLocation = locationChosen && Boolean(cityId);

  const categoryIdsKey = categoryIds?.length ? categoryIds.join(',') : '';
  const listingScopeKey = instantOnly ? 'instant' : unfiltered ? 'all' : categoryIdsKey;

  const client = useQueryClient();
  const queryKey = queryKeys.catalogListing(
      cityId,
      pincodeCode,
      listingScopeKey,
      sort,
      minPriceRupees ?? null,
      maxPriceRupees ?? null,
      limit,
      instantOnly,
    );
  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: 1,
    queryFn: async ({ pageParam: page }): Promise<CatalogListingResult> => {
      const minPricePaise =
        minPriceRupees != null && minPriceRupees > 0 ? minPriceRupees * 100 : undefined;
      const maxPricePaise =
        maxPriceRupees != null ? maxPriceRupees * 100 : undefined;

      const data = await listProductsForCatalogLocation({
        pincode: pincodeCode,
        cityId,
        categoryIds: categoryIds?.length ? categoryIds : undefined,
        instant: instantOnly,
        sort,
        minPricePaise,
        maxPricePaise,
        page,
        limit,
      });

      const payload = data as {
        items?: unknown[];
        total?: number;
        facets?: { price?: { minPaise?: number; maxPaise?: number } };
      };

      const items = (payload.items ?? [])
        .map(normalizeProduct)
        .filter(Boolean) as HomeCatalogProduct[];

      const price = payload.facets?.price;

      return {
        items,
        rawCount: payload.items?.length ?? 0,
        total: Number(payload.total ?? 0),
        priceFacet: {
          minPaise: Number(price?.minPaise ?? 0),
          maxPaise: Number(price?.maxPaise ?? 0),
        },
      };
    },
    getNextPageParam: (last, _pages, page) =>
      last.rawCount >= limit && page * limit < last.total ? page + 1 : undefined,
    enabled:
      enabled && hasLocation && (Boolean(categoryIdsKey) || instantOnly || unfiltered),
    staleTime: LISTING_STALE_MS,
  });
  const products = new Map<string, HomeCatalogProduct>();
  for (const page of query.data?.pages ?? []) {
    for (const item of page.items) products.set(item.id, item);
  }
  const first = query.data?.pages[0];
  return {
    ...query,
    products: [...products.values()],
    total: first?.total ?? 0,
    priceFacet: first?.priceFacet ?? { minPaise: 0, maxPaise: 0 },
    refresh: () => client.resetQueries({ queryKey, exact: true }),
  };
}
