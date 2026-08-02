import { useContext } from "react";
import FavoriteContext from "../context/FavoriteContext.jsx";

export const useFavorite = () => useContext(FavoriteContext);
