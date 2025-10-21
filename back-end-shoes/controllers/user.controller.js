import prisma from "../database/db_conn.js";
import bcrypt from "bcrypt";
import generateAndSendVerifyToken from "../utils/generateAndVerifyToken.js";

/* -------------------- 📏 Admin / Staff -------------------- */

export const getUsers = async (req, res) => {
  try {
    // Lấy query param nếu có, ví dụ: /api/users?role=staff
    const { role } = req.query;

    // Tạo điều kiện lọc nếu có role
    const where = role && role !== "all" ? { roles: { name: role } } : {};

    const users = await prisma.users.findMany({
      where,
      select: {
        id: true,
        username: true,
        full_name: true,
        email: true,
        phone: true,
        address: true,
        status: true, // 👈 cần có field này (đã thêm trong schema)
        created_at: true,
        roles: { select: { name: true } },
      },
      orderBy: { id: "asc" },
    });

    // Chuẩn hóa dữ liệu để frontend dễ dùng (role, name)
    const formattedUsers = users.map((u) => ({
      id: u.id,
      username: u.username,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone,
      address: u.address,
      role: u.roles?.name || "user",
      status: u.status || "active",
      createdAt: u.created_at,
    }));

    res.status(200).json(formattedUsers);
  } catch (error) {
    console.error("❌ Error fetching users:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const toggleUserStatus = async (req, res) => {
  try {
    const { user_id } = req.params;

    const user = await prisma.users.findUnique({
      where: { id: Number(user_id) },
      select: { id: true, status: true },
    });

    if (!user) {
      return res.status(404).json({ message: "Không tìm thấy người dùng" });
    }

    const newStatus = user.status === "active" ? "blocked" : "active";

    const updated = await prisma.users.update({
      where: { id: Number(user_id) },
      data: { status: newStatus },
      select: { id: true, status: true },
    });

    res.status(200).json(updated);
  } catch (error) {
    console.error("❌ Lỗi toggle status:", error);
    res.status(500).json({ message: "Lỗi server khi cập nhật trạng thái" });
  }
};

export const getCustomers = async (req, res) => {
  try {
    const customers = await prisma.users.findMany({
      where: {
        roles: {
          name: "customer",
        },
      },
      select: {
        id: true,
        username: true,
        full_name: true,
        email: true,
        phone: true,
        address: true,
        roles: { select: { name: true } },
        created_at: true,
      },
      orderBy: {
        created_at: "desc",
      },
    });

    res.status(200).json({
      message: "Customers fetched successfully",
      count: customers.length,
      customers: customers,
    });
  } catch (error) {
    console.error("Error fetching customers:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getStaffCount = async (req, res) => {
  try {
    const staffCount = await prisma.users.count({
      where: { role_id: 2 },
    });

    res.json({ staff_count: staffCount });
  } catch (error) {
    console.error("Error counting staff:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await prisma.users.findUnique({
      where: { id: Number(id) }, // nhớ ép kiểu về số
      select: {
        id: true,
        username: true,
        full_name: true,
        email: true,
        phone: true,
        address: true,
        role: true,
        created_at: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json(user);
  } catch (error) {
    console.error("Error fetching user by ID:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const checkUsername = async (req, res) => {
  const { username } = req.params;

  try {
    const user = await prisma.users.findUnique({
      where: { username },
    });
    const exists = user !== null;
    res.status(200).json({ exists });
  } catch (error) {
    console.error("Error checking username:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const addUser = async (req, res) => {
  const { username, password, full_name, email, phone, address, role } =
    req.body;

  if (!username || !password || !email) {
    return res
      .status(400)
      .json({ message: "Username, password và email là bắt buộc" });
  }

  try {
    const roleName = role || "customer";
    const roleRecord = await prisma.roles.findUnique({
      where: { name: roleName },
    });
    if (!roleRecord)
      return res.status(500).json({ message: `Role '${roleName}' not found` });

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.users.create({
      data: {
        username,
        password_hash: hashedPassword,
        full_name: full_name || null,
        email,
        phone: phone || null,
        address: address || null,
        role_id: roleRecord.id,
        password_expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        is_verified: false,
      },
    });

    // Gọi helper để tạo token và gửi email
    await generateAndSendVerifyToken(newUser);

    res.status(201).json({
      message: "User created successfully, verification email sent.",
      userId: newUser.id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const deleteUser = async (req, res) => {
  const { user_id } = req.params;
  const targetId = Number(user_id);
  const currentUser = req.user; // đã có từ middleware authorize

  if (!Number.isInteger(targetId)) {
    return res.status(400).json({ message: "Invalid user id" });
  }

  try {
    // Kiểm tra user tồn tại
    const user = await prisma.users.findUnique({
      where: { id: targetId },
      select: {
        id: true,
        username: true,
        role_id: true,
        _count: {
          select: {
            orders: true,
            cart: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Phân quyền
    // Role_id: 2 = staff, 3 = admin (theo mô tả trước đó)
    if (![2, 3].includes(currentUser.role_id)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    // Staff chỉ được xóa user không có dữ liệu liên quan
    if (currentUser.role_id === 2) {
      const { orders, cart } = user._count;
      const hasData = orders + cart > 0;
      if (hasData) {
        return res.status(400).json({
          message:
            "Staff can only delete users without related data (orders, cart, etc.)",
        });
      }

      // Xóa trực tiếp nếu không có quan hệ
      await prisma.users.delete({ where: { id: targetId } });

      return res.status(200).json({
        message: "User deleted successfully (no related data)",
        deletedUserId: targetId,
        deletedUsername: user.username,
      });
    }

    // Admin: xóa kèm toàn bộ dữ liệu liên quan bằng transaction
    await prisma.$transaction(async (tx) => {
      // Lấy tất cả order_id của user để xóa order_items
      const userOrders = await tx.orders.findMany({
        where: { user_id: targetId },
        select: { id: true },
      });

      const orderIds = userOrders.map((order) => order.id);

      // 1. Xóa order_items trước (tham chiếu đến orders)
      if (orderIds.length > 0) {
        await tx.order_items.deleteMany({
          where: { order_id: { in: orderIds } },
        });
      }

      // 2. Xóa các bảng liên quan khác
      // await tx.blocked_users.deleteMany({ where: { user_id: targetId } });
      await tx.cart.deleteMany({ where: { user_id: targetId } });
      await tx.password_history.deleteMany({ where: { user_id: targetId } });
      await tx.password_resets.deleteMany({ where: { user_id: targetId } });

      // 3. Xóa orders (sau khi đã xóa order_items)
      await tx.orders.deleteMany({ where: { user_id: targetId } });

      // 4. Cuối cùng xóa user
      await tx.users.delete({ where: { id: targetId } });
    });

    return res.status(200).json({
      message: "User and all related data deleted successfully",
      deletedUserId: targetId,
      deletedUsername: user.username,
    });
  } catch (error) {
    console.error("Error deleting user:", error);

    // Prisma foreign key lỗi (dự phòng)
    if (error.code === "P2003") {
      return res.status(400).json({
        message:
          "Cannot delete user due to foreign key constraints. Please try again or check related data.",
      });
    }

    return res.status(500).json({ message: "Internal server error" });
  }
};

export const updateUser = async (req, res) => {
  const { id } = req.params;
  const { username, password, full_name, email, phone, address, role } =
    req.body;

  try {
    // Kiểm tra user có tồn tại không
    const existingUser = await prisma.users.findUnique({
      where: { id: Number(id) },
    });

    if (!existingUser) {
      return res.status(404).json({ message: "User not found" });
    }

    // Kiểm tra username trùng lặp (nếu có thay đổi username)
    if (username && username !== existingUser.username) {
      const duplicateUser = await prisma.users.findUnique({
        where: { username },
      });
      if (duplicateUser) {
        return res.status(400).json({ message: "Username already exists" });
      }
    }

    // Kiểm tra email trùng lặp (nếu có thay đổi email)
    if (email && email !== existingUser.email) {
      const duplicateEmail = await prisma.users.findUnique({
        where: { email },
      });
      if (duplicateEmail) {
        return res.status(400).json({ message: "Email already exists" });
      }
    }

    // Chuẩn bị data để update (chỉ update những trường có giá trị)
    const updateData = {};

    if (username !== undefined) updateData.username = username;
    if (full_name !== undefined) updateData.full_name = full_name;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone;
    if (address !== undefined) updateData.address = address;

    // Xử lý password (chỉ hash nếu có password mới)
    if (password) {
      updateData.password_hash = await bcrypt.hash(password, 10);
    }

    // Xử lý role (nếu có)
    if (role) {
      const validRoles = ["customer", "staff"];
      if (!validRoles.includes(role)) {
        return res
          .status(400)
          .json({ message: "Invalid role. Must be customer or staff" });
      }

      const roleRecord = await prisma.roles.findUnique({
        where: { name: role },
      });

      if (!roleRecord) {
        return res.status(500).json({ message: `Role '${role}' not found` });
      }

      updateData.role_id = roleRecord.id;
    }

    // Update user
    const updatedUser = await prisma.users.update({
      where: { id: Number(id) },
      data: updateData,
      select: {
        id: true,
        username: true,
        full_name: true,
        email: true,
        phone: true,
        address: true,
        roles: { select: { name: true } },
      },
    });
    // Nếu email đổi → gửi lại email xác thực
    if (email && email !== existingUser.email) {
      await generateAndSendVerifyToken(updatedUser);
    }

    res.status(200).json({
      message: "User updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Error updating user:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const updateCustomer = async (req, res) => {
  const { id } = req.params;
  const { username, password, full_name, email, phone, address } = req.body;

  try {
    // Kiểm tra user có tồn tại và là customer không
    const existingUser = await prisma.users.findUnique({
      where: { id: Number(id) },
      include: { roles: true },
    });

    if (!existingUser) {
      return res.status(404).json({ message: "Customer not found" });
    }

    // Kiểm tra user có phải customer không
    if (existingUser.roles?.name !== "customer") {
      return res.status(400).json({
        message: "Chỉ được phép cập nhật thông tin customer",
      });
    }

    // Kiểm tra username trùng lặp (nếu có thay đổi username)
    if (username && username !== existingUser.username) {
      const duplicateUser = await prisma.users.findUnique({
        where: { username },
      });
      if (duplicateUser) {
        return res.status(400).json({ message: "Username already exists" });
      }
    }

    // Kiểm tra email trùng lặp (nếu có thay đổi email)
    if (email && email !== existingUser.email) {
      const duplicateEmail = await prisma.users.findUnique({
        where: { email },
      });
      if (duplicateEmail) {
        return res.status(400).json({ message: "Email already exists" });
      }
    }

    // Chuẩn bị data để update (chỉ update những trường có giá trị)
    const updateData = {};

    if (username !== undefined) updateData.username = username;
    if (full_name !== undefined) updateData.full_name = full_name;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone;
    if (address !== undefined) updateData.address = address;

    // Xử lý password (chỉ hash nếu có password mới)
    if (password) {
      updateData.password_hash = await bcrypt.hash(password, 10);
    }

    // Update customer (không cho phép thay đổi role)
    const updatedCustomer = await prisma.users.update({
      where: { id: Number(id) },
      data: updateData,
      select: {
        id: true,
        username: true,
        full_name: true,
        email: true,
        phone: true,
        address: true,
        roles: { select: { name: true } },
      },
    });

    if (email && email !== existingUser.email) {
      await generateAndSendVerifyToken(updatedCustomer);
    }

    res.status(200).json({
      message: "Customer updated successfully",
      customer: updatedCustomer,
    });
  } catch (error) {
    console.error("Error updating customer:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getUserIdByPhone = async (req, res) => {
  const { phone } = req.params;

  try {
    // Lấy thông tin user hiện tại từ token (từ middleware authorize)
    const currentUser = req.user;

    // Xây dựng điều kiện where dựa trên role
    let whereCondition = { phone };

    if (currentUser.role_id === 2) {
      // Staff (role_id = 2) chỉ được tìm customer
      whereCondition = {
        phone,
        roles: {
          name: "customer",
        },
      };
    } else if (currentUser.role_id === 3) {
      // Admin (role_id = 3) được tìm cả staff và customer
      whereCondition = {
        phone,
        roles: {
          name: {
            in: ["customer", "staff"],
          },
        },
      };
    } else {
      // Không có quyền
      return res.status(403).json({
        message: "Không có quyền thực hiện thao tác này",
      });
    }

    // Điều chỉnh select dựa trên role
    let selectFields = {
      id: true,
      username: true,
      full_name: true,
      email: true,
      phone: true,
      address: true,
      created_at: true,
    };

    // Nếu là admin (role_id = 3) thì trả về thêm thông tin quyền
    if (currentUser.role_id === 3) {
      selectFields.roles = { select: { name: true } };
    }

    const user = await prisma.users.findFirst({
      where: whereCondition,
      select: selectFields,
    });

    if (!user) {
      let message = "User not found";

      if (currentUser.role_id === 2) {
        message = "Customer không tìm thấy với số điện thoại này";
      } else if (currentUser.role_id === 3) {
        message = "User (customer/staff) không tìm thấy với số điện thoại này";
      }

      return res.status(404).json({ message });
    }

    res.status(200).json(user);
  } catch (error) {
    console.error("Error fetching user by phone:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = req.user; // Lấy từ authorize middleware

    const dbUser = await prisma.users.findUnique({
      where: { id: user.id },
      select: {
        password_hash: true,
        id: true,
        username: true,
      },
    });

    // Kiểm tra req.user
    if (!dbUser || !dbUser.password_hash) {
      return res
        .status(401)
        .json({ message: "Người dùng chưa đăng nhập hoặc chưa có mật khẩu" });
    }

    // Kiểm tra body
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ message: "Vui lòng điền đủ thông tin" });
    }

    // Kiểm tra mật khẩu cũ
    let isMatch;
    try {
      isMatch = await bcrypt.compare(oldPassword, dbUser.password_hash);
    } catch (err) {
      console.error("Bcrypt compare error (oldPassword):", err);
      return res.status(500).json({ message: "Lỗi khi kiểm tra mật khẩu cũ" });
    }

    if (!isMatch) {
      return res.status(400).json({ message: "Mật khẩu cũ không đúng" });
    }

    // Kiểm tra lịch sử 5 mật khẩu gần nhất
    const history = await prisma.password_history.findMany({
      where: { user_id: user.id },
      orderBy: { created_at: "desc" },
      take: 5,
    });

    for (const h of history) {
      try {
        const reused = await bcrypt.compare(newPassword, h.password_hash);
        if (reused) {
          return res.status(400).json({
            message: "Mật khẩu mới không được trùng với 5 mật khẩu gần nhất",
          });
        }
      } catch (err) {
        console.error("Bcrypt compare error (history):", err);
        return res
          .status(500)
          .json({ message: "Lỗi khi kiểm tra lịch sử mật khẩu" });
      }
    }

    // Lưu mật khẩu cũ vào lịch sử
    await prisma.password_history.create({
      data: {
        user_id: dbUser.id,
        password_hash: dbUser.password_hash,
      },
    });

    // Hash mật khẩu mới
    let hashedPassword;
    try {
      hashedPassword = await bcrypt.hash(newPassword, 10);
    } catch (err) {
      console.error("Bcrypt hash error:", err);
      return res.status(500).json({ message: "Lỗi khi tạo hash mật khẩu mới" });
    }

    // Cập nhật mật khẩu + thời hạn sử dụng (90 ngày)
    await prisma.users.update({
      where: { id: user.id },
      data: {
        password_hash: hashedPassword,
        password_expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      },
    });

    return res.json({ message: "Đổi mật khẩu thành công" });
  } catch (error) {
    console.error("Error changing password:", error);
    return res.status(500).json({ message: "Lỗi server khi đổi mật khẩu" });
  }
};

/* -------------------- 📏 Profile customer -------------------- */

export const getMe = async (req, res) => {
  try {
    const user = await prisma.users.findUnique({
      where: { id: req.user.id }, // req.user được set trong authorize middleware
      select: {
        id: true,
        username: true,
        full_name: true,
        email: true,
        phone: true,
        address: true,
        created_at: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json(user);
  } catch (error) {
    console.error("Error fetching current user:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// User tự cập nhật thông tin
export const updateMe = async (req, res) => {
  const { full_name, email, phone, address } = req.body;

  try {
    const emailChanged = email && email !== req.user.email;
    const updateData = { full_name, phone, address };

    if (emailChanged) {
      updateData.email = email;
      updateData.is_verified = false;
    }

    const updated = await prisma.users.update({
      where: { id: req.user.id },
      data: updateData,
      select: {
        id: true,
        username: true,
        full_name: true,
        email: true,
        phone: true,
        address: true,
        is_verified: true,
      },
    });
    if (emailChanged) {
      await generateAndSendVerifyToken(updated); // helper giống signUp
    }

    res.status(200).json({ message: "Cập nhật thành công", user: updated });
  } catch (error) {
    console.error("Error updating profile:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

/* -------------------- 📏 Favorite -------------------- */

export const getFavoriteProduct = async (req, res) => {
  const userId = req.user.id;
  try {
    const favorites = await prisma.favorites.findMany({
      where: { user_id: userId },
      orderBy: { created_at: "desc" },
      // chọn trường trả về: product info + ảnh
      select: {
        product_id: true,
        created_at: true,
        products: {
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            product_images: {
              select: { image_url: true },
            },
          },
        },
      },
    });

    res.status(200).json(favorites);
  } catch (error) {
    console.log("Lấy sản phẩm yêu thích không được", error);
    res.status(500).json({
      message: "Lỗi Server",
    });
  }
};
export const addFavoriteProduct = async (req, res) => {
  const userId = req.user.id;
  const { productId } = req.body;
  try {
    const favorite = await prisma.favorites.create({
      data: {
        users: { connect: { id: userId } },
        products: { connect: { id: productId } },
      },
    });
    res.status(200).json(favorite);
  } catch (error) {
    console.log("Thêm sản phẩm yêu thích không thành công", error);
    res.status(500).json({
      message: "Lỗi Server",
    });
  }
};
export const removeFavoriteProduct = async (req, res) => {
  const userId = req.user.id;
  const rawProductId =
    req.params.productId ?? req.body.product_id ?? req.body.productId;
  const productId =
    rawProductId !== undefined ? Number(rawProductId) : undefined;

  try {
    if (!productId || Number.isNaN(productId)) {
      return res
        .status(400)
        .json({ message: "Thiếu hoặc productId không hợp lệ" });
    }

    const deleted = await prisma.favorites.delete({
      where: {
        user_id_product_id: {
          user_id: userId,
          product_id: productId, // lúc này chắc chắn là Int
        },
      },
    });

    return res.status(200).json(deleted);
  } catch (error) {
    if (error.code === "P2025") {
      return res
        .status(404)
        .json({ message: "Không tìm thấy favorite để xóa" });
    }
    console.error("Xóa favorite thất bại", error);
    return res.status(500).json({ message: "Lỗi Server" });
  }
};
