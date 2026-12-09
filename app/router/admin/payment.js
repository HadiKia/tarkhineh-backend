const router = require("express").Router();
const expressAsyncHandler = require("express-async-handler");
const {
  PaymentController,
} = require("../../http/controllers/payment/payment.controller");

router.get("/list", expressAsyncHandler(PaymentController.getListOfPayments));
router.patch(
  "/:id/status",
  expressAsyncHandler(PaymentController.updateOrderStatus),
);
router.get("/:id", expressAsyncHandler(PaymentController.getOnePayment));

module.exports = {
  paymentAdminRoutes: router,
};
