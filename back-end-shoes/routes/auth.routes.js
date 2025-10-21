import { Router } from "express";
import { signIn, signUp, forgotPassword, resetPassword, verifyAccount, resendVerifyEmail } from "../controllers/auth.controller.js";

import { checkNewPasswordPolicy } from "../middlewares/validateAuth.js";
// import { isAuthenticated } from "../middlewares/auth.middleware.js";
import { validateLogin } from "../middlewares/validateAuth.js";
import { validateSignUp } from "../middlewares/validateAuth.js";


const authRouter = Router();

//Sign up route
authRouter.post('/sign-up', validateSignUp, signUp);

//Sign in route
authRouter.post('/sign-in', validateLogin, signIn);

authRouter.get('/verify-account', verifyAccount);
authRouter.post("/resend-verify-email", resendVerifyEmail);

/*
// Sign in with session 
authRouter.post('/sign-in' ,signIn);
// Sign out route
authRouter.post('/sign-out', isAuthenticated, signOut);
*/
// Forgot password
authRouter.post("/forgot-password", forgotPassword);
// Reset password
authRouter.post("/reset-password", checkNewPasswordPolicy, resetPassword);


export default authRouter;