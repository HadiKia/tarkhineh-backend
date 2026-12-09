const createError = require("http-errors");
const Joi = require("joi");
const { MongoIDPattern } = require("../../../../utils/constants");

const addProductSchema = Joi.object({
  title: Joi.string()
    .required()
    .min(3)
    .max(30)
    .error(createError.BadRequest("عنوان محصول صحیح نمیباشد")),
  description: Joi.string()
    .required()
    .error(createError.BadRequest("توضیحات ارسال شده صحیح نمیباشد")),
  slug: Joi.string()
    .required()
    .error(createError.BadRequest("اسلاگ ارسال شده صحیح نمیباشد")),
  countInStock: Joi.number()
    .required()
    .error(createError.BadRequest("موجودی محصول صحیح نمی باشد.")),
  category: Joi.string()
    .required()
    .regex(MongoIDPattern)
    .error(createError.BadRequest("دسته بندی مورد نظر  صحیح نمی باشد")),
  offPrice: Joi.number().error(
    createError.BadRequest("قیمت وارد شده صحیح نمیباشد")
  ),
  price: Joi.number()
    .required()
    .error(createError.BadRequest("قیمت وارد شده صحیح نمیباشد")),
  discount: Joi.number()
    .allow(0)
    .error(createError.BadRequest("تخفیف وارد شده صحیح نمیباشد")),
});

const changeCourseDiscountSchema = Joi.object({
  offPrice: Joi.number()
    .required()
    .error(createError.BadRequest("قیمت وارد شده صحیح نمیباشد")),
  discount: Joi.number()
    .required()
    .allow(0)
    .error(createError.BadRequest("تخفیف وارد شده صحیح نمیباشد")),
});

const rateProductSchema = Joi.object({
  rating: Joi.number()
    .min(0.5)
    .max(5)
    .required()
    .error(createError.BadRequest("امتیاز باید بین ۰.۵ تا ۵ باشد")),
});

const productListQuerySchema = Joi.object({
  search: Joi.string().max(100).trim().allow("", null),
  category: Joi.string().max(500).allow("", null),
  sort: Joi.string()
    .valid("latest", "earliest", "economic", "popular")
    .allow("", null),
  type: Joi.string()
    .valid("latest", "earliest", "economic", "popular")
    .allow("", null),
  mealCourse: Joi.string().max(100).allow("", null),
  foodGroup: Joi.string().max(100).allow("", null),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
});

module.exports = {
  addProductSchema,
  changeCourseDiscountSchema,
  rateProductSchema,
  productListQuerySchema,
};
