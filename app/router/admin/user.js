const expressAsyncHandler = require("express-async-handler");
const {
  UserController,
} = require("../../http/controllers/admin/user/user.controller");

const router = require("express").Router();

router.get("/list", expressAsyncHandler(UserController.getAllUsers));
router.get("/profile/:userId", expressAsyncHandler(UserController.userProfile));
router.delete(
  "/remove/:userId",
  expressAsyncHandler(UserController.removeUser),
);

module.exports = {
  userAdminRoutes: router,
};
