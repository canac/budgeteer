// 4+ digits so short numbers that are part of a name survive
const trailingNoise = /(?<noise>(?:\s+(?:(?<number>\S*\d{4}\S*)|(?<symbols>[^\s\p{L}\d]+)))+)$/u;

/** Strip trailing reference numbers, masked account numbers, and lone symbols from a bank vendor */
export function cleanVendor(vendor: string): string {
  return vendor.replace(trailingNoise, "");
}
