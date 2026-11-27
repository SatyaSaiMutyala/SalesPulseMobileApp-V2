/** ₹ with Indian digit grouping, rounded to the rupee. */
export const INR = (value?: number | null): string =>
  '₹' + Math.round(value || 0).toLocaleString('en-IN');

/** Whole number with Indian digit grouping. */
export const NUM = (value?: number | null): string =>
  Math.round(value || 0).toLocaleString('en-IN');
