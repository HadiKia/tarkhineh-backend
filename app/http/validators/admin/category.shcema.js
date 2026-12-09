const Joi = require("joi");
const createHttpError = require("http-errors");
const {
  CATEGORY_TYPES,
  MongoIDPattern,
  PRODUCT_CATEGORY_TYPES,
} = require("../../../../utils/constants");

const addCategorySchema = Joi.object({
  title: Joi.string()
    .required()
    .min(3)
    .max(100)
    .error(createHttpError.BadRequest("عنوان فارسی دسته بندی صحیح نمیباشد")),
  englishTitle: Joi.string()
    .required()
    .min(3)
    .max(100)
    .error(
      createHttpError.BadRequest("عنوان انگلیسی دسته بندی صیحیح نمی باشد")
    ),
  description: Joi.string()
    .required()
    .min(3)
    .max(200)
    .error(createHttpError.BadRequest("توضیحات دسته بندی صحیح نمی باشد")),
  type: Joi.string()
    .required()
    .valid(...Object.values(CATEGORY_TYPES))
    .error(createHttpError.BadRequest("نوع دسته بندی صحیح نمی باشد")),
  productType: Joi.when("type", {
    is: CATEGORY_TYPES.PRODUCT,
    then: Joi.string()
      .required()
      .valid(...Object.values(PRODUCT_CATEGORY_TYPES))
      .error(createHttpError.BadRequest("نوع دسته بندی محصول صحیح نمی باشد")),
    otherwise: Joi.string()
      .valid(...Object.values(PRODUCT_CATEGORY_TYPES))
      .allow(null, "")
      .error(createHttpError.BadRequest("نوع دسته بندی محصول صحیح نمی باشد")),
  }),
  parent: Joi.string()
    .allow("")
    .pattern(MongoIDPattern)
    .error(createHttpError.BadRequest("شناسه ارسال شده صحیح نمیباشد")),
});

const updateCategorySchema = Joi.object({
  title: Joi.string()
    .min(3)
    .max(100)
    .error(createHttpError.BadRequest("عنوان فارسی دسته بندی صحیح نمیباشد")),
  englishTitle: Joi.string()
    .min(3)
    .max(100)
    .error(
      createHttpError.BadRequest("عنوان انگلیسی دسته بندی صیحیح نمی باشد")
    ),
  description: Joi.string()
    .required()
    .min(3)
    .max(200)
    .error(createHttpError.BadRequest("توضیحات دسته بندی صحیح نمی باشد")),
  type: Joi.string()
    .required()
    .valid(...Object.values(CATEGORY_TYPES))
    .error(createHttpError.BadRequest("نوع دسته بندی صحیح نمی باشد")),
  productType: Joi.when("type", {
    is: CATEGORY_TYPES.PRODUCT,
    then: Joi.string()
      .required()
      .valid(...Object.values(PRODUCT_CATEGORY_TYPES))
      .error(createHttpError.BadRequest("نوع دسته بندی محصول صحیح نمی باشد")),
    otherwise: Joi.string()
      .valid(...Object.values(PRODUCT_CATEGORY_TYPES))
      .allow(null, "")
      .error(createHttpError.BadRequest("نوع دسته بندی محصول صحیح نمی باشد")),
  }),
  parent: Joi.string()
    .allow("")
    .pattern(MongoIDPattern)
    .error(createHttpError.BadRequest("شناسه ارسال شده صحیح نمیباشد")),
  existingImage: Joi.string()
    .allow("", null)
    .error(createHttpError.BadRequest("تصویر موجود صحیح نمی باشد")),
});

const reorderCategoriesSchema = Joi.object({
  ids: Joi.array()
    .items(
      Joi.string()
        .pattern(MongoIDPattern)
        .error(createHttpError.BadRequest("شناسه ارسال شده صحیح نمیباشد"))
    )
    .min(1)
    .required()
    .error(createHttpError.BadRequest("لیست شناسه‌ها صحیح نمی باشد")),
});

module.exports = {
  addCategorySchema,
  updateCategorySchema,
  reorderCategoriesSchema,
};
