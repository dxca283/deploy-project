import prisma from "../database/db_conn.js";
import cloudinary from "../utils/cloudinary.js";
import fs from "fs";
import ExcelJS from "exceljs";






/* -------------------- 📏 CRUD Products -------------------- */

export const createProduct = async (req, res) => {
  try {
    const { category_id, name, description, price, images, sizes } = req.body;
    if (!category_id || !name || !price) {
      return res
        .status(400)
        .json({ message: "Category ID, name, and price are required" });
    }

    const category = await prisma.categories.findUnique({
      where: { id: category_id },
    });
    if (!category) {
      return res.status(400).json({ message: "Category không tồn tại" });
    }

    const product = await prisma.products.create({
      data: {
        category_id,
        name,
        description: description || null,
        price,
        product_images: {
          create: images?.map((url) => ({ image_url: url })) || [],
        },
        product_sizes: {
          create:
            sizes?.map((s) => ({
              size_id: s.size_id,
              stock_quantity: s.stock_quantity,
            })) || [],
        },
      },
      include: { product_images: true, product_sizes: true },
    });

    res.status(201).json({
      message: "Product created successfully",
      id: product.id,
      product,
    });
  } catch (error) {
    console.error("Error creating product:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getProducts = async (req, res) => {
  try {
    let { page = 1, limit = 12 } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);
    const total = await prisma.products.count();

    const products = await prisma.products.findMany({
      include: {
        categories: true,
        product_images: true,
        product_sizes: true,
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    if (products.length === 0) {
      return res.status(404).json({ message: "No products found" });
    }

    // Tính tổng stock_quantity cho mỗi product
    const productsWithTotalStock = products.map((product) => {
      const totalStock = product.product_sizes.reduce(
        (sum, size) => sum + size.stock_quantity,
        0
      );
      return {
        ...product,
        total_stock: totalStock,
      };
    });

    res.status(200).json({
      results: productsWithTotalStock,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const getProductsInventory = async (req, res) => {
  try {
    const products = await prisma.products.findMany({
      include: {
        categories: true,
        product_images: true,
        product_sizes: true,
      },
    });

    if (products.length === 0) {
      return res.status(404).json({ message: "No products found" });
    }

    // Tính tổng stock_quantity cho mỗi product
    const productsWithTotalStock = products.map((product) => {
      const totalStock = product.product_sizes.reduce(
        (sum, size) => sum + size.stock_quantity,
        0
      );
      return {
        ...product,
        total_stock: totalStock,
      };
    });

    res.status(200).json(productsWithTotalStock);
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getProductById = async (req, res) => {
  try {
    const { productId } = req.params;
    const product = await prisma.products.findUnique({
      where: { id: Number(productId) },
      include: {
        categories: true,
        product_images: true,
        product_sizes: {
          include: { sizes: true },
        },
      },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.status(200).json(product);
  } catch (error) {
    console.error("Error fetching product by ID:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const getProductByCategory = async (req, res) => {
  try {
    const { category_id } = req.params;
    const products = await prisma.products.findMany({
      where: {
        category_id: parseInt(category_id),
      },
      include: {
        categories: true,
        product_images: true,
        product_sizes: {
          include: {
            sizes: true,
          },
        },
      },
    });

    if (!products || products.length === 0) {
      return res.json([]);
    }
    res.json(products);
  } catch (error) {
    console.error("Error fetching products by category", error);
    res.status(500).json({ message: "Server Error", error: error.message });
  }
};

export const removeProductById = async (req, res) => {
  try {
    const { productId } = req.params;

    // Validate productId
    if (!productId || isNaN(Number(productId))) {
      return res.status(400).json({ message: "Invalid product ID" });
    }

    // Kiểm tra sản phẩm có tồn tại không
    const product = await prisma.products.findUnique({
      where: { id: Number(productId) },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    // Sử dụng helper function
    const result = await deleteAllProductImagesHelper(productId);
    await prisma.product_sizes.deleteMany({
      where: { product_id: Number(productId) },
    });
    await prisma.order_items.deleteMany({
      where: { product_id: Number(productId) },
    });

    // Xóa luôn sản phẩm trong DB
    await prisma.products.delete({
      where: { id: Number(productId) },
    });

    res.status(200).json({
      message: "All product images deleted successfully",
      productId: Number(productId),
      details: {
        result: result.deletedCount || 0,
      },
    });
  } catch (error) {
    console.error("Error deleting all product images:", error);
    res.status(500).json({
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const { category_id, name, description, price } = req.body;

    if (!category_id || !name || !price) {
      return res
        .status(400)
        .json({ message: "Category ID, name, and price are required" });
    }

    const updatedProduct = await prisma.products.update({
      where: { id: Number(req.params.id) },
      data: {
        category_id,
        name,
        description,
        price,
      },
      include: { product_images: true },
    });

    res.status(200).json({
      message: "Product updated successfully",
      product: updatedProduct,
    });
  } catch (error) {
    console.error("Error updating product:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

/* -------------------- 📏 Product Images -------------------- */

// Import products from Excel
export const importProducts = async (req, res) => {
  try {
    if (!req.file)
      return res.status(400).json({ message: "Excel file required" });

    console.log("Reading Excel file:", req.file.path);

    const workbook = new ExcelJS.Workbook();

    // Đọc file với error handling tốt hơn
    try {
      await workbook.xlsx.readFile(req.file.path);
    } catch (fileError) {
      console.error("Error reading Excel file:", fileError);
      return res.status(400).json({
        message:
          "Không thể đọc file Excel. Vui lòng đóng file Excel và thử lại.",
        error: fileError.message,
      });
    }

    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      return res
        .status(400)
        .json({ message: "Không tìm thấy worksheet trong file Excel" });
    }

    const results = [];
    for (let i = 2; i <= worksheet.rowCount; i++) {
      const row = worksheet.getRow(i);

      // Xử lý dữ liệu an toàn từ Excel
      const category_id = row.getCell(1).value;
      const name = row.getCell(2).value?.toString() || "";
      const description = row.getCell(3).value?.toString() || "";
      const price = parseFloat(row.getCell(4).value) || 0;
      const sizeLabel = row.getCell(5).value?.toString() || "";
      const stockQty = parseInt(row.getCell(6).value) || 0;
      const rawImageVal = row.getCell(7).value; // Sẽ xử lý trong phần upload

      // Kiểm tra dữ liệu bắt buộc
      if (!category_id || !name || !price) {
        console.warn(
          `Skipping row ${i}: Missing required data (category_id, name, or price)`
        );
        continue;
      }

      // ✅ Tạo product
      const product = await prisma.products.create({
        data: {
          category_id: Number(category_id),
          name,
          description,
          price,
        },
      });

      // ✅ Insert size nếu có
      if (sizeLabel) {
        try {
          const size = await prisma.sizes.findFirst({
            where: { size_label: sizeLabel.toString() },
          });
          if (size) {
            await prisma.product_sizes.create({
              data: {
                product_id: product.id,
                size_id: size.id,
                stock_quantity: stockQty || 0,
              },
            });
          } else {
            console.warn(
              `Size "${sizeLabel}" not found for product ${product.id}`
            );
          }
        } catch (sizeError) {
          console.error(
            `Error adding size for product ${product.id}:`,
            sizeError
          );
        }
      }

      // ✅ Upload ảnh (nếu Excel chứa link URL ảnh hoặc local path)
      if (rawImageVal) {
        let imageUrlString =
          typeof rawImageVal === "object"
            ? rawImageVal.hyperlink ||
              rawImageVal.text ||
              rawImageVal.toString()
            : rawImageVal.toString();

        if (imageUrlString) {
          const imageLinks = imageUrlString
            .split(/[;,]/)
            .map((s) => s.trim())
            .filter(Boolean);

          for (const link of imageLinks) {
            try {
              let result;

              if (/^https?:\/\//.test(link)) {
                result = await cloudinary.uploader.upload(link, {
                  folder: "myshop/products",
                });
              } else {
                const localPath = link.replace(/\\/g, "/");
                if (fs.existsSync(localPath)) {
                  result = await cloudinary.uploader.upload(localPath, {
                    folder: "myshop/products",
                  });
                }
              }

              if (result) {
                await prisma.product_images.create({
                  data: {
                    product_id: product.id,
                    image_url: result.secure_url,
                    cloudinary_id: result.public_id,
                  },
                });
                console.log(
                  `✅ Uploaded extra image for product ${product.id}`
                );
              }
            } catch (err) {
              console.error(
                `❌ Error uploading image for product ${product.id}:`,
                err.message
              );
            }
          }
        }
      }
      results.push(product);
    }

    // Xoá file Excel local
    try {
      if (req.file && req.file.path) {
        fs.unlinkSync(req.file.path);
      }
    } catch (fileError) {
      console.error("Error deleting temporary file:", fileError);
    }

    res.json({
      message: `Import thành công! Đã tạo ${results.length} sản phẩm`,
      products: results,
      total: results.length,
    });
  } catch (err) {
    console.error("Import error:", err);

    // Xoá file Excel nếu có lỗi
    try {
      if (req.file && req.file.path) {
        fs.unlinkSync(req.file.path);
      }
    } catch (fileError) {
      console.error("Error deleting temporary file on error:", fileError);
    }

    res.status(500).json({
      message: "Lỗi khi import sản phẩm",
      error: err.message,
    });
  }
};

// Product images
export const addProductImages = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!req.files || req.files.length === 0) {
      return res
        .status(400)
        .json({ message: "At least one image is required" });
    }

    // kiểm tra sản phẩm
    const product = await prisma.products.findUnique({
      where: { id: Number(productId) },
    });
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    // upload nhiều ảnh lên Cloudinary
    const uploadedImages = [];
    for (const file of req.files) {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: "myshop/products",
      });

      // xoá file local
      fs.unlinkSync(file.path);

      // lưu DB
      const newImage = await prisma.product_images.create({
        data: {
          product_id: product.id,
          image_url: result.secure_url,
          cloudinary_id: result.public_id,
        },
      });

      uploadedImages.push(newImage);
    }

    res.status(201).json({
      message: "Product images uploaded successfully",
      images: uploadedImages,
    });
  } catch (error) {
    console.error("Error uploading product images:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

//Lấy tất cả ảnh theo productId
export const getProductImagesByIdProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    const product = await prisma.products.findUnique({
      where: { id: Number(productId) },
      include: { product_images: true },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.status(200).json({
      productId: product.id,
      images: product.product_images,
    });
  } catch (error) {
    console.error("Error fetching product images:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Xóa tất cả ảnh của sản phẩm theo productId (API endpoint)
export const deleteAllProductImages = async (req, res) => {
  try {
    const { productId } = req.params;

    // Validate productId
    if (!productId || isNaN(Number(productId))) {
      return res.status(400).json({ message: "Invalid product ID" });
    }

    // Kiểm tra sản phẩm có tồn tại không
    const product = await prisma.products.findUnique({
      where: { id: Number(productId) },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    // Sử dụng helper function
    const result = await deleteAllProductImagesHelper(productId);

    if (result.success) {
      res.status(200).json({
        message: "All product images deleted successfully",
        productId: Number(productId),
        deletedCount: result.deletedCount,
      });
    } else {
      res.status(500).json({
        message: "Failed to delete some images",
        error: result.error,
      });
    }
  } catch (error) {
    console.error("Error deleting all product images:", error);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};

// Hàm hỗ trợ: Xóa tất cả ảnh của sản phẩm (dùng trong controller khác)
export const deleteAllProductImagesHelper = async (productId) => {
  try {
    // Lấy tất cả ảnh của sản phẩm
    const images = await prisma.product_images.findMany({
      where: {
        product_id: Number(productId),
      },
    });

    // Nếu không có ảnh nào thì return
    if (images.length === 0) {
      return {
        success: true,
        deletedCount: 0,
        message: "No images found for this product",
      };
    }

    // Xóa trên Cloudinary
    const deletionPromises = images.map(async (image) => {
      if (image.cloudinary_id) {
        try {
          return await cloudinary.uploader.destroy(image.cloudinary_id);
        } catch (error) {
          console.error(
            `Error deleting image ${image.id} from Cloudinary:`,
            error
          );
          return { error: error.message };
        }
      }
    });

    await Promise.all(deletionPromises);

    // Xóa trong database
    const deleteResult = await prisma.product_images.deleteMany({
      where: {
        product_id: Number(productId),
      },
    });

    return {
      success: true,
      deletedCount: deleteResult.count,
      message: `Deleted ${deleteResult.count} images successfully`,
    };
  } catch (error) {
    console.error("Error in deleteAllProductImagesHelper:", error);
    return {
      success: false,
      error: error.message,
      message: "Failed to delete product images",
    };
  }
};

//Xoá 1 ảnh theo productId + imageId
export const deleteProductImage = async (req, res) => {
  try {
    const { productId, imageId } = req.params;
    // tìm ảnh trong DB
    const image = await prisma.product_images.findFirst({
      where: {
        id: Number(imageId),
        product_id: Number(productId),
      },
    });
    if (!image) {
      return res
        .status(404)
        .json({ message: "Image not found for this product" });
    }
    // xoá trên Cloudinary
    if (image.public_id) {
      await cloudinary.uploader.destroy(image.public_id);
    }
    // xoá DB
    await prisma.product_images.delete({
      where: { id: image.id },
    });
    res.status(200).json({
      message: "Product image deleted successfully",
      deletedImageId: imageId,
    });
  } catch (error) {
    console.error("Error deleting product image:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

/* -------------------- 📏 Product sizes -------------------- */

export const addProdSizes = async (req, res) => {
  try {
    const { productId, size_id } = req.params;
    const { stock_quantity } = req.body;

    if (!size_id || !stock_quantity || !productId) {
      return res.status(400).json({
        message: "Size ID, stock quantity, and Product ID are required.",
      });
    }

    const product = await prisma.products.findUnique({
      where: { id: Number(productId) },
    });
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const size = await prisma.sizes.findUnique({
      where: { id: Number(size_id) },
    });
    if (!size) {
      return res.status(404).json({ message: "Size not found." });
    }

    const newSize = await prisma.product_sizes.create({
      data: {
        product_id: product.id,
        size_id: Number(size_id),
        stock_quantity,
      },
    });

    res.status(201).json({
      message: "Product size added successfully.",
      size: newSize,
    });
  } catch (error) {
    console.error("Error adding product size:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const addProdSizesInventory = async (req, res) => {
  try {
    const { productId, size_id, stock_quantity } = req.body;

    if (!size_id || !stock_quantity) {
      return res
        .status(400)
        .json({ message: "Size ID and stock quantity are required." });
    }

    // Ép kiểu để chắc chắn là Int
    const productIdInt = Number(productId);
    const sizeIdInt = Number(size_id);

    // Check product
    const product = await prisma.products.findUnique({
      where: { id: productIdInt },
    });
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    // Check size
    const size = await prisma.sizes.findUnique({
      where: { id: sizeIdInt },
    });
    if (!size) {
      return res.status(404).json({ message: "Size not found." });
    }

    // Check nếu đã có product + size trong product_sizes
    const existing = await prisma.product_sizes.findFirst({
      where: {
        product_id: productIdInt,
        size_id: sizeIdInt,
      },
    });

    let result;
    if (existing) {
      // Nếu tồn tại thì cộng dồn stock_quantity
      result = await prisma.product_sizes.update({
        where: { id: existing.id },
        data: {
          stock_quantity: existing.stock_quantity + Number(stock_quantity),
        },
      });
    } else {
      // Nếu chưa tồn tại thì tạo mới
      result = await prisma.product_sizes.create({
        data: {
          product_id: productIdInt,
          size_id: sizeIdInt,
          stock_quantity: Number(stock_quantity),
        },
      });
    }

    res.status(201).json({
      message: existing
        ? "Stock quantity updated successfully."
        : "Product size added successfully.",
      size: result,
    });
  } catch (error) {
    console.error("Error adding product size:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const deleteProdSize = async (req, res) => {
  try {
    const { sizeId } = req.params;

    const deleted = await prisma.product_sizes.delete({
      where: { id: Number(sizeId) },
    });

    res
      .status(200)
      .json({ message: "Product size deleted successfully", deleted });
  } catch (error) {
    console.error("Error deleting product size:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const getAllProductSize = async (req, res) => {
  try {
    const productSizes = await prisma.product_sizes.findMany({
      include: {
        sizes: true, // Include toàn bộ thông tin sizes
        products: true,
      },
    });

    res.status(200).json(productSizes);
  } catch (error) {
    console.error("Error fetching all product sizes:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const getProdSizeId = async (req, res) => {
  try {
    const { size_label } = req.params;

    // Tìm size_id từ bảng sizes
    const size = await prisma.sizes.findUnique({
      where: { size_label },
    });

    if (!size) {
      return res.status(404).json({ message: "Size not found" });
    }

    res.status(200).json(size);
  } catch (error) {
    console.error("Error fetching size ID:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const updateProdSize = async (req, res) => {
  try {
    const { productId, sizeId } = req.params;
    const { stock_quantity } = req.body;

    if (stock_quantity === undefined) {
      return res.status(400).json({
        message: "stock_quantity là bắt buộc",
      });
    }

    const productIdNum = Number(productId);
    const sizeIdNum = Number(sizeId);
    const updated = await prisma.product_sizes.updateMany({
      where: { product_id: productIdNum, size_id: sizeIdNum },
      data: { stock_quantity },
    });

    if (updated.count === 0) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy size cho sản phẩm này" });
    }

    res.status(200).json({
      message: "Cập nhật stock thành công",
      product_id: productIdNum,
      size_id: sizeIdNum,
      stock_quantity,
    });
  } catch (error) {
    console.error("Error updating product size:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const getSizeLabels = async (req, res) => {
  try {
    const sizes = await prisma.sizes.findMany({
      select: {
        id: true,
        size_label: true,
      },
    });
    res.status(200).json(sizes);
  } catch (error) {
    console.error("Error retrieving size labels:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const decreaseProdSizeStock = async (
  product_id,
  size_id,
  quantity = 1
) => {
  try {
    const size = await prisma.product_sizes.findUnique({
      where: { product_id_size_id: { product_id, size_id } },
    });

    if (!size) throw new Error("Size không tồn tại cho sản phẩm này");
    if (size.stock_quantity - size.reserved_quantity < quantity) {
      throw new Error("Không đủ hàng trong kho");
    }

    await prisma.product_sizes.update({
      where: { id: size.id },
      data: {
        reserved_quantity: size.reserved_quantity + quantity,
      },
    });

    return { success: true, message: "Đã giữ hàng (reserve)" };
  } catch (error) {
    console.error("Error reserving stock:", error);
    return { success: false, message: error.message };
  }
};

// thực sự trừ stock_quantity (dành cho đơn hàng đã thanh toán)
export const actuallyDecreaseStock = async (
  product_id,
  size_id,
  quantity = 1
) => {
  try {
    const size = await prisma.product_sizes.findUnique({
      where: { product_id_size_id: { product_id, size_id } },
    });

    if (!size) throw new Error("Size không tồn tại cho sản phẩm này");
    if (size.stock_quantity < quantity) {
      throw new Error("Không đủ hàng trong kho");
    }

    await prisma.product_sizes.update({
      where: { id: size.id },
      data: {
        stock_quantity: size.stock_quantity - quantity,
      },
    });

    return { success: true, message: "Đã trừ stock thành công" };
  } catch (error) {
    console.error("Error decreasing stock:", error);
    return { success: false, message: error.message };
  }
};

/* -------------------- 📏 Search -------------------- */

export const searchProducts = async (req, res) => {
  try {
    const {
      q,
      minPrice,
      maxPrice,
      category,
      size,
      page = 1,
      limit = 12,
    } = req.query;

    const filters = {};

    if (q) {
      filters.OR = [
        { name: { contains: q } },
        { description: { contains: q } },
        { categories: { name: { contains: q } } },
      ];
    }
    if (category) {
      filters.categories = { name: { contains: category } };
    }

    if (minPrice || maxPrice) {
      filters.price = {};
      if (minPrice) filters.price.gte = parseFloat(minPrice);
      if (maxPrice) filters.price.lte = parseFloat(maxPrice);
    }

    if (size) {
      filters.product_sizes = {
        some: {
          sizes: { size_label: size },
        },
      };
    }
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const total = await prisma.products.count({ where: filters });
    const products = await prisma.products.findMany({
      where: filters,
      include: {
        categories: { select: { name: true } },
        product_images: { select: { image_url: true }, take: 1 },
        product_sizes: { include: { sizes: true } },
      },
      skip,
      take: parseInt(limit),
    });

    if (products.length === 0) {
      return res.json({
        results: [],
      });
    }

    const formatted = products.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.price,
      category_name: p.categories?.name || null,
      thumbnail: p.product_images[0]?.image_url || null,
      sizes: p.product_sizes?.map((ps) => ps.sizes?.size_label) || [],
    }));

    res.json({
      message: "Products retrieved successfully",
      results: formatted,
      totalPages: Math.ceil(total / parseInt(limit)),
    });
  } catch (error) {
    console.error("Error searching products:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const searchProductsNoPagination = async (req, res) => {
  try {
    const { q, minPrice, maxPrice, category, size } = req.query;

    const filters = {};

    if (q) {
      filters.OR = [
        { name: { contains: q } },
        { description: { contains: q } },
        { categories: { name: { contains: q } } },
      ];
    }
    if (category) {
      filters.categories = { name: { contains: category } };
    }

    if (minPrice || maxPrice) {
      filters.price = {};
      if (minPrice) filters.price.gte = parseFloat(minPrice);
      if (maxPrice) filters.price.lte = parseFloat(maxPrice);
    }

    if (size) {
      filters.product_sizes = {
        some: {
          sizes: { size_label: size },
        },
      };
    }

    const products = await prisma.products.findMany({
      where: filters,
      include: {
        categories: { select: { name: true } },
        product_images: { select: { image_url: true }, take: 1 },
        product_sizes: { include: { sizes: true } },
      },
    });

    if (products.length === 0) {
      return res.json({
        results: [],
      });
    }

    const formatted = products.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.price,
      category_name: p.categories?.name || null,
      thumbnail: p.product_images[0]?.image_url || null,
      sizes: p.product_sizes?.map((ps) => ps.sizes?.size_label) || [],
      create_at: p.created_at,
      stock_quantity: p.product_sizes.reduce(
        (sum, ps) => sum + ps.stock_quantity,
        0
      ),
      created_at: p.created_at,
    }));

    res.json({
      message: "Products retrieved successfully",
      results: formatted,
    });
  } catch (error) {
    console.error("Error searching products:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
