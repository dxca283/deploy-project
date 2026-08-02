import { createContext, useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth.js";
import {
  addFavoriteProduct,
  getFavoriteProducts,
  removeFavoriteProduct,
} from "../services/userApi.js";

const FavoriteContext = createContext();

const buildFavoriteItem = (productId, productData, serverFavorite = null) => {
  if (serverFavorite && typeof serverFavorite === "object") {
    return {
      ...serverFavorite,
      product_id: serverFavorite.product_id ?? productId,
      products: serverFavorite.products ?? productData,
    };
  }

  return {
    product_id: productId,
    products: productData,
  };
};

export const FavoriteProvider = ({ children }) => {
  const { token } = useAuth();
  const [favorites, setFavorites] = useState([]);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  const lastLoadedTokenRef = useRef(null);
  const favoritesRequestRef = useRef(null);

  const clearFavoritesState = useCallback(() => {
    setFavorites((prev) => (prev.length === 0 ? prev : []));
    setFavoritesLoading((prev) => (prev === false ? prev : false));
    lastLoadedTokenRef.current = null;
    favoritesRequestRef.current = null;
  }, []);

  const refreshFavorites = useCallback(
    async (authToken = token) => {
      if (!authToken) {
        clearFavoritesState();
        return [];
      }

      if (favoritesRequestRef.current) {
        return await favoritesRequestRef.current;
      }

      setFavoritesLoading(true);
      const request = (async () => {
        const data = await getFavoriteProducts(authToken);
        const normalizedFavorites = Array.isArray(data) ? data : [];
        setFavorites(normalizedFavorites);
        lastLoadedTokenRef.current = authToken;
        return normalizedFavorites;
      })();

      favoritesRequestRef.current = request;

      try {
        return await request;
      } finally {
        if (favoritesRequestRef.current === request) {
          favoritesRequestRef.current = null;
        }
        setFavoritesLoading(false);
      }
    },
    [clearFavoritesState, favorites, token],
  );

  const addFavorite = useCallback(
    async (productId, productData = null) => {
      if (!token) return null;

      const existingFavorite = favorites.some(
        (item) => item.product_id === productId,
      );
      if (existingFavorite) {
        return null;
      }

      try {
        const serverFavorite = await addFavoriteProduct(token, productId);
        const favoriteItem = buildFavoriteItem(
          productId,
          productData,
          serverFavorite,
        );

        setFavorites((prev) => {
          if (prev.some((item) => item.product_id === productId)) {
            return prev;
          }
          return [...prev, favoriteItem];
        });

        return favoriteItem;
      } catch (error) {
        console.error(error);
        throw error;
      }
    },
    [favorites, token],
  );

  const removeFavorite = useCallback(
    async (productId) => {
      if (!token) return null;

      try {
        await removeFavoriteProduct(token, productId);
        setFavorites((prev) =>
          prev.filter((item) => item.product_id !== productId),
        );
        return productId;
      } catch (error) {
        console.error(error);
        throw error;
      }
    },
    [token],
  );

  useEffect(() => {
    if (!token) {
      clearFavoritesState();
      return;
    }

    if (lastLoadedTokenRef.current === token) {
      return;
    }

    refreshFavorites(token);
  }, [clearFavoritesState, refreshFavorites, token]);

  return (
    <FavoriteContext.Provider
      value={{
        favorites,
        favoritesLoading,
        refreshFavorites,
        addFavorite,
        removeFavorite,
      }}
    >
      {children}
    </FavoriteContext.Provider>
  );
};

export default FavoriteContext;
