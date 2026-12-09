const Joi = require("joi");
const createHttpError = require("http-errors");
const { MongoIDPattern } = require("../../../../utils/constants");

const amountSchema = Joi.number().integer().positive();

const couponFields = {
  code: Joi.string()
    .trim()
    .required()
    .min(5)
    .max(30)
    .error(createHttpError.BadRequest("کد تخفیف صحیح نمیباشد")),
  type: Joi.string()
    .required()
    .valid("fixedCart", "percent")
    .error(createHttpError.BadRequest("نوع کد تخفیف را به درستی وارد کنید")),
  amount: Joi.when("type", {
    is: "percent",
    then: amountSchema.max(100),
    otherwise: amountSchema,
  }).error(createHttpError.BadRequest("مقدار کد تخفیف را به درستی وارد کنید")),
  expireDate: Joi.date()
    .greater("now")
    .required()
    .error(createHttpError.BadRequest("مقدار کد تخفیف را به درستی وارد کنید")),
  usageLimit: Joi.number()
    .integer()
    .min(1)
    .required()
    .error(createHttpError.BadRequest("ظرفیت کد تخفیف را به درستی وارد کنید")),
  categoryIds: Joi.array()
    .items(Joi.string().required().regex(MongoIDPattern))
    .min(1)
    .required()
    .error(createHttpError.BadRequest("دسته بندی کد تخفیف صحیح نمی باشد")),
};

const addCouponSchema = Joi.object(couponFields);

const updateCouponSchema = Joi.object({
  code: couponFields.code.optional(),
  type: couponFields.type.optional(),
  amount: Joi.number().integer().positive().optional(),
  expireDate: couponFields.expireDate.optional(),
  usageLimit: couponFields.usageLimit.optional(),
  categoryIds: couponFields.categoryIds.optional(),
}).min(1);

module.exports = {
  addCouponSchema,
  updateCouponSchema,
};
