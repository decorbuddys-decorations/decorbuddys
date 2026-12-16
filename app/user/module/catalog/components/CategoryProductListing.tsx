import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { isBackendCityId } from '@/lib/location-label';
import { CatalogListingToolbar } from '@/module/catalog/components/CatalogListingToolbar';
import { CatalogPriceFilterPanel } from '@/module/catalog/components/CatalogPriceFilterPanel';
import {

  CatalogProductGridSkeleton,
  CatalogNextPageSkeleton,
} from '@/module/catalog/components/CatalogProductGrid';
import {
  useCatalogListingQuery,
} from '@/module/catalog/hooks/use-catalog-listing-query';
import {
  CATALOG_SORT_DEFAULT,
  type CatalogSortId,
} from '@/module/catalog/lib/catalog-listing-sort';
import { SELECT_LOCATION_HREF } from '@/lib/select-location-route';
import { router } from 'expo-router';
import { useLocationStore } from '@/store/location.store';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { CatalogProductCard } from './CatalogProductCard';

type CategoryProductListingProps = {
  categoryIds: string[];
  /** Explore “All” — list every product in the city without categoryIds. */
  showAllProducts?: boolean;
  sectionTitle?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  header: React.ReactElement;
  paddingBottom: number;
  refreshCategories: () => Promise<unknown>;
};

export function CategoryProductListing({
  categoryIds,
  showAllProducts = false,
  sectionTitle = 'All packages',
  emptyTitle = 'No packages in this category yet',
  emptyDescription = 'Try another subcategory or browse all categories.',
  header, paddingBottom, refreshCategories,
}: CategoryProductListingProps) {
  const city = useLocationStore((s) => s.city);
  const pincode = useLocationStore((s) => s.pincode);
  const cityId = city?.id && isBackendCityId(city.id) ? city.id : undefined;
  const pincodeCode = pincode?.code?.replace(/\D/g, '').slice(0, 6) || undefined;
  const hasLocation = Boolean(pincodeCode || cityId);

  const categoryIdsKey = categoryIds.join(',');
  const listingFilterKey = showAllProducts ? 'all' : categoryIdsKey;

  const [sort, setSort] = useState<CatalogSortId>(CATALOG_SORT_DEFAULT);
  const [minPriceRupees, setMinPriceRupees] = useState<number | null>(null);
  const [maxPriceRupees, setMaxPriceRupees] = useState<number | null>(null);
  const [priceOpen, setPriceOpen] = useState(false);

  useEffect(() => {
    setSort(CATALOG_SORT_DEFAULT);
    setMinPriceRupees(null);
    setMaxPriceRupees(null);
    setPriceOpen(false);
  }, [listingFilterKey]);

  const { products: accumulated, total, priceFacet, isLoading, isFetching, isError,
    refresh, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } =
    useCatalogListingQuery({
    categoryIds: showAllProducts ? undefined : categoryIds,
    unfiltered: showAllProducts,
    sort,
    minPriceRupees,
    maxPriceRupees,
  });

  const facetMaxRupees = Math.round(priceFacet.maxPaise / 100);
  const priceRangeReady = priceFacet.maxPaise > 0;
  const priceActive = minPriceRupees != null || maxPriceRupees != null;

  const showInitialSkeleton = hasLocation && isLoading && accumulated.length === 0;
  const showEmpty =
    hasLocation && !showInitialSkeleton && !isLoading && accumulated.length === 0 && !isError;


  const appliedMaxRupees = useMemo(
    () => maxPriceRupees ?? (facetMaxRupees > 0 ? facetMaxRupees : null),
    [maxPriceRupees, facetMaxRupees],
  );

  function onSortChange(next: CatalogSortId) {
    setSort(next);
  }

  function onPriceApply(patch: { minRupees: number | null; maxRupees: number | null }) {
    setMinPriceRupees(patch.minRupees);
    setMaxPriceRupees(patch.maxRupees);
  }

  const listingHeader = !hasLocation ? (
      <View className="mx-5 rounded-2xl border border-dashed border-border px-6 py-10">
        <Text className="text-foreground text-center text-base font-semibold">Pick your city</Text>
        <Text className="text-muted-foreground mt-2 text-center text-sm">
          We need a serviceable city to show local prices.
        </Text>
        <Button
          className="mt-4 self-center rounded-full px-6"
          onPress={() => router.push(SELECT_LOCATION_HREF)}>
          <Text>Set delivery location</Text>
        </Button>
      </View>
  ) : (
    <View className="gap-4 px-5">
      {sectionTitle ? (
        <Text className="text-foreground text-lg font-semibold">{sectionTitle}</Text>
      ) : null}

      <CatalogListingToolbar
        total={total}
        sort={sort}
        loading={isLoading}
        onSortChange={onSortChange}
        onPricePress={() => setPriceOpen(true)}
        priceOpen={priceOpen}
        priceActive={priceActive}
        showPriceButton={priceRangeReady || priceActive || isLoading}
      />

      <CatalogPriceFilterPanel
        visible={priceOpen}
        facetMaxPaise={priceFacet.maxPaise}
        appliedMinRupees={minPriceRupees}
        appliedMaxRupees={appliedMaxRupees}
        disabled={isFetching}
        onClose={() => setPriceOpen(false)}
        onApply={onPriceApply}
      />

      {showInitialSkeleton ? <CatalogProductGridSkeleton /> : null}

      {isError && !accumulated.length ? (
        <View>
          <Text className="text-destructive py-6 text-center text-sm">Could not load products.</Text>
          <Button onPress={refresh}><Text>Retry</Text></Button>
        </View>
      ) : null}

      {showEmpty ? (
        <View className="rounded-2xl border border-dashed border-border px-6 py-12">
          <Text className="text-foreground text-center text-base font-semibold">{emptyTitle}</Text>
          <Text className="text-muted-foreground mt-2 text-center text-sm">{emptyDescription}</Text>
        </View>
      ) : null}

    </View>
  );

  const [refreshing, setRefreshing] = useState(false);
  async function onRefresh() {
    setRefreshing(true);
    try {
      await Promise.all([refreshCategories(), refresh()]);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <FlatList
      className="flex-1"
      data={hasLocation ? accumulated : []}
      keyExtractor={(product) => product.id}
      numColumns={2}
      columnWrapperStyle={{ paddingHorizontal: 20, gap: 10 }}
      contentContainerStyle={{ paddingTop: 12, paddingBottom, gap: 10 }}
      ListHeaderComponent={<View className="gap-4">{header}{listingHeader}</View>}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (hasNextPage && !isFetching && !isError) void fetchNextPage({ cancelRefetch: false });
      }}
      ListFooterComponent={isFetchingNextPage ? <CatalogNextPageSkeleton /> : isFetchNextPageError ? (
        <Button onPress={() => fetchNextPage({ cancelRefetch: false })}><Text>Retry loading more products</Text></Button>
      ) : null}
      renderItem={({ item }) => <View style={{ width: '48.5%' }}><CatalogProductCard product={item} layout="grid" /></View>}
    />
  );
}
