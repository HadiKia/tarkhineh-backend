module.exports = {
  MongoIDPattern: /^(?=[a-f\d]{24}$)(\d+[a-f]|[a-f]+\d)/i,
  CATEGORY_TYPES: Object.freeze({
    PRODUCT: "product",
    COMMENT: "comment",
    POST: "post",
    TICKET: "ticket",
  }),
  PRODUCT_CATEGORY_TYPES: Object.freeze({
    MEAL_COURSE: "meal_course",
    FOOD_GROUP: "food_group",
  }),
  STATIC_PRODUCT_FILTERS: Object.freeze({
    POPULAR: "popular",
    ECONOMIC: "economic",
  }),
  ORDER_STATUSES: Object.freeze({
    PREPARING: "PREPARING",
    OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
    READY_FOR_PICKUP: "READY_FOR_PICKUP",
    DELIVERED: "DELIVERED",
  }),
  ROLES: Object.freeze({
    USER: "USER",
    ADMIN: "ADMIN",
    WRITER: "WRITER",
    TEACHER: "TEACHER",
  }),
};
