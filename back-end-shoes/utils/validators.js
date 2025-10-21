// Regex rule 
const usernameRegex = /^[a-zA-Z0-9_.-]{4,20}$/;

export function validateUsername(username) {
  return usernameRegex.test(username);
}

export function validatePassword(password, username) {
  const minLength = 12;

  // 0. Kiểm tra có nhập mật khẩu không
  if (!password || typeof password !== "string") {
    return "Mật khẩu không hợp lệ";
  }

  // 1. Độ dài tối thiểu
  if (password.length < minLength) {
    return "Mật khẩu phải có ít nhất 12 ký tự";
  }

  // 2. Ít nhất 2 nhóm ký tự
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const groups = [hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
  if (groups < 2) {
    return "Mật khẩu phải chứa ít nhất 2 loại ký tự (hoa, thường, số, đặc biệt)";
  }

  // 3. Không chứa username
  if (username && password.toLowerCase().includes(username.toLowerCase())) {
    return "Mật khẩu không được chứa username";
  }

  // 4. Cấm các mật khẩu phổ biến
  const blacklist = ["password", "123456", "admin", "root", "support", "security"];
  if (blacklist.some((word) => password.toLowerCase().includes(word))) {
    return "Mật khẩu chứa từ cấm hoặc quá phổ biến";
  }

  return null; // hợp lệ
}

export function validateEmail(email) {
  // Kiểm tra có nhập email không
  if (!email || typeof email !== "string") {
    return "Email không hợp lệ";
  }

  // Kiểm tra độ dài
  if (email.length > 254) {
    return "Email quá dài (tối đa 254 ký tự)";
  }

  // Regex kiểm tra format email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return "Định dạng email không hợp lệ";
  }

  // Kiểm tra ký tự đặc biệt không được phép
  const invalidChars = /[<>()[\]\\,;:\\"]/;
  if (invalidChars.test(email)) {
    return "Email chứa ký tự không được phép";
  }

  // Kiểm tra phần local (trước @) không quá dài
  const localPart = email.split('@')[0];
  if (localPart.length > 64) {
    return "Phần tên email quá dài (tối đa 64 ký tự)";
  }

  return null; // hợp lệ
}

export function validatePhone(phone) {
  // Kiểm tra có nhập số điện thoại không
  if (!phone || typeof phone !== "string") {
    return "Số điện thoại không hợp lệ";
  }

  // Loại bỏ khoảng trắng và ký tự đặc biệt
  const cleanPhone = phone.replace(/[\s\-()+]/g, '');

  // Kiểm tra chỉ chứa số
  if (!/^\d+$/.test(cleanPhone)) {
    return "Số điện thoại chỉ được chứa chữ số";
  }

  // Kiểm tra độ dài cho số điện thoại Việt Nam
  if (cleanPhone.length < 10 || cleanPhone.length > 11) {
    return "Số điện thoại phải có 10-11 chữ số";
  }

  // Kiểm tra đầu số hợp lệ cho Việt Nam
  const validPrefixes = /^(0[3|5|7|8|9]|84[3|5|7|8|9])/;
  if (!validPrefixes.test(cleanPhone)) {
    return "Đầu số điện thoại không hợp lệ";
  }

  return null; // hợp lệ
}