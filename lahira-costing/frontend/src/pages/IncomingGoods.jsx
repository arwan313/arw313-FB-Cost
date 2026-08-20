import { useState, useEffect } from "react";
import { Plus, Search, Trash2, Calendar, Package } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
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
import { incomingGoodsApi, ingredientsApi } from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import { INCOMING_GOODS } from "@/constants/testIds";
import { toast } from "sonner";

const emptyItem = {
  ingredient_id: "",
  ingredient_name: "",
  quantity: 0,
  unit: "",
  price_per_unit: 0,
  total_price: 0,
};

const IncomingGoods = () => {
  const [goods, setGoods] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedGoods, setSelectedGoods] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    date: today,
    supplier: "",
    invoice_number: "",
    items: [{ ...emptyItem }],
    notes: "",
  });

  const fetchGoods = async () => {
    try {
      setLoading(true);
      const res = await incomingGoodsApi.getAll();
      setGoods(res.data);
    } catch (error) {
      toast.error("Gagal memuat data barang masuk");
    } finally {
      setLoading(false);
    }
  };

  const fetchIngredients = async () => {
    try {
      const res = await ingredientsApi.getAll();
      setIngredients(res.data);
    } catch (error) {
      console.error("Error fetching ingredients:", error);
    }
  };

  useEffect(() => {
    fetchGoods();
    fetchIngredients();
  }, []);

  const handleOpenDialog = () => {
    setForm({
      date: today,
      supplier: "",
      invoice_number: "",
      items: [{ ...emptyItem }],
      notes: "",
    });
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
  };

  const handleIngredientChange = (index, ingredientId) => {
    const ingredient = ingredients.find(i => i.id === ingredientId);
    if (!ingredient) return;

    const newItems = [...form.items];
    newItems[index] = {
      ...newItems[index],
      ingredient_id: ingredient.id,
      ingredient_name: ingredient.name,
      unit: ingredient.purchase_unit,
      price_per_unit: ingredient.price_per_purchase / (ingredient.purchase_qty || 1) * ingredient.purchase_qty,
    };
    // Recalculate total
    newItems[index].total_price = newItems[index].quantity * (ingredient.price_per_purchase || 0);
    setForm({ ...form, items: newItems });
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...form.items];
    newItems[index] = { ...newItems[index], [field]: value };
    
    // Recalculate total if quantity or price changes
    if (field === 'quantity' || field === 'price_per_unit') {
      const qty = field === 'quantity' ? value : newItems[index].quantity;
      const price = field === 'price_per_unit' ? value : newItems[index].price_per_unit;
      newItems[index].total_price = qty * price;
    }
    
    setForm({ ...form, items: newItems });
  };

  const addItem = () => {
    setForm({ ...form, items: [...form.items, { ...emptyItem }] });
  };

  const removeItem = (index) => {
    if (form.items.length === 1) return;
    const newItems = form.items.filter((_, i) => i !== index);
    setForm({ ...form, items: newItems });
  };

  const calculateTotal = () => {
    return form.items.reduce((sum, item) => sum + (item.total_price || 0), 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const validItems = form.items.filter(item => item.ingredient_id && item.quantity > 0);
    if (validItems.length === 0) {
      toast.error("Mohon tambahkan minimal 1 item yang valid");
      return;
    }

    if (!form.date || !form.supplier) {
      toast.error("Mohon lengkapi tanggal dan supplier");
      return;
    }

    try {
      setSubmitting(true);
      await incomingGoodsApi.create({
        ...form,
        items: validItems,
      });
      toast.success("Barang masuk berhasil dicatat");
      handleCloseDialog();
      fetchGoods();
      fetchIngredients(); // Refresh stock
    } catch (error) {
      toast.error("Gagal menyimpan data barang masuk");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedGoods) return;
    try {
      await incomingGoodsApi.delete(selectedGoods.id);
      toast.success("Data barang masuk berhasil dihapus");
      setDeleteDialogOpen(false);
      setSelectedGoods(null);
      fetchGoods();
      fetchIngredients();
    } catch (error) {
      toast.error("Gagal menghapus data");
    }
  };

  const openDeleteDialog = (goods) => {
    setSelectedGoods(goods);
    setDeleteDialogOpen(true);
  };

  return (
    <div data-testid={INCOMING_GOODS.container} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1A3626] font-['Manrope']">Barang Masuk</h1>
          <p className="text-[#5C6B61] mt-1">Catat pembelian bahan baku</p>
        </div>
        <Button
          data-testid={INCOMING_GOODS.addBtn}
          onClick={handleOpenDialog}
          className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white rounded-full px-6"
        >
          <Plus className="h-4 w-4 mr-2" />
          Catat Barang Masuk
        </Button>
      </div>

      {/* Table */}
      <Card className="border border-[#E6E6E1]">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table data-testid={INCOMING_GOODS.table} className="table-grid">
              <TableHeader>
                <TableRow className="bg-[#F5F5F0]">
                  <TableHead className="font-semibold text-[#1A3626]">Tanggal</TableHead>
                  <TableHead className="font-semibold text-[#1A3626]">No. Invoice</TableHead>
                  <TableHead className="font-semibold text-[#1A3626]">Supplier</TableHead>
                  <TableHead className="font-semibold text-[#1A3626]">Items</TableHead>
                  <TableHead className="font-semibold text-[#1A3626] text-right">Total</TableHead>
                  <TableHead className="font-semibold text-[#1A3626] text-center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-[#849B87]">
                      Memuat data...
                    </TableCell>
                  </TableRow>
                ) : goods.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-[#849B87]">
                      Belum ada data barang masuk
                    </TableCell>
                  </TableRow>
                ) : (
                  goods.map((item, index) => (
                    <TableRow 
                      key={item.id} 
                      className={`animate-fade-in-up stagger-${Math.min(index + 1, 5)} hover:bg-[#F5F5F0]/50`}
                    >
                      <TableCell className="font-medium text-[#1A3626]">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-[#849B87]" />
                          {formatDate(item.date)}
                        </div>
                      </TableCell>
                      <TableCell className="text-[#5C6B61]">
                        {item.invoice_number || "-"}
                      </TableCell>
                      <TableCell className="text-[#5C6B61]">{item.supplier}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Package className="h-4 w-4 text-[#849B87]" />
                          <span className="text-[#5C6B61]">{item.items?.length || 0} items</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium text-[#1A3626]">
                        {formatCurrency(item.total_amount)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center">
                          <Button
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

      {/* Add Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-[#1A3626] font-['Manrope']">
              Catat Barang Masuk
            </DialogTitle>
          </DialogHeader>
          <form data-testid={INCOMING_GOODS.form} onSubmit={handleSubmit} className="space-y-6 mt-4">
            {/* Header Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date">Tanggal *</Label>
                <Input
                  id="date"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplier">Supplier *</Label>
                <Input
                  id="supplier"
                  value={form.supplier}
                  onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                  placeholder="Nama supplier"
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="invoice_number">No. Invoice</Label>
                <Input
                  id="invoice_number"
                  value={form.invoice_number}
                  onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
                  placeholder="INV-001"
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                />
              </div>
            </div>

            {/* Items */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Daftar Barang</Label>
                <Button
                  data-testid={INCOMING_GOODS.addItemBtn}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addItem}
                  className="border-[#1A3626] text-[#1A3626] hover:bg-[#1A3626] hover:text-white"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Tambah Item
                </Button>
              </div>

              <div className="border border-[#E6E6E1] rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#F5F5F0]">
                      <TableHead className="font-semibold text-[#1A3626]">Bahan</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-24">Qty</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-24">Unit</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-36">Harga/Unit</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-36 text-right">Total</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {form.items.map((item, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <Select 
                            value={item.ingredient_id} 
                            onValueChange={(v) => handleIngredientChange(index, v)}
                          >
                            <SelectTrigger className="border-[#E6E6E1]">
                              <SelectValue placeholder="Pilih bahan" />
                            </SelectTrigger>
                            <SelectContent>
                              {ingredients.map((ing) => (
                                <SelectItem key={ing.id} value={ing.id}>
                                  {ing.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.quantity || ""}
                            onChange={(e) => handleItemChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                            placeholder="0"
                            className="border-[#E6E6E1]"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={item.unit}
                            readOnly
                            className="border-[#E6E6E1] bg-[#F5F5F0]"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.price_per_unit || ""}
                            onChange={(e) => handleItemChange(index, 'price_per_unit', parseFloat(e.target.value) || 0)}
                            placeholder="0"
                            className="border-[#E6E6E1]"
                          />
                        </TableCell>
                        <TableCell className="text-right font-medium text-[#1A3626]">
                          {formatCurrency(item.total_price || 0)}
                        </TableCell>
                        <TableCell>
                          {form.items.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeItem(index)}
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

              {/* Total */}
              <div className="flex justify-end">
                <div className="bg-[#F5F5F0] rounded-lg p-4 min-w-[200px]">
                  <p className="text-sm text-[#5C6B61]">Total Pembelian</p>
                  <p className="text-2xl font-bold text-[#1A3626] font-['Manrope']">
                    {formatCurrency(calculateTotal())}
                  </p>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Catatan</Label>
              <Input
                id="notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Catatan tambahan (opsional)"
                className="border-[#E6E6E1] focus:border-[#1A3626]"
              />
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
                data-testid={INCOMING_GOODS.submitBtn}
                type="submit"
                disabled={submitting}
                className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white rounded-full px-6"
              >
                {submitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#1A3626] font-['Manrope']">Hapus Data Barang Masuk?</AlertDialogTitle>
            <AlertDialogDescription className="text-[#5C6B61]">
              Apakah Anda yakin ingin menghapus data ini? Stok bahan akan dikurangi kembali.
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

export default IncomingGoods;
