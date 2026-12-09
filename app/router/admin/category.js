const router = require("express").Router();
const expressAsyncHandler = require("express-async-handler");
const {
  CategoryController,
} = require("../../http/controllers/admin/category/category");
const { uploadCategoryImage } = require("../../../utils/multer");

router.post(
  "/add",
  uploadCategoryImage,
  expressAsyncHandler(CategoryController.addNewCategory)
);
router.patch(
  "/reorder",
  expressAsyncHandler(CategoryController.reorderCategories)
);
router.patch(
  "/update/:id",
  uploadCategoryImage,
  expressAsyncHandler(CategoryController.updateCategory)
);
router.delete(
  "/remove/:id",
  expressAsyncHandler(CategoryController.removeCategory)
);

module.exports = {
  categoryAdminRoutes: router,
};
