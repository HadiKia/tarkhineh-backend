const createHttpError = require("http-errors");
const mongoose = require("mongoose");
const Controller = require("../controller");
const {
  getUserCartDetail,
  invoiceNumberGenerator,
  secretKeyGenerator,
} = require("../../../../utils/functions");
const { PaymentModel } = require("../../../models/payment");
const { UserModel } = require("../../../models/user");
const { CouponModel } = require("../../../models/coupon");
const { ProductModel } = require("../../../models/product");
const { BranchModel } = require("../../../models/branch");
const {
  createPaymentSchema,
  updateOrderStatusSchema,
} = require("../../validators/payment.schema");
const { StatusCodes: HttpStatus } = require("http-status-codes");
const {
  MongoIDPattern,
  ORDER_STATUSES,
} = require("../../../../utils/constants");

class PaymentController extends Controller {
  async createPayment(req, res) {
    const user = req.user;
    const payload = await createPaymentSchema.validateAsync(req.body);
    if (!user.cart?.products || user.cart?.products.length === 0)
      throw createHttpError.BadRequest("سبد خرید شما خالی میباشد");
    const cart = (await getUserCartDetail(user._id))?.[0];
    if (!cart?.payDetail)
      throw createHttpError.BadRequest("مشخصات پرداخت یافت نشد");

    const selectedAddress =
      payload.deliveryMethod === "courier"
        ? user.addresses?.find(
            (address) => address._id.toString() === payload.addressId,
          )
        : null;
    if (payload.deliveryMethod === "courier" && !selectedAddress)
      throw createHttpError.BadRequest("آدرس انتخاب‌شده معتبر نیست");

    const selectedBranch = await BranchModel.findById(payload.branchId).lean();
    if (!selectedBranch)
      throw createHttpError.BadRequest("شعبه انتخاب‌شده معتبر نیست");

    // getUserCartDetail intentionally removes the raw cart from its final output.
    // Read quantities from the authenticated user's current cart instead.
    const cartProducts = user.cart?.products || [];
    const productQuantities = new Map(
      cartProducts.map((item) => [item.productId.toString(), item.quantity]),
    );
    for (const product of cart.productDetail || []) {
      const quantity = productQuantities.get(product._id.toString()) || 0;
      if (quantity < 1 || product.countInStock < quantity)
        throw createHttpError.Conflict(
          `موجودی محصول «${product.title}» کافی نیست`,
        );
    }

    const shippingCost = payload.deliveryMethod === "courier" ? 100000 : 0;
    const amount = parseInt(cart?.payDetail?.totalPrice || 0) + shippingCost;
    const description = cart?.payDetail?.description;

    // Keep the existing immediate-success flow until a real gateway callback is configured.
    const [payment] = await PaymentModel.create([{
      invoiceNumber: invoiceNumberGenerator(),
      paymentDate: new Date(),
      amount,
      paymentMethod: payload.paymentMethod,
      paymentGateway: payload.paymentGateway || undefined,
      user: user._id,
      description,
      authority: secretKeyGenerator(),
      status: "COMPLETED",
      isPaid: true,
      orderStatus: ORDER_STATUSES.PREPARING,
      cart,
      checkout: {
        deliveryMethod: payload.deliveryMethod,
        address: selectedAddress || null,
        branch: selectedBranch || null,
        note: payload.note || "",
        shippingCost,
        paymentMethod: payload.paymentMethod,
        paymentGateway: payload.paymentGateway || null,
      },
    }]);

    for (const product of cart.productDetail || []) {
      const quantity = productQuantities.get(product._id.toString());
      await ProductModel.updateOne(
        { _id: product._id, countInStock: { $gte: quantity } },
        { $inc: { countInStock: -quantity } },
      );
    }

    await UserModel.updateOne(
      { _id: user._id },
      {
        $addToSet: { Products: { $each: cart?.payDetail?.productIds || [] } },
        $set: { "cart.products": [], "cart.coupon": null },
      }
    );

    if (cart?.coupon)
      await CouponModel.updateOne(
        { _id: cart?.coupon?._id },
        {
          $inc: { usageCount: 1 },
        }
      );

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "سفارش شما با موفقیت ثبت شد",
        payment: {
          _id: payment._id,
          invoiceNumber: payment.invoiceNumber,
          amount: payment.amount,
          status: payment.status,
          isPaid: payment.isPaid,
          orderStatus: payment.orderStatus,
        },
      },
    });
  }
  async getListOfPayments(req, res) {
    const payments = await PaymentModel.find({}).populate([
      {
        path: "user",
        model: "User",
        select: { name: 1, email: 1, phoneNumber: 1 },
      },
    ]);
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        payments,
      },
    });
  }
  async getOnePayment(req, res) {
    const { id } = req.params;

    if (!MongoIDPattern.test(id))
      throw createHttpError.BadRequest("شناسه سفارش صحیح نمی‌باشد");

    const payment = await PaymentModel.findOne({ _id: id }).populate([
      {
        path: "user",
        model: "User",
        select: { name: 1, email: 1, phoneNumber: 1 },
      },
    ]);
    if (!payment)
      throw createHttpError.NotFound("سفارشی با این مشخصات پیدا نشد");

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        payment,
      },
    });
  }

  async updateOrderStatus(req, res) {
    const { id } = req.params;

    if (!MongoIDPattern.test(id))
      throw createHttpError.BadRequest("شناسه سفارش صحیح نمی‌باشد");

    const { orderStatus } = await updateOrderStatusSchema.validateAsync(
      req.body,
    );
    const payment = await PaymentModel.findByIdAndUpdate(
      id,
      { $set: { orderStatus } },
      { new: true, runValidators: true },
    ).select("_id orderStatus");

    if (!payment)
      throw createHttpError.NotFound("سفارش مورد نظر یافت نشد");

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "وضعیت سفارش با موفقیت به‌روزرسانی شد",
        payment,
      },
    });
  }

  async getUserPayment(req, res) {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id))
      throw createHttpError.BadRequest("شناسه پرداخت صحیح نمی‌باشد");

    const payment = await PaymentModel.findOne({
      _id: id,
      user: req.user._id,
    }).lean();

    if (!payment)
      throw createHttpError.NotFound("سفارشی با این مشخصات پیدا نشد");

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: { payment },
    });
  }
}

module.exports = {
  PaymentController: new PaymentController(),
};
