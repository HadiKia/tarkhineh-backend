const router = require("express").Router();
const expressAsyncHandler = require("express-async-handler");
const {
  DashboardController,
} = require("../../http/controllers/admin/dashboard/dashboard.controller");

router.get("/summary", expressAsyncHandler(DashboardController.getSummary));

module.exports = {
  dashboardAdminRoutes: router,
};
