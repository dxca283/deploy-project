import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import AuthContext from "../../context/AuthContext.jsx";
import {
  addProductSize,
  createProduct,
  deleteProduct,
  deleteProductSize,
  getProductsInventory,
  getSizeLabels,
  updateProduct,
  updateProductSize,
  uploadProductImages,
} from "../../services/prodApi.js";
import { createCategory, deleteCategory, getCategories } from "../../services/categoryApi.js";

const emptyForm = (categoryId = null) => ({
  category_id: categoryId,
  name: "",
  description: "",
  price: "",
  product_sizes: [],
});

const normalizeProduct = (product) => ({
  ...product,
  price: Number(product.price),
  product_images: product.product_images || [],
  product_sizes: product.product_sizes || [],
});

export default function ManageProductsPage() {
  const { token } = useContext(AuthContext);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sizeLabels, setSizeLabels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [isProductModalOpen, setProductModalOpen] = useState(false);
  const [isCategoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [newImageFiles, setNewImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);

  const sizeNameById = useMemo(
    () => Object.fromEntries(sizeLabels.map((size) => [size.id, size.size_label])),
    [sizeLabels]
  );

  const loadCategories = useCallback(async () => {
    const categoryData = await getCategories();
    setCategories(categoryData);
    return categoryData;
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [productData, , sizes] = await Promise.all([
        getProductsInventory(token),
        loadCategories(),
        getSizeLabels(),
      ]);
      setProducts(productData.map(normalizeProduct));
      setSizeLabels(sizes);
    } catch (loadError) {
      setError(loadError.message || "Không thể tải dữ liệu quản lý sản phẩm");
    } finally {
      setLoading(false);
    }
  }, [loadCategories, token]);

  useEffect(() => {
    if (token) loadData();
  }, [loadData, token]);

  const closeProductModal = () => {
    setProductModalOpen(false);
    setEditingProduct(null);
    setNewImageFiles([]);
    setImagePreviews([]);
  };

  const openAddProduct = () => {
    setEditingProduct(null);
    setForm(emptyForm(categories[0]?.id ?? null));
    setNewImageFiles([]);
    setImagePreviews([]);
    setProductModalOpen(true);
  };

  const openEditProduct = (product) => {
    setEditingProduct(product);
    setForm({
      category_id: product.category_id,
      name: product.name,
      description: product.description || "",
      price: String(product.price),
      product_sizes: product.product_sizes.map((size) => ({ ...size })),
    });
    setNewImageFiles([]);
    setImagePreviews([]);
    setProductModalOpen(true);
  };

  const handleImageFiles = (files) => {
    const selectedFiles = Array.from(files || []);
    setNewImageFiles((current) => [...current, ...selectedFiles]);
    setImagePreviews((current) => [
      ...current,
      ...selectedFiles.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })),
    ]);
  };

  const saveSizes = async (productId, originalSizes, currentSizes) => {
    const originalById = new Map(originalSizes.map((size) => [size.id, size]));
    const currentIds = new Set(currentSizes.filter((size) => size.id).map((size) => size.id));

    await Promise.all(
      originalSizes
        .filter((size) => !currentIds.has(size.id))
        .map((size) => deleteProductSize(size.id, token))
    );

    await Promise.all(
      currentSizes.map((size) => {
        const originalSize = originalById.get(size.id);
        if (originalSize && originalSize.size_id === size.size_id) {
          return updateProductSize(productId, size.size_id, size.stock_quantity, token);
        }
        if (originalSize) {
          return Promise.all([
            deleteProductSize(originalSize.id, token),
            addProductSize(productId, size.size_id, size.stock_quantity, token),
          ]);
        }
        return addProductSize(productId, size.size_id, size.stock_quantity, token);
      })
    );
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    if (!form.category_id) {
      setError("Vui lòng chọn danh mục sản phẩm");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const payload = {
        category_id: Number(form.category_id),
        name: form.name.trim(),
        description: form.description.trim() || null,
        price: Number(form.price),
      };
      const originalSizes = editingProduct?.product_sizes || [];
      const result = editingProduct
        ? await updateProduct(editingProduct.id, payload, token)
        : await createProduct({
            ...payload,
            images: [],
            sizes: form.product_sizes.map(({ size_id, stock_quantity }) => ({
              size_id: Number(size_id),
              stock_quantity: Number(stock_quantity),
            })),
          }, token);
      const productId = editingProduct?.id || result.id || result.product?.id;
      if (!productId) throw new Error("API không trả về ID sản phẩm");

      if (editingProduct) await saveSizes(productId, originalSizes, form.product_sizes);
      if (newImageFiles.length) await uploadProductImages(productId, newImageFiles, token);

      closeProductModal();
      await loadData();
    } catch (saveError) {
      setError(saveError.message || "Không thể lưu sản phẩm");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm("Xác nhận xoá sản phẩm này?")) return;
    setError("");
    try {
      await deleteProduct(id, token);
      await loadData();
    } catch (deleteError) {
      setError(deleteError.message || "Không thể xoá sản phẩm");
    }
  };

  const addSizeToForm = () => {
    const unusedSize = sizeLabels.find(
      (size) => !form.product_sizes.some((productSize) => productSize.size_id === size.id)
    );
    if (!unusedSize) return;
    setForm((current) => ({
      ...current,
      product_sizes: [
        ...current.product_sizes,
        { size_id: unusedSize.id, size_label: unusedSize.size_label, stock_quantity: 0 },
      ],
    }));
  };

  const addCategory = async () => {
    const name = newCategoryName.trim();
    const description = newCategoryDescription.trim();
    if (!name || !description) {
      setError("Tên và mô tả danh mục là bắt buộc");
      return;
    }
    try {
      const createdCategory = await createCategory({ name, description }, token);
      const category = {
        id: createdCategory.categoryId,
        name: createdCategory.name || name,
        description: createdCategory.description || description,
      };
      setCategories((current) => [...current, category]);
      setNewCategoryName("");
      setNewCategoryDescription("");
      setForm((current) => ({
        ...current,
        category_id: current.category_id || category.id || null,
      }));
    } catch (categoryError) {
      setError(categoryError.message || "Không thể tạo danh mục");
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm("Xác nhận xoá danh mục này?")) return;
    try {
      await deleteCategory(id, token);
      await loadCategories();
    } catch (categoryError) {
      setError(categoryError.message || "Không thể xoá danh mục");
    }
  };

  const getCategoryName = (id) => categories.find((category) => category.id === id)?.name || "(Không có)";

  if (loading) return <div className="p-6 text-white">Đang tải dữ liệu...</div>;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-white">Quản lý sản phẩm</h1>
        <div className="flex gap-2">
          <button onClick={() => setCategoryModalOpen(true)} className="px-3 py-2 rounded-lg border border-gray-700 bg-gray-900 text-amber-50">
            📂 Quản lý danh mục
          </button>
          <button onClick={openAddProduct} className="px-3 py-2 rounded-lg bg-violet-600 text-white">
            ➕ Thêm sản phẩm
          </button>
        </div>
      </div>
      {error && <div className="mb-4 rounded border border-red-700 bg-red-950 px-3 py-2 text-red-200">{error}</div>}

      <div className="border border-gray-700 rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-800 text-white">
            <tr>
              <th className="p-3 text-left">#</th><th className="p-3 text-left">Ảnh</th><th className="p-3 text-left">Tên</th>
              <th className="p-3 text-left">Danh mục</th><th className="p-3 text-left">Giá</th><th className="p-3 text-left">Kho (sizes)</th><th className="p-3 text-left">Hành động</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id} className="border-t border-gray-700 text-white">
                <td className="p-3 align-top">{product.id}</td>
                <td className="p-3"><img src={product.product_images[0]?.image_url || "https://via.placeholder.com/150?text=No+Image"} alt={product.name} className="w-16 h-12 rounded object-cover" /></td>
                <td className="p-3 align-top"><div className="font-medium">{product.name}</div><div className="text-xs text-gray-300 line-clamp-2">{product.description}</div></td>
                <td className="p-3 align-top text-gray-300">{getCategoryName(product.category_id)}</td>
                <td className="p-3 align-top text-green-400 font-semibold">₫{product.price.toLocaleString()}</td>
                <td className="p-3 align-top"><div className="flex gap-2 flex-wrap">
                  {product.product_sizes.map((size) => <span key={size.id} className="border rounded px-2 py-1 bg-gray-800 border-gray-700">{sizeNameById[size.size_id] || size.size_id}: {size.stock_quantity ?? 0}</span>)}
                </div></td>
                <td className="p-3 align-top"><div className="flex gap-2">
                  <button onClick={() => openEditProduct(product)} className="px-3 py-1 rounded-lg bg-blue-600 text-white">Sửa</button>
                  <button onClick={() => handleDeleteProduct(product.id)} className="px-3 py-1 rounded-lg bg-red-600 text-white">Xoá</button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isProductModalOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-start justify-center p-4 z-50">
          <div className="bg-dark-100 w-full max-w-3xl rounded-2xl border border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4"><h2 className="text-lg font-semibold text-white">{editingProduct ? "Sửa sản phẩm" : "Thêm sản phẩm"}</h2><button onClick={closeProductModal} className="text-gray-400">✖</button></div>
            <form onSubmit={saveProduct} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Tên sản phẩm" className="w-full bg-gray-900 border border-gray-700 text-white rounded px-3 py-2" />
                <select required value={form.category_id ?? ""} onChange={(event) => setForm({ ...form, category_id: Number(event.target.value) })} className="w-full bg-gray-900 border border-gray-700 text-white rounded px-3 py-2">
                  <option value="">(Chọn danh mục)</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </div>
              <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Mô tả" className="w-full bg-gray-900 border border-gray-700 text-white rounded px-3 py-2" rows={3} />
              <input required min="0" type="number" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="Giá" className="w-full bg-gray-900 border border-gray-700 text-white rounded px-3 py-2" />
              <div><label className="block text-sm text-white">Hình ảnh</label><input type="file" multiple accept="image/*" onChange={(event) => handleImageFiles(event.target.files)} className="text-sm text-white" /><div className="flex gap-2 mt-2">{editingProduct?.product_images.map((image) => <img key={image.id} src={image.image_url} alt="" className="w-20 h-20 object-cover rounded" />)}{imagePreviews.map((image) => <img key={image.url} src={image.url} alt={image.name} className="w-20 h-20 object-cover rounded" />)}</div></div>
              <div><label className="block text-sm font-medium text-white">Kích thước & tồn kho</label>{form.product_sizes.map((size, index) => <div key={size.id || size.size_id} className="flex gap-2 mt-2">
                <select value={size.size_id} onChange={(event) => setForm((current) => ({ ...current, product_sizes: current.product_sizes.map((item, itemIndex) => itemIndex === index ? { ...item, size_id: Number(event.target.value), size_label: sizeNameById[event.target.value] } : item) }))} className="border border-gray-700 bg-gray-900 text-white px-2 py-1 rounded">{sizeLabels.map((label) => <option key={label.id} value={label.id}>{label.size_label}</option>)}</select>
                <input required min="0" type="number" value={size.stock_quantity ?? 0} onChange={(event) => setForm((current) => ({ ...current, product_sizes: current.product_sizes.map((item, itemIndex) => itemIndex === index ? { ...item, stock_quantity: Number(event.target.value) } : item) }))} className="border border-gray-700 bg-gray-900 text-white px-2 py-1 w-28 rounded" />
                <button type="button" onClick={() => setForm((current) => ({ ...current, product_sizes: current.product_sizes.filter((_, itemIndex) => itemIndex !== index) }))} className="px-2 py-1 rounded bg-red-500 text-white">X</button>
              </div>)}<button type="button" onClick={addSizeToForm} className="mt-2 px-3 py-1 rounded bg-green-600 text-white">Thêm kích thước</button></div>
              <div className="flex justify-end gap-2"><button type="button" onClick={closeProductModal} className="px-3 py-1 rounded bg-gray-800 text-white">Huỷ</button><button disabled={saving} type="submit" className="px-4 py-1 rounded bg-violet-600 text-white">{saving ? "Đang lưu..." : "Lưu"}</button></div>
            </form>
          </div>
        </div>
      )}

      {isCategoryModalOpen && <div className="fixed inset-0 bg-black/40 flex items-start justify-center p-4 z-40"><div className="bg-dark-100 w-full max-w-xl rounded-2xl border border-gray-700 p-6">
        <div className="flex items-center justify-between mb-4"><h2 className="text-lg font-semibold text-white">Quản lý danh mục</h2><button onClick={() => setCategoryModalOpen(false)} className="text-gray-400">✖</button></div>
        <div className="space-y-2"><input placeholder="Tên danh mục" value={newCategoryName} onChange={(event) => setNewCategoryName(event.target.value)} className="w-full bg-gray-900 border border-gray-700 text-white px-3 py-2 rounded" /><input placeholder="Mô tả danh mục" value={newCategoryDescription} onChange={(event) => setNewCategoryDescription(event.target.value)} className="w-full bg-gray-900 border border-gray-700 text-white px-3 py-2 rounded" /><button onClick={addCategory} className="px-3 py-2 rounded bg-green-600 text-white">Thêm</button></div>
        <table className="min-w-full mt-4 text-white"><tbody>{categories.map((category) => <tr key={category.id} className="border-t border-gray-700"><td className="px-2 py-2">{category.id}</td><td className="px-2 py-2">{category.name}</td><td className="px-2 py-2"><button onClick={() => handleDeleteCategory(category.id)} className="px-2 py-1 rounded bg-red-600 text-white">Xoá</button></td></tr>)}</tbody></table>
      </div></div>}
    </div>
  );
}
