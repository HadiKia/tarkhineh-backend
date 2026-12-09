const Controller = require("../../controller");
const { StatusCodes: HttpStatus } = require("http-status-codes");
const createHttpError = require("http-errors");
const fs = require("fs");
const path = require("path");
const {
  addCategorySchema,
  updateCategorySchema,
  reorderCategoriesSchema,
} = require("../../../validators/admin/category.shcema");
const { CategoryModel } = require("../../../../models/category");
const {
  CATEGORY_TYPES,
  PRODUCT_CATEGORY_TYPES,
  STATIC_PRODUCT_FILTERS,
  MongoIDPattern,
} = require("../../../../../utils/constants");

class CategoryController extends Controller {
  removeImageFile(imagePath) {
    if (!imagePath) return;
    const absolutePath = path.join(__dirname, "../../../../public", imagePath);
    fs.unlink(absolutePath, () => {});
  }
  async getListOfCategories(req, res) {
    const { type, productType, parent } = req.query;
    const query = {};
    if (type) {
      if (!Object.values(CATEGORY_TYPES).includes(type))
        throw createHttpError.BadRequest("نوع دسته بندی صحیح نمی باشد");
      query.type = type;
    }
    if (productType) {
      if (!Object.values(PRODUCT_CATEGORY_TYPES).includes(productType))
        throw createHttpError.BadRequest("نوع دسته بندی محصول صحیح نمی باشد");
      query.type = CATEGORY_TYPES.PRODUCT;
      query.productType = productType;
    }
    if (parent) {
      if (!MongoIDPattern.test(parent))
        throw createHttpError.BadRequest("شناسه والد صحیح نمی باشد");
      query.parentId = parent;
    }
    const categories = await CategoryModel.find(query).sort({
      type: 1,
      productType: 1,
      order: 1,
      title: 1,
    });
    if (!categories)
      throw createHttpError.ServiceUnavailable("دسته بندی ها یافت نشد");

    const result = { categories };

    if (
      productType === PRODUCT_CATEGORY_TYPES.FOOD_GROUP &&
      parent
    ) {
      result.categories = categories.concat([
        {
          title: "پرفروش‌ترین",
          englishTitle: STATIC_PRODUCT_FILTERS.POPULAR,
          type: CATEGORY_TYPES.PRODUCT,
          productType: "static_filter",
          description: "مرتب سازی محصولات بر اساس محبوبیت",
        },
        {
          title: "اقتصادی‌ترین",
          englishTitle: STATIC_PRODUCT_FILTERS.ECONOMIC,
          type: CATEGORY_TYPES.PRODUCT,
          productType: "static_filter",
          description: "مرتب سازی محصولات بر اساس کمترین قیمت نهایی",
        },
      ]);
    }

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: result,
    });
  }
  async addNewCategory(req, res) {
    const { title, englishTitle, description, type, productType, parent } =
      await addCategorySchema.validateAsync(req.body);
    await this.findCategoryWithTitle(englishTitle);

    let parentId = null;
    if (productType === PRODUCT_CATEGORY_TYPES.FOOD_GROUP) {
      if (!parent)
        throw createHttpError.BadRequest(
          "برای ایجاد دسته بندی نوع گروه غذایی، والد الزامی است"
        );
      const parentCategory = await CategoryModel.findById(parent);
      if (!parentCategory)
        throw createHttpError.BadRequest("والد دسته بندی یافت نشد");
      if (parentCategory.productType !== PRODUCT_CATEGORY_TYPES.MEAL_COURSE)
        throw createHttpError.BadRequest(
          "والد دسته بندی باید از نوع دسته غذا باشد"
        );
      parentId = parentCategory._id;
    }

    if (productType === PRODUCT_CATEGORY_TYPES.MEAL_COURSE) {
      if (parent)
        throw createHttpError.BadRequest(
          "دسته بندی نوع وعده غذا نباید والد داشته باشد"
        );
      if (!req.file)
        throw createHttpError.BadRequest("تصویر برای وعده غذا الزامی است");
    } else if (req.file) {
      fs.unlink(req.file.path, () => {});
    }

    let image = null;
    if (productType === PRODUCT_CATEGORY_TYPES.MEAL_COURSE) {
      const now = new Date();
      const year = String(now.getFullYear());
      const month = String(now.getMonth() + 1).padStart(2, "0");
      image = `uploads/category/${year}/${month}/${req.file.filename}`;
    }

    const siblingFilter = {
      productType: type === CATEGORY_TYPES.PRODUCT ? productType : null,
      parentId,
    };
    const lastSibling = await CategoryModel.findOne(siblingFilter)
      .sort({ order: -1 })
      .select("order");

    const category = await CategoryModel.create({
      title,
      englishTitle,
      description,
      type,
      productType: type === CATEGORY_TYPES.PRODUCT ? productType : null,
      parentId,
      image,
      order: (lastSibling?.order ?? 0) + 1,
    });

    if (!category) throw createHttpError.InternalServerError("خطای داخلی");
    return res.status(HttpStatus.CREATED).json({
      statusCode: HttpStatus.CREATED,
      data: {
        message: "دسته بندی با موفقیت افزوده شد",
      },
    });
  }
  async findCategoryWithTitle(englishTitle) {
    const category = await CategoryModel.findOne({ englishTitle });
    if (category)
      throw createHttpError.BadRequest("دسته بندی با این عنوان وجود دارد.");
  }
  async checkExistCategory(id) {
    const category = await CategoryModel.findById(id);
    if (!category)
      throw createHttpError.BadRequest("دسته بندی با این عنوان وجود ندارد.");
    return category;
  }
  async updateCategory(req, res) {
    const { id } = req.params;
    const category = await this.checkExistCategory(id);
    const { title, englishTitle, type, productType, description, parent } =
      await updateCategorySchema.validateAsync(req.body);
    const existingImage = req.body.existingImage || null;
    const effectiveProductType =
      type === CATEGORY_TYPES.PRODUCT ? productType : null;
    if (
      effectiveProductType === PRODUCT_CATEGORY_TYPES.MEAL_COURSE &&
      !req.file &&
      !existingImage
    )
      throw createHttpError.BadRequest("تصویر برای وعده غذا الزامی است");
    const updatedFields = {
      title,
      englishTitle,
      type,
      productType: type === CATEGORY_TYPES.PRODUCT ? productType : null,
      description,
      image: category.image,
    };
    if (parent !== undefined) updatedFields.parentId = parent || null;
    if (
      effectiveProductType !== PRODUCT_CATEGORY_TYPES.MEAL_COURSE ||
      existingImage === ""
    ) {
      if (req.file) fs.unlink(req.file.path, () => {});
      updatedFields.image = null;
      if (category.image) this.removeImageFile(category.image);
    } else if (req.file) {
      const now = new Date();
      const year = String(now.getFullYear());
      const month = String(now.getMonth() + 1).padStart(2, "0");
      updatedFields.image = `uploads/category/${year}/${month}/${req.file.filename}`;
      this.removeImageFile(category.image);
    }
    const updateResult = await CategoryModel.updateOne(
      { _id: id },
      {
        $set: updatedFields,
      }
    );
    if (updateResult.matchedCount === 0)
      throw createHttpError.InternalServerError("به روزرسانی انجام نشد");
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "به روز رسانی با موفقیت انجام شد",
      },
    });
  }
  async reorderCategories(req, res) {
    const { ids } = await reorderCategoriesSchema.validateAsync(req.body);
    const uniqueIds = [...new Set(ids)];
    const categories = await CategoryModel.find({ _id: { $in: uniqueIds } });
    if (categories.length !== uniqueIds.length)
      throw createHttpError.BadRequest("برخی دسته بندی‌ها یافت نشدند");

    const [first] = categories;
    const sameGroup = categories.every(
      (category) =>
        String(category.productType) === String(first.productType) &&
        String(category.parentId) === String(first.parentId)
    );
    if (!sameGroup)
      throw createHttpError.BadRequest(
        "ترتیب فقط برای دسته بندی‌های هم‌سطح مجاز است"
      );

    await CategoryModel.bulkWrite(
      uniqueIds.map((id, index) => ({
        updateOne: {
          filter: { _id: id },
          update: { $set: { order: index + 1 } },
        },
      }))
    );

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "ترتیب دسته بندی‌ها با موفقیت به‌روزرسانی شد",
      },
    });
  }
  async removeCategory(req, res) {    const { id } = req.params;
    const category = await this.checkExistCategory(id);
    const categoriesToDelete = await CategoryModel.find({
      $or: [{ _id: category._id }, { parentId: category._id }],
    }).select("image");
    const deleteResult = await CategoryModel.deleteMany({
      $or: [{ _id: category._id }, { parentId: category._id }],
    });
    if (deleteResult.deletedCount === 0)
      throw createHttpError.InternalServerError("حدف دسته بندی انجام نشد");
    categoriesToDelete.forEach((item) => this.removeImageFile(item.image));
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "حذف دسته بندی با موفقیت انجام شد",
      },
    });
  }
  async getCategoryById(req, res) {
    const { id } = req.params;
    const category = await this.checkExistCategory(id);
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        category,
      },
    });
  }
}

module.exports = {
  CategoryController: new CategoryController(),
};
