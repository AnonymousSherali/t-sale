import Setting from '@/models/Setting';

export async function getShopSettings() {
  const settings = await Setting.findOne({}).lean();
  return {
    currency: settings?.currency || "so'm",
    lowStockThreshold: settings?.lowStockThreshold ?? 10,
  };
}
