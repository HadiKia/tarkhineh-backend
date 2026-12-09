const Joi = require("joi");
const createHttpError = require("http-errors");

const phoneNumberPattern = /^09[0-9]{9}$/;

const addressItemSchema = Joi.object({
  title: Joi.string()
    .min(2)
    .max(50)
    .required()
    .error(createHttpError.BadRequest("عنوان آدرس صحیح نمی باشد")),
  address: Joi.string()
    .min(5)
    .max(500)
    .required()
    .error(createHttpError.BadRequest("متن آدرس صحیح نمی باشد")),
  isSelfReceiver: Joi.boolean()
    .required()
    .error(createHttpError.BadRequest("مقدار isSelfReceiver باید true یا false باشد")),

  phoneNumber: Joi.string()
    .length(11)
    .pattern(phoneNumberPattern)
    .allow("", null)
    .error(createHttpError.BadRequest("شماره موبایل وارد شده صحیح نمیباشد"))
    .when("isSelfReceiver", {
      is: true,
      then: Joi.string()
        .length(11)
        .pattern(phoneNumberPattern)
        .required()
        .error(
          createHttpError.BadRequest("شماره موبایل گیرنده الزامی میباشد")
        ),
    }),

  receiverName: Joi.string()
    .min(2)
    .max(50)
    .allow("", null)
    .error(createHttpError.BadRequest("نام گیرنده صحیح نمی باشد"))
    .when("isSelfReceiver", {
      is: false,
      then: Joi.string()
        .min(2)
        .max(50)
        .required()
        .error(createHttpError.BadRequest("نام گیرنده الزامی میباشد")),
    }),

  receiverPhoneNumber: Joi.string()
    .length(11)
    .pattern(phoneNumberPattern)
    .allow("", null)
    .error(
      createHttpError.BadRequest("شماره موبایل گیرنده وارد شده صحیح نمیباشد")
    )
    .when("isSelfReceiver", {
      is: false,
      then: Joi.string()
        .length(11)
        .pattern(phoneNumberPattern)
        .required()
        .error(
          createHttpError.BadRequest("شماره موبایل گیرنده الزامی میباشد")
        ),
    }),
});

module.exports = {
  addressItemSchema,
};
