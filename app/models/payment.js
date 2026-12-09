const mongoose = require("mongoose");
const ObjectId = mongoose.Schema.Types.ObjectId;
const { ORDER_STATUSES } = require("../../utils/constants");

const PaymentSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String },
    paymentMethod: { type: String, required: true, default: "ZARINPAL" },
    paymentGateway: { type: String, default: undefined },
    amount: { type: Number },
    description: { type: String, default: "بابت خرید محصول" },
    refId: { type: String, default: undefined },
    cardHash: { type: String, default: undefined },
    status: {
      type: String,
      default: "UNCOMPLETED",
      enum: ["UNCOMPLETED", "COMPLETED"],
    },
    orderStatus: {
      type: String,
      default: ORDER_STATUSES.PREPARING,
      enum: Object.values(ORDER_STATUSES),
    },
    isPaid: { type: Boolean, default: false },
    authority: { type: String, default: undefined },
    user: { type: ObjectId, ref: "User", required: true },
    paymentDate: { type: Date },
    cart: { type: Object, default: {} },
    checkout: { type: Object, default: {} },
  },

  {
    timestamps: true,
  }
);

module.exports = {
  PaymentModel: mongoose.model("Payment", PaymentSchema),
};
