import { Router } from "express";
import { authorize } from "../middlewares/auth.middleware.js";
import { authorizeRights } from "../middlewares/authRoles.middleware.js";
import {
  getCategories,
  addCategories,
  removeCategory,
  updateCategory,
  getCategoriesByName,
  getCategoryById
} from "../controllers/category.controller.js";

const categoryRouter = Router();

categoryRouter.get('/', getCategories);
categoryRouter.get('/:cat_id', getCategoryById);
categoryRouter.get('/search/:name', getCategoriesByName);
categoryRouter.post('/add', authorize, authorizeRights(["manage_staff"]), addCategories);
categoryRouter.delete('/remove/:id', authorize, authorizeRights(["manage_staff"]), removeCategory);
categoryRouter.put('/update/:id', authorize, authorizeRights(["manage_staff"]), updateCategory);

export default categoryRouter;
