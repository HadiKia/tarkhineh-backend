const Controller = require("../../controller");
const createHttpError = require("http-errors");
const { StatusCodes: HttpStatus } = require("http-status-codes");
const {
  addCouponSchema,
  updateCouponSchema,
} = require("../../../validators/admin/coupon.schema");
const { copyObject } = require("../../../../../utils/functions");
const { CouponModel } = require("../../../../models/coupon");
const { CategoryModel } = require("../../../../models/category");
const { ProductModel } = require("../../../../models/product");
const {
  CATEGORY_TYPES,
  PRODUCT_CATEGORY_TYPES,
} = require("../../../../../utils/constants");

class CouponController extends Controller {
  async addNewCoupon(req, res) {
    const data = await addCouponSchema.validateAsync(req.body);
    const {
      code,
      type,
      amount,
      usageLimit,
      expireDate,
      categoryIds,
    } = data;
    const productIds = await this.resolveProductIds(categoryIds);
    const coupon = await CouponModel.create({
      type,
      code,
      productIds,
      amount,
      usageLimit,
      expireDate: new Date(expireDate),
      categoryIds,
    });

    if (!coupon?._id)
      throw createHttpError.InternalServerError("کد تخفیف ثبت نشد");

    return res.status(HttpStatus.CREATED).json({
      statusCode: HttpStatus.CREATED,
      data: {
        message: "کد تخفیف با موفقیت ایجاد شد",
        coupon,
      },
    });
  }
  async updateCoupon(req, res) {
    const { id } = req.params;
    const coupon = await this.findCouponById(id);
    const data = await updateCouponSchema.validateAsync(req.body);

    const type =
      data.type ??
      (coupon.type === "percent" ? "percent" : "fixedCart");
    const amount = data.amount ?? coupon.amount;
    if (type === "percent" && amount > 100)
      throw createHttpError.BadRequest(
        "مقدار درصد کد تخفیف باید حداکثر ۱۰۰ باشد",
      );

    const updatedFields = { ...data, type };
    if (data.expireDate) updatedFields.expireDate = new Date(data.expireDate);
    if (data.categoryIds) {
      updatedFields.productIds = await this.resolveProductIds(data.categoryIds);
    }

    const updateResult = await CouponModel.updateOne(
      { _id: id },
      {
        $set: updatedFields,
      }
    );
    if (updateResult.matchedCount === 0)
      throw createHttpError.InternalServerError("کد تخفیف آپدیت نشد");
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "کد تخفیف با موفقیت آپدیت شد",
      },
    });
  }
  async removeCoupon(req, res) {
    const { id } = req.params;
    await this.findCouponById(id);
    const coupon = await CouponModel.findByIdAndDelete(id);
    if (!coupon._id)
      throw createHttpError.InternalServerError("کد تخفیف حذف نشد");
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "کد تخفیف با موفقیت حذف شد",
      },
    });
  }
  async getAllCoupons(req, res) {
    const coupons = await CouponModel.find({}).populate([
      {
        path: "productIds",
        model: "Product",
        select: { title: 1, slug: 1 },
      },
      {
        path: "categoryIds",
        model: "Category",
        select: { title: 1, englishTitle: 1, productType: 1, parentId: 1 },
      },
    ]);
    if (!coupons)
      throw createHttpError.InternalServerError("کد تخفیف پیدا نشد");
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        coupons: coupons.map((coupon) => this.normalizeCouponType(coupon)),
      },
    });
  }
  async getOneCoupon(req, res) {
    const { id } = req.params;
    const coupon = await CouponModel.findOne({ _id: id }).populate([
      {
        path: "productIds",
        model: "Product",
        select: { title: 1, slug: 1 },
      },
      {
        path: "categoryIds",
        model: "Category",
        select: { title: 1, englishTitle: 1, productType: 1, parentId: 1 },
      },
    ]);
    if (!coupon) throw createHttpError.InternalServerError("کد تخفیف پیدا نشد");
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        coupon: this.normalizeCouponType(coupon),
      },
    });
  }
  async findCouponById(id) {
    const coupon = await CouponModel.findById(id);
    if (!coupon)
      throw createHttpError.BadRequest("کد تخفیف با این مشخصات یافت نشد");
    return copyObject(coupon);
  }

  normalizeCouponType(coupon) {
    const normalizedCoupon = coupon.toObject();
    normalizedCoupon.type =
      normalizedCoupon.type === "percent" ? "percent" : "fixedCart";
    return normalizedCoupon;
  }

  async resolveProductIds(categoryIds) {
    const categories = await CategoryModel.find({
      _id: { $in: categoryIds },
      type: CATEGORY_TYPES.PRODUCT,
      productType: {
        $in: [
          PRODUCT_CATEGORY_TYPES.MEAL_COURSE,
          PRODUCT_CATEGORY_TYPES.FOOD_GROUP,
        ],
      },
    }).select("_id productType");

    if (categories.length !== categoryIds.length)
      throw createHttpError.BadRequest(
        "دسته بندی کد تخفیف باید از نوع وعده غذایی یا گروه غذایی باشد",
      );

    const mealCourseIds = categories
      .filter(
        (category) =>
          category.productType === PRODUCT_CATEGORY_TYPES.MEAL_COURSE,
      )
      .map((category) => category._id);
    const childCategories = mealCourseIds.length
      ? await CategoryModel.find({
          parentId: { $in: mealCourseIds },
          type: CATEGORY_TYPES.PRODUCT,
          productType: PRODUCT_CATEGORY_TYPES.FOOD_GROUP,
        }).select("_id")
      : [];
    const targetCategoryIds = [
      ...categories.map((category) => category._id),
      ...childCategories.map((category) => category._id),
    ];
    const products = await ProductModel.find({
      category: { $in: targetCategoryIds },
    }).select("_id");

    return products.map((product) => product._id);
  }
}

module.exports = {
  CouponController: new CouponController(),
};
