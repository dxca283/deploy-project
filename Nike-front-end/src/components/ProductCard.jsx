import { Link } from "react-router-dom";
import { useState } from "react";
import { FaHeart, FaRegHeart } from "react-icons/fa";
import { toast } from "react-toastify";
import { useFavorite } from "../hooks/useFavorite.js";
import { useAuth } from "../hooks/useAuth.js";

const ProductCard = ({ product, onRemove }) => {
  const { token } = useAuth();
  const { favorites, addFavorite, removeFavorite } = useFavorite();
  const [isUpdating, setIsUpdating] = useState(false);

  const imageUrl =
    product.thumbnail ||
    product.product_images?.[0]?.image_url ||
    "/placeholder.png";
  const price = product.price ?? 0;
  const isLiked = favorites.some((item) => item.product_id === product.id);

  const handleToggleFavorite = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!token) {
      toast.error("Vui lòng đăng nhập để thêm sản phẩm yêu thích");
      return;
    }

    if (isUpdating) {
      return;
    }

    setIsUpdating(true);
    try {
      if (isLiked) {
        await removeFavorite(product.id);
        if (onRemove) {
          onRemove();
        }
      } else {
        await addFavorite(product.id, product);
      }
    } catch (err) {
      console.error(err);
      toast.error("Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Link
      to={`/ProductDetail/${product.id}`}
      className="product-card block rounded-lg overflow-hidden shadow hover:shadow-lg transition"
    >
      <img
        src={imageUrl}
        alt={product.name || "Sản phẩm"}
        className="w-full h-48 object-cover"
      />
      <div className="p-4">
        <h3 className="font-semibold">{product.name || "Chưa có tên"}</h3>
        <div className="content mt-2 flex items-center justify-between">
          <span>{price.toLocaleString("vi-VN")} $</span>
          <button
            type="button"
            className="cursor-pointer text-red-500 text-xl hover:text-red-600 transition-colors"
            onClick={handleToggleFavorite}
            disabled={isUpdating}
            aria-label={isLiked ? "Xóa yêu thích" : "Thêm vào yêu thích"}
          >
            {isLiked ? <FaHeart /> : <FaRegHeart />}
          </button>
        </div>
      </div>
    </Link>
  );
};

export default ProductCard;
