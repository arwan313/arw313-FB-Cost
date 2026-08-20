import { useState, useEffect, useRef } from "react";
import { Plus, Search, Edit2, Trash2, AlertTriangle, X, Upload, Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ingredientsApi, categoriesApi, importApi, exportApi } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { INGREDIENTS } from "@/constants/testIds";
import { toast } from "sonner";
import CategoryManager from "@/components/CategoryManager";

const UNITS = ["gram", "kg", "ml", "liter", "pcs", "pack", "box"];
const DEFAULT_CATEGORIES = ["General", "Spices", "Vegetables", "Meat", "Dairy", "Oils", "Packaging"];

const emptyForm = {
  name: "",
  category: "General",
  unit: "gram",
  purchase_unit: "kg",
  purchase_qty: 1000,
  price_per_purchase: 0,
  supplier: "",
  min_stock: 0,
  current_stock: 0,
};

const Ingredients = () => {
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedIngredient, setSelectedIngredient] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const fetchIngredients = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (categoryFilter) params.category = categoryFilter;
      const res = await ingredientsApi.getAll(params);
      setIngredients(res.data);
    } catch (error) {
      toast.error("Gagal memuat data bahan");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await categoriesApi.get("ingredient");
      if (res.data?.length > 0) {
        setCategories(res.data);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  useEffect(() => {
    fetchIngredients();
    fetchCategories();
  }, [search, categoryFilter]);

  const handleOpenDialog = (ingredient = null) => {
    if (ingredient) {
      setSelectedIngredient(ingredient);
      setForm(ingredient);
    } else {
      setSelectedIngredient(null);
      setForm(emptyForm);
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedIngredient(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.unit || form.price_per_purchase <= 0) {
      toast.error("Mohon lengkapi data yang diperlukan");
      return;
    }

    try {
      setSubmitting(true);
      if (selectedIngredient) {
        await ingredientsApi.update(selectedIngredient.id, form);
        toast.success("Bahan berhasil diperbarui");
      } else {
        await ingredientsApi.create(form);
        toast.success("Bahan berhasil ditambahkan");
      }
      handleCloseDialog();
      fetchIngredients();
      fetchCategories();
    } catch (error) {
      toast.error("Gagal menyimpan data bahan");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedIngredient) return;
    try {
      await ingredientsApi.delete(selectedIngredient.id);
      toast.success("Bahan berhasil dihapus");
      setDeleteDialogOpen(false);
      setSelectedIngredient(null);
      fetchIngredients();
    } catch (error) {
      toast.error("Gagal menghapus bahan");
    }
  };

  const openDeleteDialog = (ingredient) => {
    setSelectedIngredient(ingredient);
    setDeleteDialogOpen(true);
  };

  // Auto-calculate preview
  const pricePerUnit = form.purchase_qty > 0 
    ? form.price_per_purchase / form.purchase_qty 
    : 0;

  // Export to CSV
  const handleExport = async () => {
    try {
      const res = await exportApi.ingredients();
      const data = res.data.data;
      
      if (!data || data.length === 0) {
        toast.error("Tidak ada data untuk di-export");
        return;
      }
      
      const headers = ['name', 'category', 'unit', 'purchase_unit', 'purchase_qty', 'price_per_purchase', 'supplier', 'min_stock', 'current_stock'];
      let csv = headers.join(',') + '\n';
      
      data.forEach(row => {
        const values = headers.map(h => {
          let val = row[h];
          if (typeof val === 'string' && val.includes(',')) {
            val = `"${val}"`;
          }
          return val ?? '';
        });
        csv += values.join(',') + '\n';
      });
      
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'master_bahan.csv';
      link.click();
      
      toast.success(`Berhasil export ${data.length} bahan`);
    } catch (error) {
      toast.error("Gagal export data");
    }
  };

  // Import from CSV
  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const lines = text.split('\n').filter(line => line.trim());
      
      if (lines.length < 2) {
        toast.error("File CSV kosong atau tidak valid");
        return;
      }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const ingredients = [];

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        const ing = {};
        
        headers.forEach((header, idx) => {
          let value = values[idx] || '';
          // Convert numeric fields
          if (['purchase_qty', 'price_per_purchase', 'min_stock', 'current_stock'].includes(header)) {
            value = parseFloat(value) || 0;
          }
          ing[header] = value;
        });

        // Validate required fields
        if (ing.name && ing.price_per_purchase > 0) {
          ingredients.push({
            name: ing.name,
            category: ing.category || 'General',
            unit: ing.unit || 'gram',
            purchase_unit: ing.purchase_unit || 'kg',
            purchase_qty: ing.purchase_qty || 1000,
            price_per_purchase: ing.price_per_purchase,
            supplier: ing.supplier || '',
            min_stock: ing.min_stock || 0,
            current_stock: ing.current_stock || 0,
          });
        }
      }

      if (ingredients.length === 0) {
        toast.error("Tidak ada data valid untuk di-import");
        return;
      }

      const res = await importApi.ingredients({ ingredients });
      toast.success(`Berhasil import ${res.data.imported} bahan`);
      fetchIngredients();
    } catch (error) {
      toast.error("Gagal import data: " + (error.response?.data?.detail || error.message));
    }

    // Reset file input
    event.target.value = '';
  };

  // Download template
  const downloadTemplate = () => {
    const template = 'name,category,unit,purchase_unit,purchase_qty,price_per_purchase,supplier,min_stock,current_stock\nGula Pasir,General,gram,kg,1000,15000,Toko ABC,500,0\nTepung Terigu,General,gram,kg,1000,12000,Toko XYZ,1000,0';
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'template_import_bahan.csv';
    link.click();
    toast.success("Template berhasil diunduh");
  };

  return (
    <div data-testid={INGREDIENTS.container} className="space-y-6">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImportFile}
        accept=".csv"
        className="hidden"
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1A3626] font-['Manrope']">Master Bahan</h1>
          <p className="text-[#5C6B61] mt-1">Kelola data bahan baku dan ingredient</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="border-[#E6E6E1] text-[#5C6B61]">
                <Upload className="h-4 w-4 mr-1" />
                Import/Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-white">
              <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                <Upload className="h-4 w-4 mr-2" />
                Import dari CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExport}>
                <Download className="h-4 w-4 mr-2" />
                Export ke CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={downloadTemplate}>
                <Download className="h-4 w-4 mr-2" />
                Download Template
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <CategoryManager type="ingredient" onCategoryChange={fetchCategories} />
          <Button
            data-testid={INGREDIENTS.addBtn}
            onClick={() => handleOpenDialog()}
            className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white rounded-full px-6"
          >
            <Plus className="h-4 w-4 mr-2" />
            Tambah Bahan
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
                data-testid={INGREDIENTS.searchInput}
                placeholder="Cari bahan..."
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

      {/* Table */}
      <Card className="border border-[#E6E6E1]">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table data-testid={INGREDIENTS.table} className="table-grid">
              <TableHeader>
                <TableRow className="bg-[#F5F5F0]">
                  <TableHead className="font-semibold text-[#1A3626]">Nama Bahan</TableHead>
                  <TableHead className="font-semibold text-[#1A3626]">Kategori</TableHead>
                  <TableHead className="font-semibold text-[#1A3626]">Unit</TableHead>
                  <TableHead className="font-semibold text-[#1A3626] text-right">Harga Beli</TableHead>
                  <TableHead className="font-semibold text-[#1A3626] text-right">Harga/Unit</TableHead>
                  <TableHead className="font-semibold text-[#1A3626] text-right">Stok</TableHead>
                  <TableHead className="font-semibold text-[#1A3626]">Supplier</TableHead>
                  <TableHead className="font-semibold text-[#1A3626] text-center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-[#849B87]">
                      Memuat data...
                    </TableCell>
                  </TableRow>
                ) : ingredients.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-[#849B87]">
                      Belum ada data bahan
                    </TableCell>
                  </TableRow>
                ) : (
                  ingredients.map((item, index) => (
                    <TableRow 
                      key={item.id} 
                      className={`animate-fade-in-up stagger-${Math.min(index + 1, 5)} hover:bg-[#F5F5F0]/50`}
                    >
                      <TableCell className="font-medium text-[#1A3626]">{item.name}</TableCell>
                      <TableCell>
                        <span className="px-2 py-1 bg-[#F5F5F0] rounded-full text-xs text-[#5C6B61]">
                          {item.category}
                        </span>
                      </TableCell>
                      <TableCell className="text-[#5C6B61]">{item.unit}</TableCell>
                      <TableCell className="text-right text-[#5C6B61]">
                        {formatCurrency(item.price_per_purchase)}/{item.purchase_unit}
                      </TableCell>
                      <TableCell className="text-right font-medium text-[#1A3626]">
                        {formatCurrency(item.price_per_unit)}/{item.unit}
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={`font-medium ${
                          item.current_stock <= item.min_stock 
                            ? 'text-[#CC5A3A]' 
                            : 'text-[#166534]'
                        }`}>
                          {formatNumber(item.current_stock, 0)} {item.unit}
                        </span>
                        {item.current_stock <= item.min_stock && (
                          <AlertTriangle className="inline h-4 w-4 ml-1 text-[#D6A354]" />
                        )}
                      </TableCell>
                      <TableCell className="text-[#5C6B61]">{item.supplier || "-"}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            data-testid={`${INGREDIENTS.editBtn}-${item.id}`}
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenDialog(item)}
                            className="h-8 w-8 p-0 hover:bg-[#F5F5F0]"
                          >
                            <Edit2 className="h-4 w-4 text-[#5C6B61]" />
                          </Button>
                          <Button
                            data-testid={`${INGREDIENTS.deleteBtn}-${item.id}`}
                            variant="ghost"
                            size="sm"
                            onClick={() => openDeleteDialog(item)}
                            className="h-8 w-8 p-0 hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="h-4 w-4 text-[#991B1B]" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-[#1A3626] font-['Manrope']">
              {selectedIngredient ? "Edit Bahan" : "Tambah Bahan Baru"}
            </DialogTitle>
          </DialogHeader>
          <form data-testid={INGREDIENTS.form} onSubmit={handleSubmit} className="space-y-6 mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nama Bahan *</Label>
                <Input
                  id="name"
                  data-testid="ingredient-name-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Gula Pasir"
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unit">Unit Penggunaan</Label>
                <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })}>
                  <SelectTrigger className="border-[#E6E6E1]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map((u) => (
                      <SelectItem key={u} value={u}>{u}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="purchase_unit">Unit Pembelian</Label>
                <Select value={form.purchase_unit} onValueChange={(v) => setForm({ ...form, purchase_unit: v })}>
                  <SelectTrigger className="border-[#E6E6E1]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map((u) => (
                      <SelectItem key={u} value={u}>{u}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="purchase_qty">Qty per Pembelian</Label>
                <Input
                  id="purchase_qty"
                  data-testid="ingredient-purchase-qty-input"
                  type="number"
                  value={form.purchase_qty}
                  onChange={(e) => setForm({ ...form, purchase_qty: parseFloat(e.target.value) || 0 })}
                  placeholder="1000"
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                />
                <p className="text-xs text-[#849B87]">
                  Contoh: 1 kg = 1000 gram
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="price_per_purchase">Harga per Pembelian (Rp) *</Label>
                <Input
                  id="price_per_purchase"
                  data-testid="ingredient-price-input"
                  type="number"
                  value={form.price_per_purchase}
                  onChange={(e) => setForm({ ...form, price_per_purchase: parseFloat(e.target.value) || 0 })}
                  placeholder="15000"
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Harga per Unit (Auto)</Label>
                <div className="h-10 px-3 flex items-center bg-[#F5F5F0] rounded-md border border-[#E6E6E1]">
                  <span className="text-[#1A3626] font-medium">
                    {formatCurrency(pricePerUnit)}/{form.unit}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="supplier">Supplier</Label>
                <Input
                  id="supplier"
                  value={form.supplier}
                  onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                  placeholder="Nama supplier"
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="current_stock">Stok Saat Ini</Label>
                <Input
                  id="current_stock"
                  type="number"
                  value={form.current_stock}
                  onChange={(e) => setForm({ ...form, current_stock: parseFloat(e.target.value) || 0 })}
                  placeholder="0"
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="min_stock">Minimum Stok</Label>
                <Input
                  id="min_stock"
                  type="number"
                  value={form.min_stock}
                  onChange={(e) => setForm({ ...form, min_stock: parseFloat(e.target.value) || 0 })}
                  placeholder="0"
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                />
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
                data-testid={INGREDIENTS.submitBtn}
                type="submit"
                disabled={submitting}
                className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white rounded-full px-6"
              >
                {submitting ? "Menyimpan..." : selectedIngredient ? "Perbarui" : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#1A3626] font-['Manrope']">Hapus Bahan?</AlertDialogTitle>
            <AlertDialogDescription className="text-[#5C6B61]">
              Apakah Anda yakin ingin menghapus <strong>{selectedIngredient?.name}</strong>? 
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

export default Ingredients;
