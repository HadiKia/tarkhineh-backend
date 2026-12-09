const mongoose = require("mongoose");

const BranchSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, unique: true, trim: true },
    phoneNumber1: {
      type: String,
      required: true,
      trim: true,
    },
    phoneNumber2: {
      type: String,
      default: null,
      trim: true,
    },
    address: { type: String, required: true, trim: true },
    workingHours: { type: String, required: true, trim: true },
    image: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
    },
  },
);

BranchSchema.virtual("imageUrl").get(function () {
  if (!this.image) return null;
  return `${process.env.SERVER_URL}/${this.image}`;
});

BranchSchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.imageUrl = this.imageUrl;
  delete obj.image;
  return obj;
};

BranchSchema.index({ title: "text", address: "text" });

module.exports = {
  BranchModel: mongoose.model("Branch", BranchSchema),
};
