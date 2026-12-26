export interface SourceCatalogCategory {
  slug: string;
  name_ar: string;
  name_en: string;
  description: string;
  source_image: string;
  sort_order: number;
}

export type ProductPricingMode = 'fixed' | 'by_gram' | 'cashier_priced';

export interface SourceCatalogItem {
  /** Exact POS item number from the source image, or explicit REVIEW placeholder if cropped */
  item_code: string;
  name_ar: string;
  /** Exact numeric price as shown in POS image (null if sold by gram / cashier-priced) */
  price: number | null;
  /** Pricing mode: fixed (standard price), by_gram (customer selects grams, cashier prices at settlement), cashier_priced */
  pricing_mode?: ProductPricingMode;
  /** Raw text of price as shown in image for auditability */
  raw_price_text?: string;
  /** True when quarantined for manual review */
  needs_review?: boolean;
  review_reason?: string;
}

export interface SourceCatalogSheet {
  category: SourceCatalogCategory;
  items: SourceCatalogItem[];
}
