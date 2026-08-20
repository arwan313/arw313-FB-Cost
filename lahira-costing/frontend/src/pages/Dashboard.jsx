import { useState, useEffect } from "react";
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Package, 
  AlertTriangle,
  BarChart3,
  RefreshCw
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { dashboardApi, recalculateAll } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { DASHBOARD } from "@/constants/testIds";
import { toast } from "sonner";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";

const COLORS = ['#1A3626', '#CC5A3A', '#D6A354', '#5C6B61', '#849B87'];

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [kpi, setKpi] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsRes, kpiRes] = await Promise.all([
        dashboardApi.getStats(),
        dashboardApi.getKPI()
      ]);
      setStats(statsRes.data);
      setKpi(kpiRes.data);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      toast.error("Gagal memuat data dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRecalculate = async () => {
    try {
      setRecalculating(true);
      await recalculateAll();
      toast.success("Semua biaya produk telah dihitung ulang");
      fetchData();
    } catch (error) {
      toast.error("Gagal menghitung ulang biaya");
    } finally {
      setRecalculating(false);
    }
  };

  if (loading) {
    return (
      <div data-testid={DASHBOARD.container} className="space-y-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-[#E6E6E1] rounded w-48"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-[#E6E6E1] rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-testid={DASHBOARD.container} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1A3626] font-['Manrope']">Dashboard</h1>
          <p className="text-[#5C6B61] mt-1">Ringkasan performa bisnis LAHIRA</p>
        </div>
        <Button
          onClick={handleRecalculate}
          disabled={recalculating}
          className="bg-[#1A3626] hover:bg-[#2D4A3A] text-white rounded-full px-6"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${recalculating ? 'animate-spin' : ''}`} />
          Hitung Ulang Biaya
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card data-testid={DASHBOARD.totalRevenue} className="card-hover bg-[#1A3626] text-white border-none">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white/70 text-sm font-medium">Total Pendapatan</p>
                <p className="text-2xl font-bold mt-1 font-['Manrope']">
                  {formatCurrency(stats?.total_revenue || 0)}
                </p>
              </div>
              <div className="h-12 w-12 rounded-full bg-white/20 flex items-center justify-center">
                <DollarSign className="h-6 w-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-sm">
              <TrendingUp className="h-4 w-4 mr-1" />
              <span>{stats?.total_sales || 0} transaksi</span>
            </div>
          </CardContent>
        </Card>

        <Card data-testid={DASHBOARD.totalProfit} className="card-hover border border-[#E6E6E1]">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[#5C6B61] text-sm font-medium">Total Profit</p>
                <p className="text-2xl font-bold mt-1 text-[#166534] font-['Manrope']">
                  {formatCurrency(stats?.total_profit || 0)}
                </p>
              </div>
              <div className="h-12 w-12 rounded-full bg-[#DCFCE7] flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-[#166534]" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-sm text-[#5C6B61]">
              <BarChart3 className="h-4 w-4 mr-1" />
              <span data-testid={DASHBOARD.profitMargin}>Margin: {formatNumber(stats?.profit_margin || 0)}%</span>
            </div>
          </CardContent>
        </Card>

        <Card data-testid={DASHBOARD.totalCost} className="card-hover border border-[#E6E6E1]">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[#5C6B61] text-sm font-medium">Total Biaya</p>
                <p className="text-2xl font-bold mt-1 text-[#CC5A3A] font-['Manrope']">
                  {formatCurrency(stats?.total_cost || 0)}
                </p>
              </div>
              <div className="h-12 w-12 rounded-full bg-[#FEE2E2] flex items-center justify-center">
                <TrendingDown className="h-6 w-6 text-[#CC5A3A]" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-sm text-[#5C6B61]">
              <Package className="h-4 w-4 mr-1" />
              <span>{stats?.total_products || 0} produk</span>
            </div>
          </CardContent>
        </Card>

        <Card data-testid={DASHBOARD.inventoryValue} className="card-hover border border-[#E6E6E1]">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[#5C6B61] text-sm font-medium">Nilai Inventori</p>
                <p className="text-2xl font-bold mt-1 text-[#D6A354] font-['Manrope']">
                  {formatCurrency(stats?.inventory_value || 0)}
                </p>
              </div>
              <div className="h-12 w-12 rounded-full bg-[#FEF3C7] flex items-center justify-center">
                <Package className="h-6 w-6 text-[#D6A354]" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-sm text-[#5C6B61]">
              <Package className="h-4 w-4 mr-1" />
              <span>{stats?.total_ingredients || 0} jenis bahan</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Low Stock Alert */}
      {stats?.low_stock_items > 0 && (
        <Card data-testid={DASHBOARD.lowStockAlert} className="border-[#D6A354] bg-[#FEF3C7]/30">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-[#D6A354]" />
            <span className="text-[#92400E] font-medium">
              {stats.low_stock_items} bahan dengan stok rendah memerlukan perhatian
            </span>
          </CardContent>
        </Card>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Chart */}
        <Card data-testid={DASHBOARD.revenueChart} className="border border-[#E6E6E1]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-[#1A3626] font-['Manrope']">
              Pendapatan Harian
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {kpi?.daily_revenue?.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={[...kpi.daily_revenue].reverse()}>
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1A3626" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#1A3626" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6E6E1" />
                    <XAxis 
                      dataKey="date" 
                      tick={{ fontSize: 12, fill: '#5C6B61' }}
                      tickFormatter={(value) => value?.slice(5) || ''}
                    />
                    <YAxis 
                      tick={{ fontSize: 12, fill: '#5C6B61' }}
                      tickFormatter={(value) => `${(value/1000).toFixed(0)}k`}
                    />
                    <Tooltip 
                      formatter={(value) => formatCurrency(value)}
                      labelFormatter={(label) => `Tanggal: ${label}`}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #E6E6E1' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="revenue" 
                      stroke="#1A3626" 
                      fillOpacity={1} 
                      fill="url(#colorRevenue)" 
                      name="Pendapatan"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-[#849B87]">
                  Belum ada data penjualan
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Top Products Chart */}
        <Card data-testid={DASHBOARD.topProductsChart} className="border border-[#E6E6E1]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-[#1A3626] font-['Manrope']">
              Produk Terlaris
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {kpi?.top_products?.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={kpi.top_products} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6E6E1" />
                    <XAxis 
                      type="number" 
                      tick={{ fontSize: 12, fill: '#5C6B61' }}
                      tickFormatter={(value) => `${(value/1000).toFixed(0)}k`}
                    />
                    <YAxis 
                      dataKey="name" 
                      type="category" 
                      width={100}
                      tick={{ fontSize: 12, fill: '#5C6B61' }}
                    />
                    <Tooltip 
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #E6E6E1' }}
                    />
                    <Bar dataKey="revenue" fill="#CC5A3A" radius={[0, 4, 4, 0]} name="Pendapatan" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-[#849B87]">
                  Belum ada data produk
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cost Breakdown */}
        <Card className="border border-[#E6E6E1]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-[#1A3626] font-['Manrope']">
              Nilai Inventori per Kategori
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {kpi?.cost_breakdown?.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={kpi.cost_breakdown}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                      nameKey="category"
                      label={({ category, percent }) => `${category} ${(percent * 100).toFixed(0)}%`}
                    >
                      {kpi.cost_breakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #E6E6E1' }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-[#849B87]">
                  Belum ada data bahan
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Profit by Category */}
        <Card className="border border-[#E6E6E1]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-[#1A3626] font-['Manrope']">
              Margin Profit per Kategori Produk
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {kpi?.profit_by_category?.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={kpi.profit_by_category}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6E6E1" />
                    <XAxis 
                      dataKey="category" 
                      tick={{ fontSize: 12, fill: '#5C6B61' }}
                    />
                    <YAxis 
                      tick={{ fontSize: 12, fill: '#5C6B61' }}
                      tickFormatter={(value) => `${value}%`}
                    />
                    <Tooltip 
                      formatter={(value, name) => name === 'margin' ? `${value}%` : formatCurrency(value)}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #E6E6E1' }}
                    />
                    <Bar dataKey="margin" fill="#1A3626" radius={[4, 4, 0, 0]} name="Margin %" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-[#849B87]">
                  Belum ada data kategori produk
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
