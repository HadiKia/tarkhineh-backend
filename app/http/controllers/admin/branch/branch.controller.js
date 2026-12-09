const createHttpError = require("http-errors");
const { StatusCodes: HttpStatus } = require("http-status-codes");
const fs = require("fs");
const path = require("path");
const Controller = require("../../controller");
const {
  addBranchSchema,
  updateBranchSchema,
} = require("../../../validators/admin/branch.schema");
const { BranchModel } = require("../../../../models/branch");
const { MongoIDPattern } = require("../../../../../utils/constants");

class BranchController extends Controller {
  removeImageFile(imagePath) {
    if (!imagePath) return;
    const absolutePath = path.join(__dirname, "../../../../public", imagePath);
    fs.unlink(absolutePath, () => {});
  }

  async getListOfBranches(req, res) {
    const branches = await BranchModel.find().sort({ createdAt: -1 });

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: { branches },
    });
  }

  async getBranchById(req, res) {
    const branch = await this.checkExistBranch(req.params.id);

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: { branch },
    });
  }

  async addNewBranch(req, res) {
    const payload = await addBranchSchema.validateAsync(req.body);
    await this.ensureUniqueTitle(payload.title);

    if (!req.file)
      throw createHttpError.BadRequest("تصویر برای شعبه الزامی است");

    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, "0");

    const branch = await BranchModel.create({
      title: payload.title,
      phoneNumber1: payload.phoneNumber1,
      phoneNumber2: payload.phoneNumber2 || null,
      address: payload.address,
      workingHours: payload.workingHours,
      image: `uploads/branch/${year}/${month}/${req.file.filename}`,
    });

    if (!branch) throw createHttpError.InternalServerError("خطای داخلی");

    return res.status(HttpStatus.CREATED).json({
      statusCode: HttpStatus.CREATED,
      data: {
        message: "شعبه با موفقیت افزوده شد",
        branch,
      },
    });
  }

  async updateBranch(req, res) {
    const branch = await this.checkExistBranch(req.params.id);
    const payload = await updateBranchSchema.validateAsync(req.body);

    if (payload.title && payload.title !== branch.title) {
      await this.ensureUniqueTitle(payload.title, branch._id);
    }

    if (payload.phoneNumber2 === "") payload.phoneNumber2 = null;

    const existingImage = req.body.existingImage || null;
    if (!req.file && !existingImage)
      throw createHttpError.BadRequest("تصویر برای شعبه الزامی است");

    const { existingImage: _ignored, ...updatableFields } = payload;
    const updatedFields = { ...updatableFields };

    if (req.file) {
      const now = new Date();
      const year = String(now.getFullYear());
      const month = String(now.getMonth() + 1).padStart(2, "0");
      updatedFields.image = `uploads/branch/${year}/${month}/${req.file.filename}`;
      this.removeImageFile(branch.image);
    }

    const updatedBranch = await BranchModel.findByIdAndUpdate(
      branch._id,
      { $set: updatedFields },
      { new: true, runValidators: true },
    );

    if (!updatedBranch)
      throw createHttpError.InternalServerError("به‌روزرسانی شعبه انجام نشد");

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: {
        message: "شعبه با موفقیت به‌روزرسانی شد",
        branch: updatedBranch,
      },
    });
  }

  async removeBranch(req, res) {
    const branch = await this.checkExistBranch(req.params.id);
    await BranchModel.deleteOne({ _id: branch._id });
    this.removeImageFile(branch.image);

    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      data: { message: "شعبه با موفقیت حذف شد" },
    });
  }

  async checkExistBranch(id) {
    if (!MongoIDPattern.test(id))
      throw createHttpError.BadRequest("شناسه شعبه صحیح نمی‌باشد");

    const branch = await BranchModel.findById(id);
    if (!branch) throw createHttpError.NotFound("شعبه مورد نظر یافت نشد");

    return branch;
  }

  async ensureUniqueTitle(title, excludedId) {
    const query = { title };
    if (excludedId) query._id = { $ne: excludedId };

    const branch = await BranchModel.findOne(query);
    if (branch) throw createHttpError.BadRequest("شعبه‌ای با این عنوان وجود دارد");
  }
}

module.exports = {
  BranchController: new BranchController(),
};
