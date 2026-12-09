const mongoose = require("mongoose");
const createHttpError = require("http-errors");
const { StatusCodes: HttpStatus } = require("http-status-codes");
const Controller = require("../controller");
const { UserModel } = require("../../../models/user");
const { addressItemSchema } = require("../../validators/user/address.schema");

class AddressController extends Controller {
  async getAddresses(req, res) {
    const userId = req.user._id;
    const user = await UserModel.findById(userId, { addresses: 1 });

    if (!user) throw createHttpError.NotFound("حساب کاربری یافت نشد");

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "لیست آدرس‌ها با موفقیت دریافت شد",
        addresses: user.addresses,
      },
    });
  }

  async getAddress(req, res) {
    const userId = req.user._id;
    const { id: addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId))
      throw createHttpError.BadRequest("شناسه آدرس صحیح نمی باشد");

    const user = await UserModel.findOne(
      { _id: userId, "addresses._id": addressId },
      { "addresses.$": 1 },
    );

    if (!user || user.addresses.length === 0)
      throw createHttpError.NotFound("آدرس مورد نظر یافت نشد");

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "آدرس با موفقیت دریافت شد",
        address: user.addresses[0],
      },
    });
  }

  async addAddress(req, res) {
    const userId = req.user._id;
    await addressItemSchema.validateAsync(req.body);
    const { title, isSelfReceiver, phoneNumber, address } = req.body;

    const finalReceiverName = isSelfReceiver
      ? (req.user.name ?? req.user.phoneNumber)
      : req.body.receiverName;
    const finalReceiverPhoneNumber = isSelfReceiver
      ? req.user.phoneNumber
      : req.body.receiverPhoneNumber;

    const addResult = await UserModel.updateOne(
      { _id: userId },
      {
        $push: {
          addresses: {
            title,
            isSelfReceiver,
            phoneNumber,
            receiverName: finalReceiverName,
            receiverPhoneNumber: finalReceiverPhoneNumber,
            address,
          },
        },
      },
    );
    if (addResult.modifiedCount === 0)
      throw createHttpError.InternalServerError("آدرس جدید اضافه نشد");

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "آدرس جدید با موفقیت اضافه شد",
      },
    });
  }

  async updateAddress(req, res) {
    const userId = req.user._id;
    const { id: addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId))
      throw createHttpError.BadRequest("شناسه آدرس صحیح نمی باشد");

    await addressItemSchema.validateAsync(req.body);
    const { title, isSelfReceiver, phoneNumber, address } = req.body;

    const finalReceiverName = isSelfReceiver
      ? (req.user.name ?? req.user.phoneNumber)
      : req.body.receiverName;
    const finalReceiverPhoneNumber = isSelfReceiver
      ? req.user.phoneNumber
      : req.body.receiverPhoneNumber;

    const owner = await UserModel.findOne(
      { _id: userId, "addresses._id": addressId },
      { "addresses.$": 1 },
    );
    if (!owner) throw createHttpError.NotFound("آدرس مورد نظر یافت نشد");

    const updateResult = await UserModel.updateOne(
      { _id: userId, "addresses._id": addressId },
      {
        $set: {
          "addresses.$.title": title,
          "addresses.$.isSelfReceiver": isSelfReceiver,
          "addresses.$.phoneNumber": phoneNumber,
          "addresses.$.receiverName": finalReceiverName,
          "addresses.$.receiverPhoneNumber": finalReceiverPhoneNumber,
          "addresses.$.address": address,
        },
      },
    );
    if (updateResult.modifiedCount === 0)
      throw createHttpError.InternalServerError("آدرس ویرایش نشد");

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "آدرس با موفقیت ویرایش شد",
      },
    });
  }

  async deleteAddress(req, res) {
    const userId = req.user._id;
    const { id: addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId))
      throw createHttpError.BadRequest("شناسه آدرس صحیح نمی باشد");

    const deleteResult = await UserModel.updateOne(
      { _id: userId, "addresses._id": addressId },
      { $pull: { addresses: { _id: addressId } } },
    );
    if (deleteResult.modifiedCount === 0)
      throw createHttpError.BadRequest("آدرس مورد نظر یافت نشد");

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "آدرس با موفقیت حذف شد",
      },
    });
  }
}

module.exports = {
  AddressController: new AddressController(),
};
