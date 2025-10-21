import prisma from "../database/db_conn.js";


export const getCategories = async (req, res) => {
  try {
    const categories = await prisma.categories.findMany({
      select: { 
        id: true,
       name: true,
       description: true,
       banner_url: true
      },
    });

    res.status(200).json(categories);
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const getCategoriesByName = async (req, res) => {
  try {
    const { name } = req.params; 
    
    if (!name) {
      return res.status(400).json({ message: "Name is required" });
    }

    const categories = await prisma.categories.findMany({
      select: {
        id: true,
        name: true, 
      },
      where: {
        name
      },
    });

    if (categories.length === 0) {
      return res.status(404).json({ message: "No categories found" });
    }

    res.status(200).json(categories);
  } catch (error) {
    console.error("Error fetching categories by name:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const addCategories = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || !description) {
      return res
        .status(400)
        .json({ message: "Name and description are required" });
    }
    const newCategory = await prisma.categories.create({
      data: {
        name,
        description,
      },
    });

    res.status(201).json({
      message: "Category created successfully",
      categoryId: newCategory.id,
      name: newCategory.name,
      description: newCategory.description,
    });
  } catch (error) {
    console.error("Error creating category:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const removeCategory = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ message: "Category ID is required" });
    }
    await prisma.categories.delete({
      where: { id: Number(id) },
    });
    res.status(204).send();
  } catch (error) {
    console.error("Error removing category:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;
    if (!id) {
      return res.status(400).json({ message: "Category ID is required" });
    }
    const updatedCategory = await prisma.categories.update({
      where: { id: Number(id) },
      data: {
        name,
        description,
      },
    });
    res.status(200).json({
      message: "Category updated successfully",
      categoryId: updatedCategory.id,
      name: updatedCategory.name,
      description: updatedCategory.description,
    });
  } catch (error) {
    console.error("Error updating category:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const getCategoryById = async (req, res) => {
  try {
    const { cat_id } = req.params;
    if (!cat_id) {
      return res.status(400).json({ message: "Category ID is required" });
    }

    const category = await prisma.categories.findUnique({
      where: { id: Number(cat_id) },
    });

    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    res.status(200).json(category);
  } catch (error) {
    console.error("Error fetching category by ID:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};