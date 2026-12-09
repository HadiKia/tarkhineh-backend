const router = require("express").Router();
const expressAsyncHandler = require("express-async-handler");
const {
  ProductController,
} = require("../../http/controllers/admin/product/product.controller");
const { uploadProductImages } = require("../../../utils/multer");

router.post(
  "/add",
  uploadProductImages,
  expressAsyncHandler(ProductController.addNewProduct)
);
router.delete(
  "/remove/:id",
  expressAsyncHandler(ProductController.removeProduct)
);
router.patch(
  "/update/:id",
  uploadProductImages,
  expressAsyncHandler(ProductController.updateProduct)
);
router.patch(
  "/change-discount/:id",
  expressAsyncHandler(ProductController.changeProductDiscountStatus)
);

module.exports = {
  productsAdminRoutes: router,
};
