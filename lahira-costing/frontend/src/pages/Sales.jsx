import { useState, useEffect } from "react";
import { Plus, Search, Trash2, Calendar, ShoppingBag, CreditCard } from "lucide-react";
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
import { salesApi, productsApi } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";
import { SALES } from "@/constants/testIds";
import { toast } from "sonner";

const PAYMENT_METHODS = ["Cash", "Transfer", "QRIS", "Debit Card", "Credit Card"];

const emptyItem = {
  product_id: "",
  product_name: "",
  quantity: 1,
  unit_price: 0,
  cost_per_unit: 0,
  total_price: 0,
  total_cost: 0,
  profit: 0,
};

const Sales = () => {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    date: today,
    customer_name: "",
    items: [{ ...emptyItem }],
    notes: "",
    payment_method: "Cash",
  });

  const fetchSales = async () => {
    try {
      setLoading(true);
      const res = await salesApi.getAll();
      setSales(res.data);
    } catch (error) {
      toast.error("Gagal memuat data penjualan");
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await productsApi.getAll();
      setProducts(res.data);
    } catch (error) {
      console.error("Error fetching products:", error);
    }
  };

  useEffect(() => {
    fetchSales();
    fetchProducts();
  }, []);

  const handleOpenDialog = () => {
    setForm({
      date: today,
      customer_name: "",
      items: [{ ...emptyItem }],
      notes: "",
      payment_method: "Cash",
    });
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
  };

  const handleProductChange = (index, productId) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const newItems = [...form.items];
    const qty = newItems[index].quantity || 1;
    newItems[index] = {
      ...newItems[index],
      product_id: product.id,
      product_name: product.name,
      unit_price: product.selling_price,
      cost_per_unit: product.total_cost,
      total_price: qty * product.selling_price,
      total_cost: qty * product.total_cost,
      profit: qty * (product.selling_price - product.total_cost),
    };
    setForm({ ...form, items: newItems });
  };

  const handleQtyChange = (index, quantity) => {
    const newItems = [...form.items];
    const item = newItems[index];
    newItems[index] = {
      ...item,
      quantity,
      total_price: quantity * item.unit_price,
      total_cost: quantity * item.cost_per_unit,
      profit: quantity * (item.unit_price - item.cost_per_unit),
    };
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

  const calculateTotals = () => {
    const totalRevenue = form.items.reduce((sum, item) => sum + (item.total_price || 0), 0);
    const totalCost = form.items.reduce((sum, item) => sum + (item.total_cost || 0), 0);
    const totalProfit = form.items.reduce((sum, item) => sum + (item.profit || 0), 0);
    return { totalRevenue, totalCost, totalProfit };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const validItems = form.items.filter(item => item.product_id && item.quantity > 0);
    if (validItems.length === 0) {
      toast.error("Mohon tambahkan minimal 1 produk");
      return;
    }

    if (!form.date) {
      toast.error("Mohon pilih tanggal transaksi");
      return;
    }

    try {
      setSubmitting(true);
      await salesApi.create({
        ...form,
        items: validItems,
      });
      toast.success("Penjualan berhasil dicatat");
      handleCloseDialog();
      fetchSales();
    } catch (error) {
      toast.error("Gagal menyimpan data penjualan");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedSale) return;
    try {
      await salesApi.delete(selectedSale.id);
      toast.success("Data penjualan berhasil dihapus");
      setDeleteDialogOpen(false);
      setSelectedSale(null);
      fetchSales();
    } catch (error) {
      toast.error("Gagal menghapus data");
    }
  };

  const openDeleteDialog = (sale) => {
    setSelectedSale(sale);
    setDeleteDialogOpen(true);
  };

  const totals = calculateTotals();

  return (
    <div data-testid={SALES.container} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1A3626] font-['Manrope']">Penjualan</h1>
          <p className="text-[#5C6B61] mt-1">Catat transaksi penjualan produk</p>
        </div>
        <Button
          data-testid={SALES.addBtn}
          onClick={handleOpenDialog}
          className="bg-[#CC5A3A] hover:bg-[#B04A2E] text-white rounded-full px-6"
        >
          <Plus className="h-4 w-4 mr-2" />
          Transaksi Baru
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border border-[#E6E6E1]">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-[#DCFCE7] flex items-center justify-center">
                <ShoppingBag className="h-5 w-5 text-[#166534]" />
              </div>
              <div>
                <p className="text-xs text-[#849B87]">Total Transaksi</p>
                <p className="text-xl font-bold text-[#1A3626]">{sales.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border border-[#E6E6E1]">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-[#F5F5F0] flex items-center justify-center">
                <CreditCard className="h-5 w-5 text-[#1A3626]" />
              </div>
              <div>
                <p className="text-xs text-[#849B87]">Total Pendapatan</p>
                <p className="text-xl font-bold text-[#1A3626]">
                  {formatCurrency(sales.reduce((sum, s) => sum + s.total_revenue, 0))}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border border-[#E6E6E1]">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-[#DCFCE7] flex items-center justify-center">
                <ShoppingBag className="h-5 w-5 text-[#166534]" />
              </div>
              <div>
                <p className="text-xs text-[#849B87]">Total Profit</p>
                <p className="text-xl font-bold text-[#166534]">
                  {formatCurrency(sales.reduce((sum, s) => sum + s.total_profit, 0))}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card className="border border-[#E6E6E1]">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table data-testid={SALES.table} className="table-grid">
              <TableHeader>
                <TableRow className="bg-[#F5F5F0]">
                  <TableHead className="font-semibold text-[#1A3626]">Tanggal</TableHead>
                  <TableHead className="font-semibold text-[#1A3626]">Customer</TableHead>
                  <TableHead className="font-semibold text-[#1A3626]">Items</TableHead>
                  <TableHead className="font-semibold text-[#1A3626]">Pembayaran</TableHead>
                  <TableHead className="font-semibold text-[#1A3626] text-right">Total</TableHead>
                  <TableHead className="font-semibold text-[#1A3626] text-right">Profit</TableHead>
                  <TableHead className="font-semibold text-[#1A3626] text-center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-[#849B87]">
                      Memuat data...
                    </TableCell>
                  </TableRow>
                ) : sales.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-[#849B87]">
                      Belum ada data penjualan
                    </TableCell>
                  </TableRow>
                ) : (
                  sales.map((sale, index) => (
                    <TableRow 
                      key={sale.id} 
                      className={`animate-fade-in-up stagger-${Math.min(index + 1, 5)} hover:bg-[#F5F5F0]/50`}
                    >
                      <TableCell className="font-medium text-[#1A3626]">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-[#849B87]" />
                          {formatDate(sale.date)}
                        </div>
                      </TableCell>
                      <TableCell className="text-[#5C6B61]">
                        {sale.customer_name || "Walk-in"}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {sale.items?.slice(0, 2).map((item, i) => (
                            <div key={i} className="text-[#5C6B61]">
                              {item.product_name} x{item.quantity}
                            </div>
                          ))}
                          {sale.items?.length > 2 && (
                            <span className="text-[#849B87]">+{sale.items.length - 2} lainnya</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="px-2 py-1 bg-[#F5F5F0] rounded-full text-xs text-[#5C6B61]">
                          {sale.payment_method}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-medium text-[#1A3626]">
                        {formatCurrency(sale.total_revenue)}
                      </TableCell>
                      <TableCell className="text-right font-medium text-[#166534]">
                        {formatCurrency(sale.total_profit)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDeleteDialog(sale)}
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
              Transaksi Penjualan Baru
            </DialogTitle>
          </DialogHeader>
          <form data-testid={SALES.form} onSubmit={handleSubmit} className="space-y-6 mt-4">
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
                <Label htmlFor="customer_name">Nama Customer</Label>
                <Input
                  id="customer_name"
                  value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                  placeholder="Walk-in customer"
                  className="border-[#E6E6E1] focus:border-[#1A3626]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="payment_method">Metode Pembayaran</Label>
                <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
                  <SelectTrigger className="border-[#E6E6E1]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((method) => (
                      <SelectItem key={method} value={method}>{method}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Items */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Daftar Produk</Label>
                <Button
                  data-testid={SALES.addItemBtn}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addItem}
                  className="border-[#CC5A3A] text-[#CC5A3A] hover:bg-[#CC5A3A] hover:text-white"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Tambah Produk
                </Button>
              </div>

              <div className="border border-[#E6E6E1] rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#F5F5F0]">
                      <TableHead className="font-semibold text-[#1A3626]">Produk</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-20">Qty</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-32 text-right">Harga</TableHead>
                      <TableHead className="font-semibold text-[#1A3626] w-32 text-right">Subtotal</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {form.items.map((item, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <Select 
                            value={item.product_id} 
                            onValueChange={(v) => handleProductChange(index, v)}
                          >
                            <SelectTrigger className="border-[#E6E6E1]">
                              <SelectValue placeholder="Pilih produk" />
                            </SelectTrigger>
                            <SelectContent>
                              {products.map((prod) => (
                                <SelectItem key={prod.id} value={prod.id}>
                                  {prod.name} - {formatCurrency(prod.selling_price)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity || ""}
                            onChange={(e) => handleQtyChange(index, parseInt(e.target.value) || 1)}
                            className="border-[#E6E6E1]"
                          />
                        </TableCell>
                        <TableCell className="text-right text-[#5C6B61]">
                          {formatCurrency(item.unit_price)}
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
            </div>

            {/* Totals */}
            <div className="bg-[#F5F5F0] rounded-lg p-4">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-xs text-[#849B87]">Total Penjualan</p>
                  <p className="text-2xl font-bold text-[#1A3626] font-['Manrope']">
                    {formatCurrency(totals.totalRevenue)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#849B87]">Total Biaya</p>
                  <p className="text-lg font-semibold text-[#5C6B61]">
                    {formatCurrency(totals.totalCost)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#849B87]">Profit</p>
                  <p className={`text-2xl font-bold font-['Manrope'] ${totals.totalProfit >= 0 ? 'text-[#166534]' : 'text-[#991B1B]'}`}>
                    {formatCurrency(totals.totalProfit)}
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
                data-testid={SALES.submitBtn}
                type="submit"
                disabled={submitting}
                className="bg-[#CC5A3A] hover:bg-[#B04A2E] text-white rounded-full px-6"
              >
                {submitting ? "Menyimpan..." : "Simpan Transaksi"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#1A3626] font-['Manrope']">Hapus Transaksi?</AlertDialogTitle>
            <AlertDialogDescription className="text-[#5C6B61]">
              Apakah Anda yakin ingin menghapus transaksi ini? Stok bahan akan dikembalikan.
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

export default Sales;
