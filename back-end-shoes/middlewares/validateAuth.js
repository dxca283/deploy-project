import { validateUsername, validatePassword, validateEmail, validatePhone} from "../utils/validators.js";

export function validateLogin(req, res, next) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: "Username và password là bắt buộc" });
  }

  if (!validateUsername(username)) {
    return res.status(400).json({ message: "Username không hợp lệ" });
  }

  const errorMsg = validatePassword(password, username);
  if (errorMsg) {
    return res.status(400).json({ message: errorMsg });
  }

  next(); 
}

export function validateSignUp(req, res, next) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: "Thiếu username hoặc password" });
  }

  if (!validateUsername(username)) {
    return res.status(400).json({ message: "Username phải từ 4-20 ký tự, chỉ gồm chữ, số, ., _, -" });
  }

  const errorMsg = validatePassword(password, username);
  if (errorMsg) {
    return res.status(400).json({ message: errorMsg });
  }

  next();
}

export function validateUpdateUser(req, res, next) {
  const { username, password, email, phone } = req.body;

  // Validate username (nếu có thay đổi)
  if (username && !validateUsername(username)) {
    return res.status(400).json({ message: "Username phải từ 4-20 ký tự, chỉ gồm chữ, số, ., _, -" });
  }

  // Validate password chỉ khi có truyền password mới
  if (password) {
    const passwordErrorMsg = validatePassword(password, username || "");
    if (passwordErrorMsg) {
      return res.status(400).json({ message: passwordErrorMsg });
    }
  }

  // Validate email (nếu có thay đổi)
  if (email) {
    const emailErrorMsg = validateEmail(email);
    if (emailErrorMsg) {
      return res.status(400).json({ message: emailErrorMsg });
    }
  }

  // Validate phone (nếu có thay đổi)
  if (phone) {
    const phoneErrorMsg = validatePhone(phone);
    if (phoneErrorMsg) {
      return res.status(400).json({ message: phoneErrorMsg });
    }
  }
  next();
}

export const checkPasswordPolicy = (req, res, next) => {
  const { password, username } = req.body;

  const errorMsg = validatePassword(password, username);
  if (errorMsg) {
    return res.status(400).json({ message: errorMsg });
  }

  next();
};

export const checkNewPasswordPolicy = (req, res, next) => {
  const { newPassword } = req.body;

  const errorMsg = validatePassword(newPassword);
  if (errorMsg) {
    return res.status(400).json({ message: errorMsg });
  }

  next();
};
