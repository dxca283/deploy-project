import prisma from "../database/db_conn.js";


export const getCart = async (req, res) => {
  try {
    const cart = await prisma.cart.findMany({
      where: { user_id: req.user.id },
      include: {
        products: {
          select: {
            name: true,
            price: true,
            product_images: {
              select: { image_url: true },
              take: 1,
            },
          },
        },
        sizes: {
          select: { size_label: true },
        },
      },
    });
    const formatted = cart.map((c) => ({
      id: c.id,
      product_id: c.product_id,
      size_id: c.size_id,
      quantity: c.quantity,
      name: c.products.name,
      price: c.products.price,
      image: c.products.product_images[0]?.image_url || null,
      size_label: c.sizes?.size_label,
    }));

    res.json({ cart: formatted });
  } catch (error) {
    console.error("Error fetching cart:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const addToCart = async (req, res) => {
  try {
    const { product_id, size_id, quantity } = req.body;
    if (!product_id || !size_id || !quantity) {
      return res.status(400).json({ message: "Thiếu dữ liệu" });
    }

    // lấy stock hiện tại
    const stock = await prisma.product_sizes.findFirst({
      where: { product_id, size_id },
    });

    if (!stock) {
      return res
        .status(404)
        .json({ message: "Sản phẩm hoặc size không tồn tại" });
    }

    // kiểm tra xem có trong giỏ chưa
    const existing = await prisma.cart.findFirst({
      where: {
        user_id: req.user.id,
        product_id,
        size_id,
      },
    });

    const newQuantity = existing ? existing.quantity + quantity : quantity;

    // kiểm tra tồn kho
    if (newQuantity > stock.stock_quantity) {
      return res.status(400).json({
        message: `Chỉ còn ${stock.stock_quantity} sản phẩm trong kho`,
      });
    }

    if (existing) {
      await prisma.cart.update({
        where: { id: existing.id },
        data: { quantity: newQuantity },
      });
      return res.json({ message: "Cập nhật số lượng sản phẩm trong giỏ" });
    }

    await prisma.cart.create({
      data: {
        user_id: req.user.id,
        product_id,
        size_id,
        quantity,
      },
    });

    res.status(201).json({ message: "Đã thêm sản phẩm vào giỏ hàng" });
  } catch (error) {
    console.error("Error adding to cart:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// add cart INVENTORYSystem
export const addToCartInventory = async (req, res) => {
  try {
    const { user_id, product_id, size_id, quantity } = req.body;
    if (!product_id || !size_id || !quantity) {
      return res.status(400).json({ message: "Thiếu dữ liệu" });
    }

    // Lấy thông tin tồn kho của sản phẩm/size (bao gồm cả reserved_quantity)
    const prodSize = await prisma.product_sizes.findFirst({
      where: {
        product_id: product_id,
        size_id: size_id,
      },
      select: {
        stock_quantity: true,
        reserved_quantity: true,
      },
    });

    if (!prodSize) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy sản phẩm hoặc size" });
    }

    // Tính số lượng có sẵn thực tế = stock_quantity - reserved_quantity
    const availableQuantity = prodSize.stock_quantity - prodSize.reserved_quantity;

    // Kiểm tra nếu không còn hàng có sẵn
    if (availableQuantity <= 0) {
      return res.status(400).json({
        message: "Sản phẩm đã hết hàng",
        details: {
          stock_quantity: prodSize.stock_quantity,
          reserved_quantity: prodSize.reserved_quantity,
          available_quantity: availableQuantity
        }
      });
    }

    // kiểm tra sản phẩm đã có trong giỏ chưa
    const existing = await prisma.cart.findFirst({
      where: {
        user_id: user_id,
        product_id,
        size_id,
      },
    });

    let totalQuantity = quantity;
    if (existing) {
      totalQuantity = existing.quantity + quantity;
    }

    // Kiểm tra tổng số lượng có vượt quá số lượng có sẵn không
    if (totalQuantity > availableQuantity) {
      return res.status(400).json({
        message: `Số lượng có sẵn không đủ. Hiện còn ${availableQuantity} sản phẩm`,
        details: {
          requested_quantity: totalQuantity,
          available_quantity: availableQuantity,
          stock_quantity: prodSize.stock_quantity,
          reserved_quantity: prodSize.reserved_quantity,
          current_in_cart: existing ? existing.quantity : 0
        }
      });
    }

    if (existing) {
      await prisma.cart.update({
        where: { id: existing.id },
        data: { quantity: totalQuantity },
      });
      return res.json({ message: "Cập nhật số lượng sản phẩm trong giỏ" });
    }

    // insert mới
    const newCart = await prisma.cart.create({
      data: {
        user_id: user_id,
        product_id,
        size_id,
        quantity,
      },
    });

    res.status(201).json({
      cart: newCart,
      message: "Thêm sản phẩm vào giỏ hàng thành công",
      available_remaining: availableQuantity - quantity
    });
  } catch (error) {
    console.error("Error adding to cart:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
// get cart INVENTORYSystem
export const getCartInventory = async (req, res) => {
  try {
    const { id } = req.params; // user id
    const cart = await prisma.cart.findMany({
      where: { user_id: Number(id) },
      include: {
        products: {
          select: {
            name: true,
            price: true,
            categories: {
              select: { name: true },
            },
          },
        },
        sizes: {
          select: { size_label: true },
        },
      },
    });
    const formatted = cart.map((c) => ({
      id: c.id,
      Name_product: c.products.name,
      name_category: c.products.categories?.name || null,
      size_label: c.sizes?.size_label,
      price: Number(c.products.price),
      quantity: c.quantity,
    }));

    res.json(formatted); //{ cart: formatted }
  } catch (error) {
    console.error("Error fetching cart:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
// update cart INVENTORYSystem
export const updateCartItemInventory = async (req, res) => {
  try {
    const { id } = req.params; // cart item id
    const { quantity } = req.body;

    // Lấy thông tin cart item
    const cartItem = await prisma.cart.findUnique({
      where: { id: Number(id) },
      select: { product_id: true, size_id: true },
    });
    if (!cartItem) {
      return res.status(404).json({ message: "Không tìm thấy cart item" });
    }

    // Lấy stock_quantity hiện tại
    const prodSize = await prisma.product_sizes.findFirst({
      where: {
        product_id: cartItem.product_id,
        size_id: cartItem.size_id,
      },
      select: { stock_quantity: true,
        reserved_quantity: true
       },
    });
    if (!prodSize) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy sản phẩm hoặc size" });
    }

    if (quantity > prodSize.stock_quantity - prodSize.reserved_quantity) {
      return res.status(400).json({
        message: `Số lượng tồn kho không đủ. Hiện còn ${prodSize.stock_quantity} sản phẩm`,
      });
    }

    await prisma.cart.updateMany({
      where: { id: Number(id) },
      data: { quantity },
    });

    res.json({ message: "Cập nhật giỏ hàng thành công" });
  } catch (error) {
    console.error("Error updating cart:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
// removeCartItem INVENTORYSystem
export const removeCartItemInventory = async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.cart.deleteMany({
      where: { id: Number(id) },
    });

    res.json({ message: "Đã xóa sản phẩm khỏi giỏ hàng" });
  } catch (error) {
    console.error("Error removing cart item:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
// tạm tính total_price cart
export const getCartTotalPrice = async (req, res) => {
  try {
    const user_id = Number(req.params.id);
    const cart = await prisma.cart.findMany({
      where: { user_id },
      include: {
        products: {
          select: { price: true },
        },
      },
    });
    const price = cart.reduce(
      (sum, item) => sum + Number(item.products.price) * Number(item.quantity),
      0
    );
    res.json({ price });
  } catch (error) {
    console.error("Error calculating cart total price:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const updateCartItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity < 1) {
      return res.status(400).json({ message: "Quantity must be at least 1" });
    }

    // kiểm tra tồn tại
    const existing = await prisma.cart.findUnique({
      where: { id: Number(itemId) },
    });

    if (!existing) {
      return res.status(404).json({ message: "Cart item not found" });
    }
    const updated = await prisma.cart.update({
      where: { id: Number(itemId) },
      data: { quantity },
      include: {
        products: {
          select: {
            name: true,
            price: true,
            product_images: {
              select: { image_url: true },
              take: 1,
            },
          },
        },
        sizes: {
          select: { size_label: true },
        },
      },
    });

    // format để frontend dùng
    const formatted = {
      id: updated.id,
      product_id: updated.product_id,
      size_id: updated.size_id,
      quantity: updated.quantity,
      name: updated.products.name,
      price: updated.products.price,
      image: updated.products.product_images[0]?.image_url || null,
      size_label: updated.sizes?.size_label || null,
    };

    res.json(formatted);

  } catch (error) {
    console.error("Error updating cart:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};


export const removeCartItem = async (req, res) => {
  try {
    const { itemId } = req.params;

    await prisma.cart.deleteMany({
      where: { id: Number(itemId), user_id: req.user.id },
    });

    res.json({ message: "Đã xóa sản phẩm khỏi giỏ hàng" });
  } catch (error) {
    console.error("Error removing cart item:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const clearCart = async (req, res) => {
  try {
    await prisma.cart.deleteMany({
      where: { user_id: req.user.id },
    });

    res.json({ message: "Đã xóa toàn bộ giỏ hàng" });
  } catch (error) {
    console.error("Error clearing cart:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
