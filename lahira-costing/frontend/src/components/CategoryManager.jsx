import { useState, useEffect } from "react";
import { Plus, Trash2, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { categoriesApi } from "@/lib/api";
import { toast } from "sonner";

const CategoryManager = ({ type, onCategoryChange }) => {
  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchCategories = async () => {
    try {
      const res = await categoriesApi.get(type);
      setCategories(res.data);
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  useEffect(() => {
    if (dialogOpen) {
      fetchCategories();
    }
  }, [dialogOpen, type]);

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategory.trim()) {
      toast.error("Nama kategori tidak boleh kosong");
      return;
    }

    try {
      setLoading(true);
      await categoriesApi.create(type, { name: newCategory.trim(), type });
      toast.success("Kategori berhasil ditambahkan");
      setNewCategory("");
      fetchCategories();
      if (onCategoryChange) onCategoryChange();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Gagal menambahkan kategori");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!categoryToDelete) return;

    try {
      await categoriesApi.delete(type, categoryToDelete);
      toast.success("Kategori berhasil dihapus");
      setDeleteDialogOpen(false);
      setCategoryToDelete(null);
      fetchCategories();
      if (onCategoryChange) onCategoryChange();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Gagal menghapus kategori");
    }
  };

  const openDeleteDialog = (category) => {
    setCategoryToDelete(category);
    setDeleteDialogOpen(true);
  };

  const title = type === "ingredient" ? "Kategori Bahan" : "Kategori Produk";

  return (
    <>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="border-[#E6E6E1] text-[#5C6B61] hover:bg-[#F5F5F0]"
            data-testid={`${type}-category-manager-btn`}
          >
            <Tag className="h-4 w-4 mr-1" />
            Edit Kategori
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-[#1A3626] font-['Manrope']">
              {title}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            {/* Add New Category */}
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <Input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Nama kategori baru"
                className="border-[#E6E6E1] focus:border-[#1A3626]"
                data-testid={`${type}-new-category-input`}
              />
              <Button
                type="submit"
                disabled={loading}
                className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white"
                data-testid={`${type}-add-category-btn`}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </form>

            {/* Category List */}
            <div className="space-y-2">
              <Label className="text-sm text-[#5C6B61]">Daftar Kategori</Label>
              <div className="border border-[#E6E6E1] rounded-lg divide-y divide-[#E6E6E1] max-h-64 overflow-y-auto">
                {categories.length === 0 ? (
                  <div className="p-4 text-center text-[#849B87] text-sm">
                    Belum ada kategori
                  </div>
                ) : (
                  categories.map((category) => (
                    <div
                      key={category}
                      className="flex items-center justify-between p-3 hover:bg-[#F5F5F0]/50"
                    >
                      <span className="text-[#1A3626] font-medium">{category}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openDeleteDialog(category)}
                        className="h-8 w-8 p-0 hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="h-4 w-4 text-[#991B1B]" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#1A3626] font-['Manrope']">
              Hapus Kategori?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[#5C6B61]">
              Apakah Anda yakin ingin menghapus kategori <strong>{categoryToDelete}</strong>?
              Kategori yang sedang digunakan tidak dapat dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[#E6E6E1]">Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteCategory}
              className="bg-[#991B1B] hover:bg-[#7F1D1D] text-white"
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default CategoryManager;
