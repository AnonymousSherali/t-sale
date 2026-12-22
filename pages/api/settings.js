import Setting from '@/models/Setting';
import { adminRoute, pickFields } from '@/lib/apiHelpers';

const SETTING_FIELDS = ['shopName', 'phone', 'address', 'email', 'currency', 'lowStockThreshold'];

async function read(req, res) {
  const settings = await Setting.findOne({}).lean();
  res.status(200).json({ success: true, data: settings || {} });
}

async function update(req, res) {
  // A single settings document per install; upsert keeps it that way.
  const settings = await Setting.findOneAndUpdate(
    {},
    { $set: pickFields(req.body, SETTING_FIELDS) },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.status(200).json({ success: true, data: settings });
}

export default adminRoute({ GET: read, PUT: update });
