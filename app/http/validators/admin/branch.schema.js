const Joi = require("joi");
const createHttpError = require("http-errors");

const phoneNumber = Joi.string()
  .trim()
  .min(3)
  .max(30)
  .error(createHttpError.BadRequest("شماره تلفن صحیح نمی‌باشد"));

const branchFields = {
  title: Joi.string()
    .trim()
    .min(3)
    .max(100)
    .error(createHttpError.BadRequest("عنوان شعبه صحیح نمی‌باشد")),
  phoneNumber1: phoneNumber
    .required()
    .error(createHttpError.BadRequest("شماره تلفن اول صحیح نمی‌باشد")),
  phoneNumber2: phoneNumber
    .allow("")
    .error(createHttpError.BadRequest("شماره تلفن دوم صحیح نمی‌باشد")),
  address: Joi.string()
    .trim()
    .min(3)
    .max(500)
    .required()
    .error(createHttpError.BadRequest("آدرس شعبه صحیح نمی‌باشد")),
  workingHours: Joi.string()
    .trim()
    .min(3)
    .max(200)
    .required()
    .error(createHttpError.BadRequest("ساعات کاری شعبه صحیح نمی‌باشد")),
};

const addBranchSchema = Joi.object(branchFields);

const updateBranchSchema = Joi.object({
  title: branchFields.title,
  phoneNumber1: phoneNumber.error(
    createHttpError.BadRequest("شماره تلفن اول صحیح نمی‌باشد"),
  ),
  phoneNumber2: branchFields.phoneNumber2,
  address: branchFields.address,
  workingHours: branchFields.workingHours,
  existingImage: Joi.string()
    .allow("", null)
    .error(createHttpError.BadRequest("تصویر موجود صحیح نمی باشد")),
}).min(1);

module.exports = {
  addBranchSchema,
  updateBranchSchema,
};
