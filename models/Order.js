import mongoose from 'mongoose';
import { ORDER_STATUSES, DEFAULT_STATUS } from '@/lib/orderStatus';

const OrderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
});

const OrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },
    customerName: {
      type: String,
      maxlength: 200,
      required: [true, 'Mijoz ismi kiritilishi shart'],
      trim: true,
    },
    customerEmail: {
      type: String,
      maxlength: 200,
      trim: true,
    },
    customerPhone: {
      type: String,
      maxlength: 50,
      required: [true, 'Telefon raqami kiritilishi shart'],
      trim: true,
    },
    customerAddress: {
      type: String,
      maxlength: 500,
      required: [true, 'Manzil kiritilishi shart'],
      trim: true,
    },
    items: {
      type: [OrderItemSchema],
      required: true,
      validate: {
        validator: function (v) {
          return v && v.length > 0;
        },
        message: 'Buyurtmada kamida bitta mahsulot bo\'lishi kerak',
      },
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: DEFAULT_STATUS,
    },
    notes: {
      type: String,
      maxlength: 2000,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// The orders list sorts by date, optionally within one status.
OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.Order || mongoose.model('Order', OrderSchema);
