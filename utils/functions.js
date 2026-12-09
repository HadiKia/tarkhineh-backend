const createError = require("http-errors");
const JWT = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const { UserModel } = require("../app/models/user");
const mongoose = require("mongoose");
const moment = require("moment-jalali");
const crypto = require("crypto");

function secretKeyGenerator() {
  return crypto.randomBytes(32).toString("hex").toUpperCase();
}

function generateRandomNumber(length) {
  if (length === 5) {
    return Math.floor(10000 + Math.random() * 90000);
  }
  if (length === 6) {
    return Math.floor(100000 + Math.random() * 900000);
  }
}

function toPersianDigits(n) {
  const farsiDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return n.toString().replace(/\d/g, (x) => farsiDigits[parseInt(x)]);
}

function getCookieOptions(maxAge) {
  const isProduction = process.env.NODE_ENV === "production";
  // Production domain is not decided yet — only send `Domain` when an
  // explicit, real cookie domain is configured. Never send `Domain=localhost`
  // or a bare IP: browsers reject it and the session cookie is silently dropped.
  // Host-only cookies (no Domain attribute) work for both localhost and LAN IPs.
  const configuredDomain =
    process.env.COOKIE_DOMAIN || process.env.DOMAIN || "";
  const isHostOnly =
    !configuredDomain ||
    configuredDomain === "localhost" ||
    /^\d+\.\d+\.\d+\.\d+$/.test(configuredDomain);
  const options = {
    maxAge,
    httpOnly: true,
    signed: true,
    sameSite: "Lax",
    secure: isProduction ? true : false,
    path: "/",
  };
  if (isProduction && !isHostOnly) {
    options.domain = configuredDomain.startsWith(".")
      ? configuredDomain
      : `.${configuredDomain}`;
  }
  return options;
}

async function setAccessToken(res, user) {
  const cookieOptions = getCookieOptions(1000 * 60 * 60 * 24 * 1); // expires after 1 day
  res.cookie(
    "accessToken",
    await generateToken(user, "1d", process.env.ACCESS_TOKEN_SECRET_KEY),
    cookieOptions
  );
}

async function setRefreshToken(res, user) {
  const cookieOptions = getCookieOptions(1000 * 60 * 60 * 24 * 365); // expires after 1 year
  res.cookie(
    "refreshToken",
    await generateToken(user, "1y", process.env.REFRESH_TOKEN_SECRET_KEY),
    cookieOptions
  );
}

function getClearCookieOptions() {
  // Must mirror getCookieOptions (same path/domain/secure/sameSite),
  // otherwise browsers keep the original cookie and "logout" silently fails.
  const clearOptions = getCookieOptions(undefined);
  delete clearOptions.maxAge;
  return { ...clearOptions, maxAge: 1, expires: new Date(0) };
}

function generateToken(user, expiresIn, secret) {
  return new Promise((resolve, reject) => {
    const payload = {
      _id: user._id,
    };

    const options = {
      expiresIn,
    };

    JWT.sign(
      payload,
      secret || process.env.TOKEN_SECRET_KEY,
      options,
      (err, token) => {
        if (err) reject(createError.InternalServerError("خطای سروری"));
        resolve(token);
      }
    );
  });
}
function verifyRefreshToken(req) {
  const refreshToken = req.signedCookies["refreshToken"];
  if (!refreshToken) {
    throw createError.Unauthorized("لطفا وارد حساب کاربری خود شوید.");
  }
  const token = cookieParser.signedCookie(
    refreshToken,
    process.env.COOKIE_PARSER_SECRET_KEY
  );
  return new Promise((resolve, reject) => {
    JWT.verify(
      token,
      process.env.REFRESH_TOKEN_SECRET_KEY,
      async (err, payload) => {
        try {
          if (err)
            reject(createError.Unauthorized("لطفا حساب کاربری خود شوید"));
          const { _id } = payload;
          const user = await UserModel.findById(_id, {
            password: 0,
            otp: 0,
            resetLink: 0,
          });
          if (!user) reject(createError.Unauthorized("حساب کاربری یافت نشد"));
          return resolve(_id);
        } catch (error) {
          reject(createError.Unauthorized("حساب کاربری یافت نشد"));
        }
      }
    );
  });
}

async function getUserCartDetail(userId) {
  const cartDetail = await UserModel.aggregate([
    {
      $match: { _id: userId },
    },
    {
      $project: { cart: 1, name: 1 },
    },
    {
      $lookup: {
        from: "products",
        localField: "cart.products.productId",
        foreignField: "_id",
        as: "productDetail",
      },
    },
    {
      $lookup: {
        from: "coupons",
        localField: "cart.coupon",
        foreignField: "_id",
        as: "coupon",
      },
    },
    {
      $addFields: {
        coupon: { $arrayElemAt: ["$coupon", 0] },
        productDetail: {
          $map: {
            input: { $ifNull: ["$productDetail", []] },
            as: "product",
            in: {
              _id: "$$product._id",
              slug: "$$product.slug",
              title: "$$product.title",
              description: "$$product.description",
              images: "$$product.images",
              rating: "$$product.rating",
              numReviews: "$$product.numReviews",
              countInStock: "$$product.countInStock",
              icon: "$$product.icon",
              discount: "$$product.discount",
              price: "$$product.price",
              offPrice: "$$product.offPrice",
              imageLink: "$$product.imageLink",
            },
          },
        },
      },
    },
    {
      $addFields: {
        productDetail: {
          $function: {
            body: function (productDetail, products, serverUrl) {
              const details = Array.isArray(productDetail) ? productDetail : [];
              const items = Array.isArray(products) ? products : [];
              return details.map(function (product) {
                const found = items.find(
                  (item) =>
                    item &&
                    item.productId &&
                    item.productId.valueOf() == product._id.valueOf()
                );
                const quantity = found ? found.quantity : 0;
                return {
                  ...product,
                  mainImageUrl: product.images?.length
                    ? `${serverUrl}/${product.images[0]}`
                    : null,
                  quantity,
                };
              });
            },
            args: ["$productDetail", "$cart.products", process.env.SERVER_URL],
            lang: "js",
          },
        },
      },
    },
    {
      $addFields: {
        discountDetail: {
          $function: {
            body: function discountDetail(productDetail, coupon) {
              const details = Array.isArray(productDetail) ? productDetail : [];
              if (!coupon)
                return {
                  newProductDetail: details,
                  coupon: null,
                  couponDiscount: 0,
                };
              const isExpiredCoupon =
                coupon.expireDate &&
                new Date(coupon.expireDate).getTime() < Date.now();
              const isReachedLimit = coupon.usageCount >= coupon.usageLimit;
              // Invalid/expired coupon must keep the same shape — never null —
              // otherwise downstream $addFields stages crash the pipeline.
              if (!coupon.isActive || isReachedLimit || isExpiredCoupon)
                return {
                  newProductDetail: details,
                  coupon: null,
                  couponDiscount: 0,
                };

              const isCouponEligibleProduct = (product) =>
                !product.discount &&
                coupon.productIds.some((id) => id.equals(product._id));

              // fixedCart is applied once to the eligible cart subtotal.
              const eligibleProductsTotal = productDetail.reduce(
                (total, product) =>
                  isCouponEligibleProduct(product)
                    ? total + product.offPrice * product.quantity
                    : total,
                0,
              );

              const newProductDetail =
                coupon.type === "percent"
                  ? productDetail.map((product) => {
                      if (!isCouponEligibleProduct(product)) return product;

                      return {
                        ...product,
                        offPrice: parseInt(
                          product.price * (1 - coupon.amount / 100),
                        ),
                      };
                    })
                  : productDetail;
              const couponDiscount =
                coupon.type === "percent"
                  ? 0
                  : Math.min(coupon.amount, eligibleProductsTotal);

              return {
                newProductDetail,
                coupon: { code: coupon.code, _id: coupon._id },
                couponDiscount,
              };
            },
            args: ["$productDetail", "$coupon"],
            lang: "js",
          },
        },
      },
    },
    {
      $addFields: {
        payDetail: {
          $function: {
            body: function (
              productDetail,
              userName,
              originalProductDetail,
              couponDiscount,
            ) {
              const details = Array.isArray(productDetail) ? productDetail : [];
              const original = Array.isArray(originalProductDetail)
                ? originalProductDetail
                : details;
              const discount = Number(couponDiscount) || 0;
              const productsTotalPrice = details.reduce((total, product) => {
                return total + parseInt(product.offPrice * product.quantity);
              }, 0);
              const totalPrice = Math.max(0, productsTotalPrice - discount);
              const totalGrossPrice = details.reduce((total, product) => {
                return total + parseInt(product.price * product.quantity);
              }, 0);
              const totalOffAmount =
                details.reduce((total, product) => {
                  return (
                    total +
                    parseInt(
                      (product.price - product.offPrice) * product.quantity,
                    )
                  );
                }, 0) + discount;
              const totalProductDiscount = original.reduce(
                (total, product) =>
                  total +
                  parseInt((product.price - product.offPrice) * product.quantity),
                0,
              );
              const totalProductPrice = original.reduce(
                (total, product) => total + parseInt(product.offPrice * product.quantity),
                0,
              );
              const orderItems = [];
              details.map((product) => {
                orderItems.push({
                  price: product.offPrice,
                  product: product._id,
                });
              });
              const productIds = details.map((product) =>
                product._id.valueOf()
              );
              const description = `${details
                .map((p) => p.title)
                .join(" - ")} | ${userName}`;
              return {
                totalOffAmount, // including discount and coupon
                totalProductDiscount,
                totalProductPrice,
                totalPrice,
                totalGrossPrice,
                orderItems,
                productIds,
                description,
              };
            },
            args: [
              "$discountDetail.newProductDetail",
              "$name",
              "$productDetail",
              "$discountDetail.couponDiscount",
            ],
            lang: "js",
          },
        },
      },
    },
    {
      $set: {
        productDetail: "$discountDetail.newProductDetail",
        coupon: "$discountDetail.coupon",
      },
    },
    {
      $project: {
        cart: 0,
        name: 0,
        discountDetail: 0,
      },
    },
  ]);
  return copyObject(cartDetail);
}
function copyObject(object) {
  return JSON.parse(JSON.stringify(object));
}
function deleteInvalidPropertyInObject(data = {}, blackListFields = []) {
  // let nullishData = ["", " ", "0", 0, null, undefined];
  let nullishData = ["", " ", null, undefined];
  Object.keys(data).forEach((key) => {
    if (blackListFields.includes(key)) delete data[key];
    if (typeof data[key] == "string") data[key] = data[key].trim();
    if (Array.isArray(data[key]) && data[key].length > 0)
      data[key] = data[key].map((item) => item.trim());
    if (Array.isArray(data[key]) && data[key].length == 0) delete data[key];
    if (nullishData.includes(data[key])) delete data[key];
  });
}
async function checkProductExist(id) {
  const { ProductModel } = require("../app/models/product");
  if (!mongoose.isValidObjectId(id))
    throw createError.BadRequest("شناسه محصول ارسال شده صحیح نمیباشد");
  const product = await ProductModel.findById(id);
  if (!product) throw createError.NotFound("محصولی یافت نشد");
  return product;
}

function invoiceNumberGenerator() {
  return (
    moment().format("jYYYYjMMjDDHHmmssSSS") +
    String(process.hrtime()[1]).padStart(9, 0)
  );
}

module.exports = {
  generateRandomNumber,
  toPersianDigits,
  getCookieOptions,
  getClearCookieOptions,
  setAccessToken,
  setRefreshToken,
  verifyRefreshToken,
  getUserCartDetail,
  copyObject,
  deleteInvalidPropertyInObject,
  checkProductExist,
  invoiceNumberGenerator,
  secretKeyGenerator,
};
