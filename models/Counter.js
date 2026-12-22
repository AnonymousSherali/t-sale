import mongoose from 'mongoose';

/** Named sequences. `$inc` is atomic, so two callers never get the same number. */
const CounterSchema = new mongoose.Schema({
  _id: String,
  seq: { type: Number, default: 0 },
});

export default mongoose.models.Counter || mongoose.model('Counter', CounterSchema);
