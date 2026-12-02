/** Demo-only suggestions. These labels are descriptive, not stock or warranty rules. */
export const businessTypes = ['General retail', 'Clothing & fashion', 'Grocery & supermarket', 'Mobile phones & accessories', 'Computers & electronics', 'Stationery & books', 'Jewellery', 'Cosmetics & beauty', 'Bakery & food', 'Hardware', 'Other', 'Restaurant & cafe', 'Mobile & computer shop', 'Electronics'] as const;
const suggestions: Record<string, readonly string[]> = {
  'Clothing & fashion': ['Brand', 'Material', 'Style'],
  'Grocery & supermarket': ['Brand', 'Unit', 'Pack size', 'Expiry date'],
  'Mobile phones & accessories': ['Brand', 'Model', 'Storage', 'RAM', 'Warranty'],
  'Computers & electronics': ['Brand', 'Model', 'Processor', 'RAM', 'Storage', 'Warranty'],
  'Stationery & books': ['Brand', 'Unit', 'Pack size'],
  Jewellery: ['Material', 'Purity', 'Weight', 'Making charge'],
  'Cosmetics & beauty': ['Brand', 'Size', 'Batch', 'Expiry date'],
  'Bakery & food': ['Unit', 'Weight', 'Expiry date'],
  Hardware: ['Brand', 'Material', 'Unit'],
  'Restaurant & cafe': ['Unit', 'Ingredients', 'Dietary notes'],
  'Mobile & computer shop': ['Brand', 'Model', 'Storage', 'Warranty'],
  Electronics: ['Brand', 'Model', 'Warranty'],
};
export const suggestedFields = (businessType: string): readonly string[] => suggestions[businessType] ?? ['Brand'];
