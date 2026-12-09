const router = require("express").Router();
const expressAsyncHandler = require("express-async-handler");
const {
  BranchController,
} = require("../http/controllers/admin/branch/branch.controller");

router.get("/list", expressAsyncHandler(BranchController.getListOfBranches));
router.get("/:id", expressAsyncHandler(BranchController.getBranchById));

module.exports = {
  branchRoutes: router,
};
