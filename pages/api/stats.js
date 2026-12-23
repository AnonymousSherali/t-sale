import Order from '@/models/Order';
import Product from '@/models/Product';
import { adminRoute } from '@/lib/apiHelpers';
import { getShopSettings } from '@/lib/settings';
import { orderStatsPipeline, productStatsPipeline, summariseStats } from '@/lib/stats';

async function read(req, res) {
  const now = new Date();
  const settings = await getShopSettings();

  const [products, orders, recentOrders, lowStockList] = await Promise.all([
    Product.aggregate(productStatsPipeline(settings.lowStockThreshold)),
    Order.aggregate(orderStatsPipeline(now)),
    Order.find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .select('orderNumber customerName totalAmount status createdAt')
      .lean(),
    Product.find({ stock: { $lt: settings.lowStockThreshold } })
      .sort({ stock: 1, title: 1 })
      .limit(5)
      .select('title stock')
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    data: { ...settings, ...summariseStats(products, orders, now), recentOrders, lowStockList },
  });
}

export default adminRoute({ GET: read });
