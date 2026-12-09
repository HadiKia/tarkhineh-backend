const mongoose = require("mongoose");
const ObjectId = mongoose.Schema.Types.ObjectId;

const ReviewSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true },
    rating: { type: Number, required: true, min: 0.5, max: 5 },
  },
  { timestamps: true }
);

const ProductSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    category: { type: ObjectId, ref: "Category", required: true },
    images: { type: [String], default: [] },
    price: { type: Number, required: true },
    offPrice: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    rating: { type: Number, required: true, default: 0 },
    numReviews: { type: Number, required: true, default: 0 },
    countInStock: { type: Number, required: true, default: 0 },
    likes: { type: [ObjectId], ref: "User", default: [] },
    reviews: { type: [ReviewSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
    },
  }
);

ProductSchema.virtual("imageUrls").get(function () {
  if (!this.images?.length) return [];
  return this.images.map((img) => `${process.env.SERVER_URL}/${img}`);
});

ProductSchema.virtual("mainImageUrl").get(function () {
  if (!this.images?.length) return null;
  return `${process.env.SERVER_URL}/${this.images[0]}`;
});

ProductSchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.imageUrls = this.imageUrls;
  obj.mainImageUrl = this.mainImageUrl;
  delete obj.images;
  return obj;
};

ProductSchema.index(
  { title: "text", description: "text" },
  { weights: { title: 5, description: 1 }, name: "product_text_search" }
);


module.exports = {
  ProductModel: mongoose.model("Product", ProductSchema),
};
