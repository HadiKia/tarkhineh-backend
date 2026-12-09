const multer = require("multer");
const path = require("path");
const fs = require("fs");

const AVATAR_STORAGE = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "..", "public", "uploads", "avatar"));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `avatar-${uniqueSuffix}${ext}`);
  },
});

const imageFileFilter = (req, file, cb) => {
  const allowedMimes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("فرمت فایل مجاز نیست. فقط فایل‌های تصویری مجاز هستند."), false);
  }
};

const uploadAvatar = multer({
  storage: AVATAR_STORAGE,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB
  },
}).single("avatarUrl");

const PRODUCT_IMAGE_STORAGE = multer.diskStorage({
  destination: (req, file, cb) => {
    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const dir = path.join(
      __dirname,
      "..",
      "public",
      "uploads",
      "product",
      year,
      month
    );
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `product-${uniqueSuffix}${ext}`);
  },
});

const uploadProductImages = multer({
  storage: PRODUCT_IMAGE_STORAGE,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB
  },
}).array("images", 10);

const CATEGORY_IMAGE_STORAGE = multer.diskStorage({
  destination: (req, file, cb) => {
    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const dir = path.join(
      __dirname,
      "..",
      "public",
      "uploads",
      "category",
      year,
      month
    );
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `category-${uniqueSuffix}${ext}`);
  },
});

const uploadCategoryImage = multer({
  storage: CATEGORY_IMAGE_STORAGE,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB
  },
}).single("image");

const BRANCH_IMAGE_STORAGE = multer.diskStorage({
  destination: (req, file, cb) => {
    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const dir = path.join(
      __dirname,
      "..",
      "public",
      "uploads",
      "branch",
      year,
      month
    );
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `branch-${uniqueSuffix}${ext}`);
  },
});

const uploadBranchImage = multer({
  storage: BRANCH_IMAGE_STORAGE,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB
  },
}).single("image");

module.exports = {
  uploadAvatar,
  uploadProductImages,
  uploadCategoryImage,
  uploadBranchImage,
};
