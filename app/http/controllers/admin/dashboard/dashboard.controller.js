const Controller = require("../../controller");
const { StatusCodes: HttpStatus } = require("http-status-codes");
const { CategoryModel } = require("../../../../models/category");
const { CouponModel } = require("../../../../models/coupon");
const { PaymentModel } = require("../../../../models/payment");
const { ProductModel } = require("../../../../models/product");
const { UserModel } = require("../../../../models/user");
const { BranchModel } = require("../../../../models/branch");
const {
  CATEGORY_TYPES,
  ORDER_STATUSES,
} = require("../../../../../utils/constants");

class DashboardController extends Controller {
  async getSummary(req, res) {
    const statusValues = Object.values(ORDER_STATUSES);

    const [
      products,
      categories,
      users,
      branches,
      coupons,
      orders,
      orderSummary,
    ] = await Promise.all([
      ProductModel.countDocuments(),
      CategoryModel.countDocuments({ type: CATEGORY_TYPES.PRODUCT }),
      UserModel.countDocuments(),
      BranchModel.countDocuments(),
      CouponModel.countDocuments(),
      PaymentModel.countDocuments(),
      PaymentModel.aggregate([
        {
          $group: {
            _id: "$orderStatus",
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const orderStatusCounts = Object.fromEntries(
      statusValues.map((status) => [status, 0]),
    );

    orderSummary.forEach(({ _id, count }) => {
      if (_id in orderStatusCounts) orderStatusCounts[_id] = count;
    });

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        counts: {
          products,
          categories,
          users,
          branches,
          coupons,
          orders,
        },
        orderStatusCounts,
      },
    });
  }
}

module.exports = {
  DashboardController: new DashboardController(),
};
