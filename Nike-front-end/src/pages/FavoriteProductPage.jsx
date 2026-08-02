import React from "react";
import { useFavorite } from "../hooks/useFavorite.js";
import ProductCard from "../components/ProductCard.jsx";
import Spinner from "../components/Spinner.jsx";

const FavoriteProductsPage = () => {
  const { favorites, favoritesLoading } = useFavorite();

  if (favoritesLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="p-4">
      <h2 className="text-5xl text-gradient text-center font-semibold mb-4">
        Sản phẩm yêu thích
      </h2>
      {favorites.length === 0 ? (
        <p className="text-3xl text-gradient">
          Chưa có sản phẩm yêu thích nào.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {favorites.map((favorite) => (
            <ProductCard
              key={favorite.product_id}
              product={favorite.products}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default FavoriteProductsPage;
