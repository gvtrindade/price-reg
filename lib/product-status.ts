export enum ProductStatus {
  ADDED = "added",
  REGISTERED = "registered",
  PROCESSED = "processed",
  ERROR = "error",
  NOT_FOUND = "not_found",
  QUEUED = "queued",
  PRINTING = "printing",
  PRINTED = "printed",
  SOLD = "sold",
  DELETED = "deleted",
}

export const PRODUCT_STATUS_LABEL_KEYS: Record<ProductStatus, string> = {
  [ProductStatus.ADDED]: "added",
  [ProductStatus.REGISTERED]: "registered",
  [ProductStatus.PROCESSED]: "processed",
  [ProductStatus.ERROR]: "error",
  [ProductStatus.NOT_FOUND]: "notFound",
  [ProductStatus.QUEUED]: "queued",
  [ProductStatus.PRINTING]: "printing",
  [ProductStatus.PRINTED]: "printed",
  [ProductStatus.SOLD]: "sold",
  [ProductStatus.DELETED]: "deleted",
};

export const REPROCESSABLE_STATUSES: readonly string[] = [
  ProductStatus.ADDED,
  ProductStatus.REGISTERED,
  ProductStatus.PROCESSED,
  ProductStatus.ERROR,
  ProductStatus.NOT_FOUND,
];

export const PROCESSING_STATUSES: readonly string[] = [
  ProductStatus.ADDED,
  ProductStatus.REGISTERED,
  ProductStatus.PROCESSED,
  ProductStatus.ERROR,
  ProductStatus.NOT_FOUND,
];

export const PRINTING_QUEUED_STATUSES: readonly string[] = [
  // "processed" products are valued but have no external id yet: the printer
  // service reserves it at print time. "registered" is kept for products that
  // were printed/reserved before that moved to the printer service.
  ProductStatus.REGISTERED,
  ProductStatus.PROCESSED,
  ProductStatus.QUEUED,
];

export const PRINTING_IN_PROGRESS_STATUSES: readonly string[] = [
  ProductStatus.PRINTING,
];

export const PRINTING_DONE_STATUSES: readonly string[] = [
  ProductStatus.PRINTED,
];

export const EDITABLE_PRODUCT_STATUSES: readonly string[] = [
  ProductStatus.ADDED,
  ProductStatus.REGISTERED,
  ProductStatus.PROCESSED,
  ProductStatus.ERROR,
  ProductStatus.NOT_FOUND,
  ProductStatus.SOLD,
];
