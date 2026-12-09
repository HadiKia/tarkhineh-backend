const router = require("express").Router();
const expressAsyncHandler = require("express-async-handler");
const {
  BranchController,
} = require("../../http/controllers/admin/branch/branch.controller");
const { uploadBranchImage } = require("../../../utils/multer");

router.post(
  "/add",
  uploadBranchImage,
  expressAsyncHandler(BranchController.addNewBranch)
);
router.patch(
  "/update/:id",
  uploadBranchImage,
  expressAsyncHandler(BranchController.updateBranch)
);
router.delete(
  "/remove/:id",
  expressAsyncHandler(BranchController.removeBranch),
);

module.exports = {
  branchAdminRoutes: router,
};
