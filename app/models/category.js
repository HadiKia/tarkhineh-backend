const mongoose = require("mongoose");
const {
  CATEGORY_TYPES,
  PRODUCT_CATEGORY_TYPES,
} = require("../../utils/constants");
const ObjectId = mongoose.Schema.Types.ObjectId;

const CategorySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, unique: true },
    englishTitle: { type: String, required: true, unique: true },
    description: { type: String, required: true, trim: true, lowercase: true },
    type: {
      type: String,
      enum: Object.values(CATEGORY_TYPES),
      default: CATEGORY_TYPES.PRODUCT,
      required: true,
    },
    productType: {
      type: String,
      enum: Object.values(PRODUCT_CATEGORY_TYPES),
      default: null,
    },
    parentId: {
      type: ObjectId,
      ref: "Category",
      default: null,
    },
    image: {
      type: String,
      default: null,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
    },
  }
);

CategorySchema.virtual("imageUrl").get(function () {
  if (!this.image) return null;
  return `${process.env.SERVER_URL}/${this.image}`;
});

CategorySchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.imageUrl = this.imageUrl;
  delete obj.image;
  return obj;
};

CategorySchema.index({ title: "text", englishTitle: "text" });

module.exports = {
  CategoryModel: mongoose.model("Category", CategorySchema),
};
