import { Link } from "react-router-dom";
import { useFavorite } from "../hooks/useFavorite.js";
import { useState } from "react";
import { FaHeart, FaRegHeart } from "react-icons/fa";
import { toast } from "react-toastify";
import { useAuth } from "../hooks/useAuth.js";

const ProductCard = ({ product, onRemove }) => {
  const { token } = useAuth();
  const { favorites, addFavorite, removeFavorite } = useFavorite();
  const [isRemoving, setIsRemoving] = useState(false);

  const imageUrl =
    product.thumbnail ||
    product.product_images?.[0]?.image_url ||
    "/placeholder.png";
  const price = product.price ?? 0;
  const isLiked = favorites.some((item) => item.product_id === product.id);

  const handleToggleFavorite = async (e) => {
    e.preventDefault();
    if (!token) {
      toast.error("Vui lòng đăng nhập để thêm sản phẩm yêu thích");
      return;
    }

    try {
      if (isLiked) {
        await removeFavorite(product.id);
        if (onRemove) {
          setIsRemoving(true);
          setTimeout(() => {
            onRemove();
          }, 300);
        }
      } else {
        await addFavorite(product.id, product);
      }
    } catch (err) {
      console.error(err);
      toast.error("Có lỗi xảy ra, vui lòng thử lại");
    }
  };

  return (
    <Link
      to={`/ProductDetail/${product.id}`}
      className={`product-card block rounded-lg overflow-hidden shadow hover:shadow-lg transition 
        ${isRemoving ? "opacity-0 transform scale-95 transition duration-300" : "opacity-100"}`}
    >
      <img
        src={imageUrl}
        alt={product.name || "Sản phẩm"}
        className="w-full h-48 object-cover"
      />
      <div className="p-4">
        <h3 className="font-semibold">{product.name || "Chưa có tên"}</h3>
        <div className="content mt-2 flex items-center justify-between">
          <span>{price.toLocaleString("vi-VN")}$</span>
          <div
            className="cursor-pointer text-red-500 text-xl hover:text-red-600 transition-colors"
            onClick={handleToggleFavorite}
          >
            {isLiked ? <FaHeart /> : <FaRegHeart />}
          </div>
        </div>
      </div>
    </Link>
  );
};

export default ProductCard;
