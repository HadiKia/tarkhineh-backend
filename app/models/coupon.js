const mongoose = require("mongoose");
const ObjectId = mongoose.Schema.Types.ObjectId;

const CouponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    type: {
      type: String,
      required: true,
      default: "fixedCart",
      enum: ["fixedCart", "percent"],
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    }, // Percent value or one-time fixed discount for eligible cart items.
    expireDate: { type: Date, required: true, default: undefined },
    isActive: { type: Boolean, required: true, default: true },
    usageCount: { type: Number, required: true, default: 0 },
    usageLimit: { type: Number, required: true, min: 1 },
    productIds: {
      type: [ObjectId],
      ref: "Product",
      default: [],
    },
    categoryIds: {
      type: [ObjectId],
      ref: "Category",
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = {
  CouponModel: mongoose.model("Coupon", CouponSchema),
};
