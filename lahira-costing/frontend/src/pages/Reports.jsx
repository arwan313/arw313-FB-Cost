import { useState, useEffect } from "react";
import { Calendar, Share2, FileText, TrendingUp, DollarSign, Package, Download } from "lucide-react";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { reportsApi, exportApi } from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import { toast } from "sonner";

const Reports = () => {
  const [dailyReport, setDailyReport] = useState(null);
  const [periodReport, setPeriodReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  const fetchDailyReport = async () => {
    try {
      setLoading(true);
      const res = await reportsApi.getDaily(selectedDate);
      setDailyReport(res.data);
    } catch (error) {
      toast.error("Gagal memuat laporan harian");
    } finally {
      setLoading(false);
    }
  };

  const fetchPeriodReport = async () => {
    try {
      setLoading(true);
      const res = await reportsApi.getPeriod(startDate, endDate);
      setPeriodReport(res.data);
    } catch (error) {
      toast.error("Gagal memuat laporan periode");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDailyReport();
  }, [selectedDate]);

  const generateReportText = (report, type = 'daily') => {
    if (!report) return '';
    
    let text = `📊 *LAPORAN PENJUALAN LAHIRA*\n`;
    text += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    if (type === 'daily') {
      text += `📅 Tanggal: ${formatDate(report.date)}\n\n`;
    } else {
      text += `📅 Periode: ${formatDate(report.start_date)} - ${formatDate(report.end_date)}\n\n`;
    }
    
    text += `💰 *RINGKASAN*\n`;
    text += `• Total Transaksi: ${report.total_transactions}\n`;
    text += `• Total Pendapatan: ${formatCurrency(report.total_revenue)}\n`;
    text += `• Total Biaya: ${formatCurrency(report.total_cost)}\n`;
    text += `• Total Profit: ${formatCurrency(report.total_profit)}\n`;
    text += `• Margin Profit: ${formatNumber(report.profit_margin)}%\n\n`;
    
    if (type === 'daily' && report.products?.length > 0) {
      text += `🍽️ *PRODUK TERJUAL*\n`;
      report.products.forEach((p, i) => {
        text += `${i + 1}. ${p.name}\n`;
        text += `   Qty: ${p.qty} | Revenue: ${formatCurrency(p.revenue)}\n`;
      });
    }
    
    text += `\n━━━━━━━━━━━━━━━━━━━━\n`;
    text += `_Laporan ini dibuat otomatis oleh LAHIRA Costing System_`;
    
    return text;
  };

  const shareViaWhatsApp = (report, type = 'daily') => {
    const text = generateReportText(report, type);
    const encodedText = encodeURIComponent(text);
    window.open(`https://wa.me/?text=${encodedText}`, '_blank');
  };

  const shareViaEmail = (report, type = 'daily') => {
    const subject = type === 'daily' 
      ? `Laporan Penjualan LAHIRA - ${formatDate(report.date)}`
      : `Laporan Penjualan LAHIRA - ${formatDate(report.start_date)} s/d ${formatDate(report.end_date)}`;
    const body = generateReportText(report, type).replace(/\*/g, '').replace(/━/g, '-');
    const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoLink;
  };

  const exportToCSV = async (type) => {
    try {
      let data;
      let filename;
      
      if (type === 'ingredients') {
        const res = await exportApi.ingredients();
        data = res.data.data;
        filename = 'master_bahan.csv';
      } else if (type === 'products') {
        const res = await exportApi.products();
        data = res.data.data;
        filename = 'produk_resep.csv';
      } else if (type === 'sales') {
        const res = await exportApi.sales(startDate, endDate);
        data = res.data.data;
        filename = `penjualan_${startDate}_${endDate}.csv`;
      }
      
      if (!data || data.length === 0) {
        toast.error("Tidak ada data untuk di-export");
        return;
      }
      
      // Convert to CSV
      const headers = Object.keys(data[0]).filter(k => k !== 'ingredients' && k !== 'items');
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
      
      // Download
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      link.click();
      
      toast.success(`Berhasil export ${data.length} data`);
    } catch (error) {
      toast.error("Gagal export data");
    }
  };

  return (
    <div data-testid="reports-container" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1A3626] font-['Manrope']">Laporan</h1>
          <p className="text-[#5C6B61] mt-1">Lihat dan bagikan laporan penjualan</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white rounded-full px-6">
              <Download className="h-4 w-4 mr-2" />
              Export Data
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="bg-white">
            <DropdownMenuItem onClick={() => exportToCSV('ingredients')}>
              <Package className="h-4 w-4 mr-2" />
              Export Master Bahan
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportToCSV('products')}>
              <FileText className="h-4 w-4 mr-2" />
              Export Produk & Resep
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportToCSV('sales')}>
              <DollarSign className="h-4 w-4 mr-2" />
              Export Penjualan
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Tabs defaultValue="daily" className="space-y-6">
        <TabsList className="bg-[#F5F5F0]">
          <TabsTrigger value="daily" className="data-[state=active]:bg-[#1A3626] data-[state=active]:text-white">
            Laporan Harian
          </TabsTrigger>
          <TabsTrigger value="period" className="data-[state=active]:bg-[#1A3626] data-[state=active]:text-white">
            Laporan Periode
          </TabsTrigger>
        </TabsList>

        {/* Daily Report */}
        <TabsContent value="daily" className="space-y-6">
          <Card className="border border-[#E6E6E1]">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-4 items-end">
                <div className="flex-1 space-y-2">
                  <Label>Pilih Tanggal</Label>
                  <Input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="border-[#E6E6E1] max-w-xs"
                  />
                </div>
                {dailyReport && (
                  <div className="flex gap-2">
                    <Button
                      onClick={() => shareViaWhatsApp(dailyReport, 'daily')}
                      className="bg-[#25D366] hover:bg-[#20BD5A] text-white rounded-full"
                    >
                      <Share2 className="h-4 w-4 mr-2" />
                      WhatsApp
                    </Button>
                    <Button
                      onClick={() => shareViaEmail(dailyReport, 'daily')}
                      variant="outline"
                      className="border-[#1A3626] text-[#1A3626] rounded-full"
                    >
                      <Share2 className="h-4 w-4 mr-2" />
                      Email
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <div className="text-center py-8 text-[#849B87]">Memuat laporan...</div>
          ) : dailyReport ? (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="border border-[#E6E6E1]">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-[#F5F5F0] flex items-center justify-center">
                        <FileText className="h-5 w-5 text-[#1A3626]" />
                      </div>
                      <div>
                        <p className="text-xs text-[#849B87]">Transaksi</p>
                        <p className="text-xl font-bold text-[#1A3626]">{dailyReport.total_transactions}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border border-[#E6E6E1]">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-[#DCFCE7] flex items-center justify-center">
                        <DollarSign className="h-5 w-5 text-[#166534]" />
                      </div>
                      <div>
                        <p className="text-xs text-[#849B87]">Pendapatan</p>
                        <p className="text-xl font-bold text-[#166534]">{formatCurrency(dailyReport.total_revenue)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border border-[#E6E6E1]">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-[#FEE2E2] flex items-center justify-center">
                        <TrendingUp className="h-5 w-5 text-[#991B1B]" />
                      </div>
                      <div>
                        <p className="text-xs text-[#849B87]">Biaya</p>
                        <p className="text-xl font-bold text-[#991B1B]">{formatCurrency(dailyReport.total_cost)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border border-[#E6E6E1]">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-[#FEF3C7] flex items-center justify-center">
                        <TrendingUp className="h-5 w-5 text-[#D6A354]" />
                      </div>
                      <div>
                        <p className="text-xs text-[#849B87]">Profit ({formatNumber(dailyReport.profit_margin)}%)</p>
                        <p className="text-xl font-bold text-[#D6A354]">{formatCurrency(dailyReport.total_profit)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Products Table */}
              {dailyReport.products?.length > 0 && (
                <Card className="border border-[#E6E6E1]">
                  <CardHeader>
                    <CardTitle className="text-lg font-semibold text-[#1A3626] font-['Manrope']">
                      Produk Terjual
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-[#F5F5F0]">
                          <TableHead className="font-semibold text-[#1A3626]">Produk</TableHead>
                          <TableHead className="font-semibold text-[#1A3626] text-right">Qty</TableHead>
                          <TableHead className="font-semibold text-[#1A3626] text-right">Pendapatan</TableHead>
                          <TableHead className="font-semibold text-[#1A3626] text-right">Profit</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dailyReport.products.map((product, index) => (
                          <TableRow key={index}>
                            <TableCell className="font-medium text-[#1A3626]">{product.name}</TableCell>
                            <TableCell className="text-right text-[#5C6B61]">{product.qty}</TableCell>
                            <TableCell className="text-right text-[#5C6B61]">{formatCurrency(product.revenue)}</TableCell>
                            <TableCell className="text-right font-medium text-[#166534]">{formatCurrency(product.profit)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              {dailyReport.total_transactions === 0 && (
                <div className="text-center py-12 text-[#849B87]">
                  Tidak ada transaksi pada tanggal ini
                </div>
              )}
            </>
          ) : null}
        </TabsContent>

        {/* Period Report */}
        <TabsContent value="period" className="space-y-6">
          <Card className="border border-[#E6E6E1]">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-4 items-end">
                <div className="space-y-2">
                  <Label>Dari Tanggal</Label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="border-[#E6E6E1]"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Sampai Tanggal</Label>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="border-[#E6E6E1]"
                  />
                </div>
                <Button
                  onClick={fetchPeriodReport}
                  className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white rounded-full"
                >
                  Tampilkan
                </Button>
                {periodReport && (
                  <div className="flex gap-2">
                    <Button
                      onClick={() => shareViaWhatsApp(periodReport, 'period')}
                      className="bg-[#25D366] hover:bg-[#20BD5A] text-white rounded-full"
                    >
                      <Share2 className="h-4 w-4 mr-2" />
                      WhatsApp
                    </Button>
                    <Button
                      onClick={() => shareViaEmail(periodReport, 'period')}
                      variant="outline"
                      className="border-[#1A3626] text-[#1A3626] rounded-full"
                    >
                      <Share2 className="h-4 w-4 mr-2" />
                      Email
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {periodReport && (
            <>
              {/* Summary */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="border border-[#E6E6E1]">
                  <CardContent className="p-4">
                    <p className="text-xs text-[#849B87]">Total Transaksi</p>
                    <p className="text-2xl font-bold text-[#1A3626]">{periodReport.total_transactions}</p>
                  </CardContent>
                </Card>
                <Card className="border border-[#E6E6E1]">
                  <CardContent className="p-4">
                    <p className="text-xs text-[#849B87]">Total Pendapatan</p>
                    <p className="text-2xl font-bold text-[#166534]">{formatCurrency(periodReport.total_revenue)}</p>
                  </CardContent>
                </Card>
                <Card className="border border-[#E6E6E1]">
                  <CardContent className="p-4">
                    <p className="text-xs text-[#849B87]">Total Biaya</p>
                    <p className="text-2xl font-bold text-[#991B1B]">{formatCurrency(periodReport.total_cost)}</p>
                  </CardContent>
                </Card>
                <Card className="border border-[#E6E6E1]">
                  <CardContent className="p-4">
                    <p className="text-xs text-[#849B87]">Total Profit ({formatNumber(periodReport.profit_margin)}%)</p>
                    <p className="text-2xl font-bold text-[#D6A354]">{formatCurrency(periodReport.total_profit)}</p>
                  </CardContent>
                </Card>
              </div>

              {/* Daily Breakdown */}
              {periodReport.daily_breakdown?.length > 0 && (
                <Card className="border border-[#E6E6E1]">
                  <CardHeader>
                    <CardTitle className="text-lg font-semibold text-[#1A3626] font-['Manrope']">
                      Breakdown Harian
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-[#F5F5F0]">
                          <TableHead className="font-semibold text-[#1A3626]">Tanggal</TableHead>
                          <TableHead className="font-semibold text-[#1A3626] text-right">Transaksi</TableHead>
                          <TableHead className="font-semibold text-[#1A3626] text-right">Pendapatan</TableHead>
                          <TableHead className="font-semibold text-[#1A3626] text-right">Biaya</TableHead>
                          <TableHead className="font-semibold text-[#1A3626] text-right">Profit</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {periodReport.daily_breakdown.map((day, index) => (
                          <TableRow key={index}>
                            <TableCell className="font-medium text-[#1A3626]">{formatDate(day.date)}</TableCell>
                            <TableCell className="text-right text-[#5C6B61]">{day.transactions}</TableCell>
                            <TableCell className="text-right text-[#5C6B61]">{formatCurrency(day.revenue)}</TableCell>
                            <TableCell className="text-right text-[#5C6B61]">{formatCurrency(day.cost)}</TableCell>
                            <TableCell className="text-right font-medium text-[#166534]">{formatCurrency(day.profit)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Reports;
