const Joi = require("joi");
const { ORDER_STATUSES } = require("../../../utils/constants");

const createPaymentSchema = Joi.object({
  deliveryMethod: Joi.string().valid("courier", "pickup").required(),
  addressId: Joi.string().when("deliveryMethod", {
    is: "courier",
    then: Joi.required(),
    otherwise: Joi.allow(null, ""),
  }),
  branchId: Joi.string().required(),
  note: Joi.string().trim().max(1000).allow("", null).default(""),
  paymentMethod: Joi.string().valid("online", "inPerson").required(),
  paymentGateway: Joi.string()
    .valid("saman", "mellat", "parsian")
    .when("paymentMethod", {
      is: "online",
      then: Joi.required(),
      otherwise: Joi.allow(null, ""),
    }),
});

const updateOrderStatusSchema = Joi.object({
  orderStatus: Joi.string()
    .valid(...Object.values(ORDER_STATUSES))
    .required(),
});

module.exports = { createPaymentSchema, updateOrderStatusSchema };
