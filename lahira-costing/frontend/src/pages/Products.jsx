import { useState, useEffect } from "react";
import { Plus, Search, Edit2, Trash2, ChefHat, DollarSign } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { productsApi, ingredientsApi, categoriesApi } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { PRODUCTS } from "@/constants/testIds";
import { toast } from "sonner";
import CategoryManager from "@/components/CategoryManager";

const DEFAULT_CATEGORIES = ["Food", "Beverage", "Dessert", "Snack"];

const emptyIngredient = {
  ingredient_id: "",
  ingredient_name: "",
  quantity: 0,
  unit: "",
  cost: 0,
};

const emptyForm = {
  name: "",
  category: "Food",
  description: "",
  selling_price: 0,
  ingredients: [{ ...emptyIngredient }],
};

const Products = () => {
  const [products, setProducts] = useState([]);
  const [allIngredients, setAllIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (categoryFilter) params.category = categoryFilter;
      const res = await productsApi.getAll(params);
      setProducts(res.data);
    } catch (error) {
      toast.error("Gagal memuat data produk");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await categoriesApi.get("product");
      if (res.data?.length > 0) {
        setCategories(res.data);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  const fetchIngredients = async () => {
    try {
      const res = await ingredientsApi.getAll();
      setAllIngredients(res.data);
    } catch (error) {
      console.error("Error fetching ingredients:", error);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchIngredients();
  }, [search, categoryFilter]);

  const handleOpenDialog = (product = null) => {
    if (product) {
      setSelectedProduct(product);
      setForm({
        name: product.name,
        category: product.category,
        description: product.description || "",
        selling_price: product.selling_price,
        ingredients: product.ingredients?.length > 0 
          ? product.ingredients 
          : [{ ...emptyIngredient }],
      });
    } else {
      setSelectedProduct(null);
      setForm(emptyForm);
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedProduct(null);
    setForm(emptyForm);
  };

  const handleIngredientChange = (index, ingredientId) => {
    const ingredient = allIngredients.find(i => i.id === ingredientId);
    if (!ingredient) return;

    const newIngredients = [...form.ingredients];
    newIngredients[index] = {
      ...newIngredients[index],
      ingredient_id: ingredient.id,
      ingredient_name: ingredient.name,
      unit: ingredient.unit,
      cost: newIngredients[index].quantity * ingredient.price_per_unit,
    };
    setForm({ ...form, ingredients: newIngredients });
  };

  const handleIngredientQtyChange = (index, quantity) => {
    const newIngredients = [...form.ingredients];
    const ingredient = allIngredients.find(i => i.id === newIngredients[index].ingredient_id);
    newIngredients[index] = {
      ...newIngredients[index],
      quantity,
      cost: ingredient ? quantity * ingredient.price_per_unit : 0,
    };
    setForm({ ...form, ingredients: newIngredients });
  };

  const addIngredient = () => {
    setForm({ ...form, ingredients: [...form.ingredients, { ...emptyIngredient }] });
  };

  const removeIngredient = (index) => {
    if (form.ingredients.length === 1) return;
    const newIngredients = form.ingredients.filter((_, i) => i !== index);
    setForm({ ...form, ingredients: newIngredients });
  };

  const calculateTotalCost = () => {
    return form.ingredients.reduce((sum, ing) => sum + (ing.cost || 0), 0);
  };

  const calculateProfit = () => {
    return form.selling_price - calculateTotalCost();
  };

  const calculateMargin = () => {
    if (form.selling_price <= 0) return 0;
    return (calculateProfit() / form.selling_price) * 100;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const validIngredients = form.ingredients.filter(ing => ing.ingredient_id && ing.quantity > 0);
    
    if (!form.name || form.selling_price <= 0) {
      toast.error("Mohon lengkapi nama dan harga jual");
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        ...form,
        ingredients: validIngredients,
      };

      if (selectedProduct) {
        await productsApi.update(selectedProduct.id, payload);
        toast.success("Produk berhasil diperbarui");
      } else {
        await productsApi.create(payload);
        toast.success("Produk berhasil ditambahkan");
      }
      handleCloseDialog();
      fetchProducts();
      fetchCategories();
    } catch (error) {
      toast.error("Gagal menyimpan data produk");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedProduct) return;
    try {
      await productsApi.delete(selectedProduct.id);
      toast.success("Produk berhasil dihapus");
      setDeleteDialogOpen(false);
      setSelectedProduct(null);
      fetchProducts();
    } catch (error) {
      toast.error("Gagal menghapus produk");
    }
  };

  const openDeleteDialog = (product) => {
    setSelectedProduct(product);
    setDeleteDialogOpen(true);
  };

  return (
    <div data-testid={PRODUCTS.container} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1A3626] font-['Manrope']">Produk & Resep</h1>
          <p className="text-[#5C6B61] mt-1">Kelola produk dan kalkulasi biaya resep</p>
        </div>
        <div className="flex gap-2">
          <CategoryManager type="product" onCategoryChange={fetchCategories} />
          <Button
            data-testid={PRODUCTS.addBtn}
            onClick={() => handleOpenDialog()}
            className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white rounded-full px-6"
          >
            <Plus className="h-4 w-4 mr-2" />
            Tambah Produk
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="border border-[#E6E6E1]">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#849B87]" />
              <Input
                data-testid={PRODUCTS.searchInput}
                placeholder="Cari produk..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 border-[#E6E6E1] focus:border-[#1A3626] focus:ring-[#1A3626]"
              />
            </div>
            <Select value={categoryFilter || "all"} onValueChange={(v) => setCategoryFilter(v === "all" ? "" : v)}>
              <SelectTrigger className="w-full sm:w-48 border-[#E6E6E1]">
                <SelectValue placeholder="Semua Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          [1, 2, 3].map(i => (
            <Card key={i} className="border border-[#E6E6E1] animate-pulse">
              <CardContent className="p-6">
                <div className="h-6 bg-[#E6E6E1] rounded w-3/4 mb-4"></div>
                <div className="h-4 bg-[#E6E6E1] rounded w-1/2 mb-2"></div>
                <div className="h-4 bg-[#E6E6E1] rounded w-2/3"></div>
              </CardContent>
            </Card>
          ))
        ) : products.length === 0 ? (
          <div className="col-span-full text-center py-12 text-[#849B87]">
            Belum ada data produk
          </div>
        ) : (
          products.map((product, index) => (
            <Card 
              key={product.id} 
              className={`border border-[#E6E6E1] card-hover animate-fade-in-up stagger-${Math.min(index + 1, 5)}`}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-semibold text-lg text-[#1A3626] font-['Manrope']">
                      {product.name}
                    </h3>
                    <span className="px-2 py-1 bg-[#F5F5F0] rounded-full text-xs text-[#5C6B61]">
                      {product.category}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      data-testid={`${PRODUCTS.editBtn}-${product.id}`}
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenDialog(product)}
                      className="h-8 w-8 p-0 hover:bg-[#F5F5F0]"
                    >
                      <Edit2 className="h-4 w-4 text-[#5C6B61]" />
                    </Button>
                    <Button
                      data-testid={`${PRODUCTS.deleteBtn}-${product.id}`}
                      variant="ghost"
                      size="sm"
                      onClick={() => openDeleteDialog(product)}
                      className="h-8 w-8 p-0 hover:bg-[#FEE2E2]"
                    >
                      <Trash2 className="h-4 w-4 text-[#991B1B]" />
                    </Button>
                  </div>
                </div>

                {product.description && (
                  <p className="text-sm text-[#5C6B61] mb-4 line-clamp-2">
                    {product.description}
                  </p>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#849B87] flex items-center gap-1">
                      <ChefHat className="h-4 w-4" />
                      Bahan
                    </span>
                    <span className="text-[#5C6B61]">
                      {product.ingredients?.length || 0} items
                    </span>
                  </div>

                  <div className="border-t border-[#E6E6E1] pt-3 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-[#849B87]">Biaya Produksi</span>
                      <span className="text-[#5C6B61]">{formatCurrency(product.total_cost)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#849B87]">Harga Jual</span>
                      <span className="font-semibold text-[#1A3626]">{formatCurrency(product.selling_price)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#849B87]">Profit</span>
                      <span className={`font-semibold ${product.profit >= 0 ? 'text-[#166534]' : 'text-[#991B1B]'}`}>
                        {formatCurrency(product.profit)} ({formatNumber(product.profit_margin)}%)
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-[#1A3626] font-['Manrope']">
              {selectedProduct ? "Edit Produk" : "Tambah Produk Baru"}
            </DialogTitle>
          </DialogHeader>
          <form data-testid={PRODUCTS.form} onSubmit={handleSubmit} className="space-y-6 mt-4">
            {/* Basic Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nama Produk *</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Nasi Goreng Spesial"
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Kategori</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger className="border-[#E6E6E1]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Deskripsi</Label>
              <Textarea
                id="description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Deskripsi produk (opsional)"
                className="border-[#E6E6E1] focus:border-[#1A3626] resize-none"
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="selling_price">Harga Jual (Rp) *</Label>
              <Input
                id="selling_price"
                type="number"
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: parseFloat(e.target.value) || 0 })}
                placeholder="25000"
                className="border-[#E6E6E1] focus:border-[#1A3626]"
                required
              />
            </div>

            {/* Recipe Ingredients */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Resep / Komposisi Bahan</Label>
                <Button
                  data-testid={PRODUCTS.addIngredientBtn}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addIngredient}
                  className="border-[#1A3626] text-[#1A3626] hover:bg-[#1A3626] hover:text-white"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Tambah Bahan
                </Button>
              </div>

              <div className="border border-[#E6E6E1] rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#F5F5F0]">
                      <TableHead className="font-semibold text-[#1A3626]">Bahan</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-24">Qty</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-24">Unit</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-32 text-right">Biaya</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {form.ingredients.map((ing, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <Select 
                            value={ing.ingredient_id} 
                            onValueChange={(v) => handleIngredientChange(index, v)}
                          >
                            <SelectTrigger className="border-[#E6E6E1]">
                              <SelectValue placeholder="Pilih bahan" />
                            </SelectTrigger>
                            <SelectContent>
                              {allIngredients.map((item) => (
                                <SelectItem key={item.id} value={item.id}>
                                  {item.name} ({formatCurrency(item.price_per_unit)}/{item.unit})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={ing.quantity || ""}
                            onChange={(e) => handleIngredientQtyChange(index, parseFloat(e.target.value) || 0)}
                            placeholder="0"
                            className="border-[#E6E6E1]"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={ing.unit}
                            readOnly
                            className="border-[#E6E6E1] bg-[#F5F5F0]"
                          />
                        </TableCell>
                        <TableCell className="text-right font-medium text-[#1A3626]">
                          {formatCurrency(ing.cost || 0)}
                        </TableCell>
                        <TableCell>
                          {form.ingredients.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeIngredient(index)}
                              className="h-8 w-8 p-0 hover:bg-[#FEE2E2]"
                            >
                              <Trash2 className="h-4 w-4 text-[#991B1B]" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Cost Summary */}
            <div className="bg-[#F5F5F0] rounded-lg p-4 space-y-3">
              <h4 className="font-semibold text-[#1A3626] flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Ringkasan Biaya (Auto-Calculate)
              </h4>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-[#849B87]">Total Biaya Bahan</p>
                  <p className="text-lg font-semibold text-[#1A3626]">
                    {formatCurrency(calculateTotalCost())}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#849B87]">Profit</p>
                  <p className={`text-lg font-semibold ${calculateProfit() >= 0 ? 'text-[#166534]' : 'text-[#991B1B]'}`}>
                    {formatCurrency(calculateProfit())}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#849B87]">Margin</p>
                  <p className={`text-lg font-semibold ${calculateMargin() >= 0 ? 'text-[#166534]' : 'text-[#991B1B]'}`}>
                    {formatNumber(calculateMargin())}%
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#E6E6E1]">
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseDialog}
                className="border-[#E6E6E1] text-[#5C6B61]"
              >
                Batal
              </Button>
              <Button
                data-testid={PRODUCTS.submitBtn}
                type="submit"
                disabled={submitting}
                className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white rounded-full px-6"
              >
                {submitting ? "Menyimpan..." : selectedProduct ? "Perbarui" : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#1A3626] font-['Manrope']">Hapus Produk?</AlertDialogTitle>
            <AlertDialogDescription className="text-[#5C6B61]">
              Apakah Anda yakin ingin menghapus <strong>{selectedProduct?.name}</strong>? 
              Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[#E6E6E1]">Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-[#991B1B] hover:bg-[#7F1D1D] text-white"
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Products;
