const Controller = require("../controller");
const {
  generateRandomNumber,
  toPersianDigits,
  setAccessToken,
  setRefreshToken,
  verifyRefreshToken,
  getUserCartDetail,
} = require("../../../../utils/functions");
const { toEnglishDigits } = require("../../../../utils/normalizeDigits");
const createError = require("http-errors");
const { UserModel } = require("../../../models/user");
const Kavenegar = require("kavenegar");
const CODE_EXPIRES = 90 * 1000; //90 seconds in miliseconds
const { StatusCodes: HttpStatus } = require("http-status-codes");
const path = require("path");
const { ROLES } = require("../../../../utils/constants");
const {
  getOtpSchema,
  checkOtpSchema,
  updateProfileSchema,
} = require("../../validators/user/user.schema");
const { getClearCookieOptions } = require("../../../../utils/functions");
const { PaymentModel } = require("../../../models/payment");

class userAuthController extends Controller {
  constructor() {
    super();
    this.code = 0;
    this.phoneNumber = null;
  }
  async getOtp(req, res) {
    let { phoneNumber } = req.body;

    if (!phoneNumber)
      throw createError.BadRequest("شماره موبایل معتبر را وارد کنید");

    phoneNumber = toEnglishDigits(phoneNumber).trim();
    await getOtpSchema.validateAsync({ phoneNumber });
    this.phoneNumber = phoneNumber;
    this.code = generateRandomNumber(6);

    const result = await this.saveUser(phoneNumber);
    if (!result) throw createError.Unauthorized("ورود شما انجام نشد.");

    // send OTP
    if (process.env.IS_TESTING_MODE_OTP) {
      return res.status(HttpStatus.OK).send({
        statusCode: HttpStatus.OK,
        data: {
          message: `کد تائید برای ورود تستی: ${this.code}`,
          expiresIn: CODE_EXPIRES,
          phoneNumber,
        },
      });
    } else {
      this.sendOTP(phoneNumber, res);
    }
  }
  async checkOtp(req, res) {
    const payload = {
      phoneNumber: toEnglishDigits(req.body.phoneNumber).trim(),
      otp: toEnglishDigits(req.body.otp).trim(),
    };
    await checkOtpSchema.validateAsync(payload);
    const { otp: code, phoneNumber } = payload;

    const user = await UserModel.findOne(
      { phoneNumber },
      { password: 0, refreshToken: 0, accessToken: 0 }
    );
    // .populate([
    //   {
    //     path: "Products",
    //     model: "Product",
    //     select: {
    //       title: 1,
    //       slug: 1,
    //       price: 1,
    //       icon: 1,
    //     },
    //     populate: [
    //       {
    //         // deeper
    //         path: "seller",
    //         model: "Seller",
    //         select: { name: 1, icon: 1 },
    //       },
    //     ],
    //   },
    // ]);

    if (!user) throw createError.NotFound("کاربری با این مشخصات یافت نشد");

    if (user.otp.code != code)
      throw createError.BadRequest("کد ارسال شده صحیح نمیباشد");

    if (new Date(`${user.otp.expiresIn}`).getTime() < Date.now())
      throw createError.BadRequest("کد اعتبار سنجی منقضی شده است");

    user.isVerifiedPhoneNumber = true;
    await user.save();

    // await setAuthCookie(res, user); // set httpOnly cookie
    await setAccessToken(res, user);
    await setRefreshToken(res, user);
    let WELLCOME_MESSAGE = `کد تایید شد، به ترخینه خوش آمدید`;
    if (!user.isActive)
      WELLCOME_MESSAGE = `کد تایید شد، لطفا اطلاعات خود را تکمیل کنید`;

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: WELLCOME_MESSAGE,
        user,
      },
    });
  }
  async saveUser(phoneNumber) {
    const otp = {
      code: this.code,
      expiresIn: Date.now() + CODE_EXPIRES,
    };

    const user = await this.checkUserExist(phoneNumber);
    if (user) return await this.updateUser(phoneNumber, { otp });

    return await UserModel.create({
      phoneNumber,
      otp,
      role: ROLES.USER,
    });
  }
  async checkUserExist(phoneNumber) {
    const user = await UserModel.findOne({ phoneNumber });
    return user;
  }
  async updateUser(phoneNumber, objectData = {}) {
    Object.keys(objectData).forEach((key) => {
      if (["", " ", 0, null, undefined, "0", NaN].includes(objectData[key]))
        delete objectData[key];
    });
    const updatedResult = await UserModel.updateOne(
      { phoneNumber },
      { $set: objectData }
    );
    return !!updatedResult.modifiedCount;
  }
  sendOTP(phoneNumber, res) {
    const kaveNegarApi = Kavenegar.KavenegarApi({
      apikey: `${process.env.KAVENEGAR_API_KEY}`,
    });
    kaveNegarApi.VerifyLookup(
      {
        receptor: phoneNumber,
        token: this.code,
        template: "registerVerify",
      },
      (response, status) => {
        console.log("kavenegar message status", status);
        if (response && status === 200)
          return res.status(HttpStatus.OK).send({
            statusCode: HttpStatus.OK,
            data: {
              message: `کد تائید برای شماره موبایل ${toPersianDigits(
                phoneNumber
              )} ارسال گردید`,
              expiresIn: CODE_EXPIRES,
              phoneNumber,
            },
          });

        return res.status(status).send({
          statusCode: status,
          message: "کد اعتبارسنجی ارسال نشد",
        });
      }
    );
  }
  async updateProfile(req, res) {
    const { _id: userId, isVerifiedPhoneNumber } = req.user;
    await updateProfileSchema.validateAsync(req.body);
    const { name, email, biography, phoneNumber, avatarUrl } = req.body;

    // If both name and email are provided (same fields that the former
    // /complete-profile endpoint required), treat this request as a
    // profile-completion: enforce the same rules and activate the account.
    const isCompleteProfile = Boolean(name && email);

    if (isCompleteProfile) {
      // 1. Verify that the user's phone number has been confirmed.
      if (!isVerifiedPhoneNumber)
        throw createError.Forbidden("شماره موبایل خود را تایید کنید.");

      // 2. Reject duplicate emails (excluding the current user).
      const duplicateUser = await UserModel.findOne({
        email,
        _id: { $ne: userId },
      });
      if (duplicateUser)
        throw createError.BadRequest(
          "کاربری با این ایمیل قبلا ثبت نام کرده است."
        );
    }

    const setData = { name, email, biography, phoneNumber };

    // Handle avatar upload
    if (req.file) {
      setData.avatar = `uploads/avatar/${req.file.filename}`;
    }

    // Handle avatar removal when avatarUrl is explicitly set to empty/null
    if (!req.file && (avatarUrl === "" || avatarUrl === "null")) {
      setData.avatar = null;
    }

    // Activate the account when completing the profile (name + email provided)
    if (isCompleteProfile) {
      setData.isActive = true;
    }

    // Remove undefined values so they don't overwrite existing data
    Object.keys(setData).forEach((key) => {
      if (setData[key] === undefined) delete setData[key];
    });

    // Use findOneAndUpdate when completing the profile so we can return the
    // updated user document and refresh the access/refresh tokens.
    if (isCompleteProfile) {
      const updatedUser = await UserModel.findOneAndUpdate(
        { _id: userId },
        { $set: setData },
        { new: true }
      );
      await setAccessToken(res, updatedUser);
      await setRefreshToken(res, updatedUser);

      return res.status(HttpStatus.OK).send({
        statusCode: HttpStatus.OK,
        data: {
          message: "اطلاعات شما با موفقیت تکمیل شد",
          user: updatedUser,
        },
      });
    }

    const updateResult = await UserModel.updateOne(
      { _id: userId },
      {
        $set: setData,
      }
    );
    if (updateResult.modifiedCount === 0)
      throw createError.BadRequest("اطلاعات ویرایش نشد");
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "اطلاعات با موفقیت آپدیت شد",
      },
    });
  }
  async refreshToken(req, res) {
    const userId = await verifyRefreshToken(req);
    const user = await UserModel.findById(userId);
    await setAccessToken(res, user);
    await setRefreshToken(res, user);
    return res.status(HttpStatus.OK).json({
      StatusCode: HttpStatus.OK,
      data: {
        user,
      },
    });
  }
  async getUserProfile(req, res) {
    const { _id: userId } = req.user;
    const user = await UserModel.findById(userId, { otp: 0 }).populate([
      {
        path: "likedProducts",
        populate: [
          { path: "category", select: { title: 1, englishTitle: 1, parentId: 1 } },
        ],
      },
    ]);
    const cart = (await getUserCartDetail(userId))?.[0] ?? null;
    const payments = await PaymentModel.find({ user: userId });
    if (!user) throw createError.NotFound("حساب کاربری یافت نشد");
    const userData = user.toJSON();

    userData.likedProducts = user.likedProducts.map((product) => {
      product = product.toJSON();
      product.likesCount = product.likes?.length || 0;
      product.isLiked = true;
      delete product.likes;
      return product;
    });

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        user: userData,
        payments,
        cart,
      },
    });
  }
  logout(req, res) {
    const cookieOptions = getClearCookieOptions();
    res.cookie("accessToken", "", cookieOptions);
    res.cookie("refreshToken", "", cookieOptions);

    return res.status(HttpStatus.OK).json({
      StatusCode: HttpStatus.OK,
      roles: null,
      auth: false,
    });
  }
}

module.exports = {
  UserAuthController: new userAuthController(),
};
