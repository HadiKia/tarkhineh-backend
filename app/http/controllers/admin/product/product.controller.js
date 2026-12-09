const Controller = require("../../controller");
const { StatusCodes: HttpStatus } = require("http-status-codes");
const mongoose = require("mongoose");
const {
  copyObject,
  deleteInvalidPropertyInObject,
} = require("../../../../../utils/functions");
const createHttpError = require("http-errors");
const ObjectId = mongoose.Types.ObjectId;
const { CategoryModel } = require("../../../../models/category");
const { UserModel } = require("../../../../models/user");
const { ProductModel } = require("../../../../models/product");
const {
  STATIC_PRODUCT_FILTERS,
  CATEGORY_TYPES,
  PRODUCT_CATEGORY_TYPES,
} = require("../../../../../utils/constants");
const {
  addProductSchema,
  changeCourseDiscountSchema,
  productListQuerySchema,
} = require("../../../validators/admin/product.schema");


function sanitizeSearchInput(search) {
  if (!search) return null;
  return search.trim().replace(/\s+/g, " ").substring(0, 100);
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

class ProductController extends Controller {
  async addNewProduct(req, res) {
    await addProductSchema.validateAsync(req.body);
    const {
      title,
      description,
      slug,
      category,
      price,
      discount = 0,
      offPrice,
      countInStock,
    } = req.body;

    if (!req.files || req.files.length === 0) {
      throw createHttpError.BadRequest("حداقل یک تصویر الزامی است");
    }

    const categoryDoc = await CategoryModel.findById(category);
    if (!categoryDoc)
      throw createHttpError.BadRequest("دسته بندی مورد نظر وجود ندارد");
    if (categoryDoc.type !== CATEGORY_TYPES.PRODUCT)
      throw createHttpError.BadRequest("دسته بندی باید از نوع محصول باشد");

    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const imagePaths = req.files.map((file) => {
      return `uploads/product/${year}/${month}/${file.filename}`;
    });

    const product = await ProductModel.create({
      title,
      description,
      slug,
      category,
      images: imagePaths,
      price,
      discount,
      offPrice,
      countInStock,
    });
    if (!product?._id)
      throw createHttpError.InternalServerError("محصول ثبت نشد");
    return res.status(HttpStatus.CREATED).json({
      statusCode: HttpStatus.CREATED,
      data: {
        message: "محصول با موفقیت ایجاد شد",
        product,
      },
    });
  }
  async getListOfProducts(req, res) {
    await productListQuerySchema.validateAsync(req.query, { abortEarly: false });
    let dbQuery = {};
    const user = req.user;
    const { search, category, sort, type, mealCourse, foodGroup } = req.query;
    const sanitizedSearch = sanitizeSearchInput(search);
    if (sanitizedSearch) {
      dbQuery["title"] = {
        $regex: escapeRegex(sanitizedSearch),
        $options: "i",
      };
    }

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    if (category) {
      const categories = category.split(",");
      const categoryDocs = await CategoryModel.find({
        englishTitle: { $in: categories },
      }).select("_id");
      if (categoryDocs.length !== categories.length)
        throw createHttpError.BadRequest("دسته بندی ارسال شده صحیح نمی باشد");
      const categoryIds = categoryDocs.map((item) => item._id);
      dbQuery["category"] = {
        $in: categoryIds,
      };
    }

    if (mealCourse || foodGroup) {
      const categoryIds = [];
      let mealCourseDoc = null;

      if (mealCourse) {
        mealCourseDoc = await CategoryModel.findOne({
          englishTitle: mealCourse,
          type: CATEGORY_TYPES.PRODUCT,
          productType: PRODUCT_CATEGORY_TYPES.MEAL_COURSE,
        }).select("_id");

        if (!mealCourseDoc)
          throw createHttpError.BadRequest("وعده غذایی ارسال شده صحیح نمی باشد");
      }

      if (foodGroup) {
        const foodGroupQuery = {
          englishTitle: foodGroup,
          type: CATEGORY_TYPES.PRODUCT,
          productType: PRODUCT_CATEGORY_TYPES.FOOD_GROUP,
        };
        if (mealCourseDoc) foodGroupQuery.parentId = mealCourseDoc._id;

        const foodGroupDoc = await CategoryModel.findOne(foodGroupQuery).select("_id");
        if (!foodGroupDoc)
          throw createHttpError.BadRequest("گروه غذایی ارسال شده صحیح نمی باشد");

        categoryIds.push(foodGroupDoc._id);
      } else if (mealCourseDoc) {
        const childCategories = await CategoryModel.find({
          parentId: mealCourseDoc._id,
          type: CATEGORY_TYPES.PRODUCT,
          productType: PRODUCT_CATEGORY_TYPES.FOOD_GROUP,
        }).select("_id");

        categoryIds.push(mealCourseDoc._id, ...childCategories.map((item) => item._id));
      }

      dbQuery["category"] = { $in: categoryIds };
    }

    const sortQuery = {};
    const selectedSort = sort || type;
    if (!selectedSort) sortQuery["createdAt"] = 1;
    else if (selectedSort === "latest") sortQuery["createdAt"] = -1;
    else if (selectedSort === "earliest") sortQuery["createdAt"] = 1;
    else if (selectedSort === STATIC_PRODUCT_FILTERS.ECONOMIC) {
      sortQuery["offPrice"] = 1;
      sortQuery["price"] = 1;
    }

    const projection = {};
    const [products, totalCount] = await Promise.all([
      ProductModel.find(dbQuery, projection)
        .populate([{ path: "category", select: { title: 1, englishTitle: 1 } }])
        .sort(sortQuery)
        .skip(skip)
        .limit(limit),
      ProductModel.countDocuments(dbQuery),
    ]);

    const transformedProducts = copyObject(products);

    const newProducts = transformedProducts.map((product) => {
      product.likesCount = product.likes.length;
      product.isLiked = false;
      if (!user) {
        product.isLiked = false;
        delete product.likes;
        return product;
      }
      if (product.likes.includes(user._id.toString())) {
        product.isLiked = true;
      }
      delete product.likes;
      return product;
    });
    if (selectedSort === STATIC_PRODUCT_FILTERS.POPULAR) {
      newProducts.sort((a, b) => b.likesCount - a.likesCount);
    }
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        products: newProducts,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      },
    });
  }
  async getProductById(req, res) {
    const { id: productId } = req.params;
    await this.findProductById(productId);
    const user = req.user;
    const product = await ProductModel.findById(productId).populate([
      {
        path: "category",
        model: "Category",
        select: {
          title: 1,
          englishTitle: 1,
        },
      },
    ]);

    const transformedProduct = copyObject(product);
    transformedProduct.likesCount = transformedProduct.likes.length;
    transformedProduct.isLiked = false;
    if (user) {
      if (transformedProduct.likes.includes(user._id.toString())) {
        transformedProduct.isLiked = true;
      }
    }
    delete transformedProduct.likes;

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        product: transformedProduct,
      },
    });
  }
  async getOneProductBySlug(req, res) {
    const { slug } = req.params;
    const user = req.user;
    const product = await ProductModel.findOne({ slug }).populate([
      {
        path: "category",
        model: "Category",
        select: {
          title: 1,
          englishTitle: 1,
        },
      },
    ]);

    if (!product)
      throw createHttpError.NotFound("دوره ای با این مشخصات یافت نشد");

    const transformedProduct = copyObject(product);
    transformedProduct.likesCount = transformedProduct.likes.length;
    transformedProduct.isLiked = false;
    if (user) {
      if (transformedProduct.likes.includes(user._id.toString())) {
        transformedProduct.isLiked = true;
      }
    }
    delete transformedProduct.likes;

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        product: transformedProduct,
      },
    });
  }
  async changeProductDiscountStatus(req, res) {
    const { id } = req.params;
    await this.findProductById(id);
    await changeCourseDiscountSchema.validateAsync(req.body);
    const { discount, offPrice } = req.body;
    const result = await ProductModel.updateOne(
      { _id: id },
      { $set: { discount, offPrice } }
    );
    if (result.modifiedCount > 0) {
      return res.status(HttpStatus.OK).json({
        statusCode: HttpStatus.OK,
        data: {
          message: "وضعیت تخفیف محصول فعال شد",
        },
      });
    }
    throw createHttpError.BadRequest("تغییر انجام نشد مجددا تلاش کنید");
  }
  async removeProduct(req, res) {
    const { id } = req.params;
    await this.findProductById(id);
    const deleteResult = await ProductModel.deleteOne({ _id: id });
    if (deleteResult.deletedCount == 0)
      throw createHttpError.InternalServerError("حدف محصول انجام نشد");
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "حذف محصول با موفقیت انجام شد",
      },
    });
  }
  async updateProduct(req, res) {
    const { id } = req.params;
    await this.findProductById(id);
    const data = copyObject(req.body);
    let blackListFields = ["bookmarks", "likes", "reviews"];
    deleteInvalidPropertyInObject(data, blackListFields);

    const newImagePaths = [];
    if (req.files && req.files.length > 0) {
      const now = new Date();
      const year = String(now.getFullYear());
      const month = String(now.getMonth() + 1).padStart(2, "0");
      req.files.forEach((file) => {
        newImagePaths.push(`uploads/product/${year}/${month}/${file.filename}`);
      });
    }

    const existingImages = Array.isArray(data.existingImages)
      ? data.existingImages
      : data.existingImages
        ? [data.existingImages]
        : [];

    if (newImagePaths.length > 0 || existingImages.length > 0) {
      data.images = [...existingImages, ...newImagePaths];
    } else if (data.images === "" || data.images === "null") {
      data.images = [];
    }

    delete data.imageLink;
    delete data.existingImages;

    const updateProductResult = await ProductModel.updateOne(
      { _id: id },
      {
        $set: data,
      }
    );
    if (!updateProductResult.modifiedCount)
      throw new createHttpError.InternalServerError(
        "به روزرسانی محصول انجام نشد"
      );

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "به روزرسانی با موفقیت انجام شد",
      },
    });
  }
  async likeProduct(req, res) {
    const { id: productId } = req.params;
    const user = req.user;

    const product = await this.findProductById(productId);

    const isCurrentlyLiked = product.likes.some(
      (id) => id.toString() === user._id.toString()
    );

    const updateProductQuery = isCurrentlyLiked
      ? { $pull: { likes: user._id } }
      : { $push: { likes: user._id } };

    const updateUserQuery = isCurrentlyLiked
      ? { $pull: { likedProducts: product._id } }
      : { $push: { likedProducts: product._id } };

    const [productUpdate, userUpdate] = await Promise.all([
      ProductModel.updateOne({ _id: productId }, updateProductQuery),
      UserModel.updateOne({ _id: user._id }, updateUserQuery),
    ]);

    if (productUpdate.modifiedCount === 0 || userUpdate.modifiedCount === 0)
      throw createHttpError.BadRequest("عملیات ناموفق بود.");

    const isLiked = !isCurrentlyLiked;
    const likesCount = isLiked
      ? product.likes.length + 1
      : product.likes.length - 1;

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: isLiked ? "مرسی بابت لایک تون" : "لایک شما برداشته شد",
        isLiked,
        likesCount,
      },
    });
  }
  async rateProduct(req, res) {
    const { id: productId } = req.params;
    const user = req.user;
    const { rating } = req.body;

    const product = await this.findProductById(productId);

    const existingReviewIndex = product.reviews.findIndex(
      (r) => r.user.toString() === user._id.toString()
    );

    if (existingReviewIndex > -1) {
      product.reviews[existingReviewIndex].rating = rating;
    } else {
      product.reviews.push({ user: user._id, rating });
    }

    const totalRating = product.reviews.reduce((sum, r) => sum + r.rating, 0);
    product.rating = totalRating / product.reviews.length;
    product.numReviews = product.reviews.length;

    await product.save();

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "امتیاز شما ثبت شد",
        rating: product.rating,
        numReviews: product.numReviews,
      },
    });
  }
  async findProductById(id) {
    if (!mongoose.isValidObjectId(id))
      throw createHttpError.BadRequest("شناسه محصول ارسال شده صحیح نمیباشد");
    const product = await ProductModel.findById(id);
    if (!product) throw createHttpError.NotFound("محصولی یافت نشد.");
    return product;
  }
}

module.exports = {
  ProductController: new ProductController(),
};
