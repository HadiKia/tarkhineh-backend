const router = require("express").Router();
const expressAsyncHandler = require("express-async-handler");
const { uploadAvatar } = require("../../utils/multer");
const { verifyAccessToken } = require("../http/middlewares/user.middleware");
const {
  UserAuthController,
} = require("../http/controllers/user/user.controller");
const {
  AddressController,
} = require("../http/controllers/user/address.controller");

router.post("/get-otp", expressAsyncHandler(UserAuthController.getOtp));
router.post("/check-otp", expressAsyncHandler(UserAuthController.checkOtp));
router.get(
  "/refresh-token",
  expressAsyncHandler(UserAuthController.refreshToken)
);
router.patch(
  "/update",
  verifyAccessToken,
  uploadAvatar,
  expressAsyncHandler(UserAuthController.updateProfile)
);

router.get(
  "/profile",
  verifyAccessToken,
  expressAsyncHandler(UserAuthController.getUserProfile)
);

router.get(
  "/addresses",
  verifyAccessToken,
  expressAsyncHandler(AddressController.getAddresses)
);
router.post(
  "/addresses",
  verifyAccessToken,
  expressAsyncHandler(AddressController.addAddress)
);
router.get(
  "/addresses/:id",
  verifyAccessToken,
  expressAsyncHandler(AddressController.getAddress)
);
router.patch(
  "/addresses/:id",
  verifyAccessToken,
  expressAsyncHandler(AddressController.updateAddress)
);
router.delete(
  "/addresses/:id",
  verifyAccessToken,
  expressAsyncHandler(AddressController.deleteAddress)
);

router.post("/logout", expressAsyncHandler(UserAuthController.logout));

module.exports = {
  userAuthRoutes: router,
};
