import type { SiteBrandService } from "@/modules/brand/site-brand.service.js";
import type { ProductImagePublic } from "@/modules/catalog/products/product.service.js";
import { displayUrl, getCompletedUpload, toPublicMedia } from "@/modules/upload/index.js";

/** The trust slide appended to product galleries, minus its per-product sortIndex. */
export type TrustGallerySlide = Omit<ProductImagePublic, "sortIndex">;

/** Loads the configured trust slide once (two lookups). Returns null when none is set. */
export async function resolveTrustGallerySlide(
    siteBrand: SiteBrandService,
): Promise<TrustGallerySlide | null> {
    const slide = await siteBrand.getProductTrustGallerySlide();
    if (!slide) {
        return null;
    }
    const upload = await getCompletedUpload(slide.uploadId);
    return {
        ...toPublicMedia(upload),
        uploadId: slide.uploadId,
        url: displayUrl(upload),
        role: "trust",
    };
}

/** Appends an already-resolved trust slide to one product's images (no I/O). */
export function withTrustGallerySlide(
    images: ProductImagePublic[],
    slide: TrustGallerySlide | null,
): ProductImagePublic[] {
    if (!slide) {
        return images;
    }
    if (images.some((item) => item.uploadId === slide.uploadId)) {
        return images;
    }
    const maxSort = images.reduce((max, item) => Math.max(max, item.sortIndex), -1);
    return [...images, { ...slide, sortIndex: maxSort + 1 }];
}

export async function appendTrustGallerySlide(
    images: ProductImagePublic[],
    siteBrand: SiteBrandService,
): Promise<ProductImagePublic[]> {
    return withTrustGallerySlide(images, await resolveTrustGallerySlide(siteBrand));
}
