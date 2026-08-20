import { NavLink } from "react-router-dom";
import { 
  LayoutDashboard, 
  Package, 
  ShoppingCart, 
  UtensilsCrossed, 
  Receipt,
  ChevronLeft,
  ChevronRight,
  Leaf,
  FileBarChart
} from "lucide-react";
import { SIDEBAR } from "@/constants/testIds";
import { cn } from "@/lib/utils";

const Sidebar = ({ collapsed, setCollapsed }) => {
  const navItems = [
    { 
      path: "/", 
      label: "Dashboard", 
      icon: LayoutDashboard,
      testId: SIDEBAR.dashboardLink 
    },
    { 
      path: "/ingredients", 
      label: "Master Bahan", 
      icon: Package,
      testId: SIDEBAR.ingredientsLink 
    },
    { 
      path: "/incoming-goods", 
      label: "Barang Masuk", 
      icon: ShoppingCart,
      testId: SIDEBAR.incomingGoodsLink 
    },
    { 
      path: "/products", 
      label: "Produk & Resep", 
      icon: UtensilsCrossed,
      testId: SIDEBAR.productsLink 
    },
    { 
      path: "/sales", 
      label: "Penjualan", 
      icon: Receipt,
      testId: SIDEBAR.salesLink 
    },
    { 
      path: "/reports", 
      label: "Laporan", 
      icon: FileBarChart,
      testId: "sidebar-reports-link" 
    },
  ];

  return (
    <aside 
      data-testid={SIDEBAR.container}
      className={cn(
        "fixed left-0 top-0 h-screen bg-[#1A3626] text-white z-50",
        "transition-all duration-200 ease-in-out",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Logo */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <Leaf className="h-6 w-6 text-[#D6A354]" />
            <span className="font-bold text-xl tracking-tight font-['Manrope']">LAHIRA</span>
          </div>
        )}
        {collapsed && (
          <Leaf className="h-6 w-6 text-[#D6A354] mx-auto" />
        )}
      </div>

      {/* Toggle Button */}
      <button
        data-testid={SIDEBAR.toggleBtn}
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 bg-[#1A3626] text-white p-1 rounded-full border border-white/20 hover:bg-[#2D4A3A] transition-colors"
      >
        {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
      </button>

      {/* Navigation */}
      <nav className="mt-6 px-2">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            data-testid={item.testId}
            className={({ isActive }) => cn(
              "flex items-center gap-3 px-3 py-3 rounded-lg mb-1",
              "transition-colors duration-150",
              isActive 
                ? "bg-white/15 text-white" 
                : "text-white/70 hover:bg-white/10 hover:text-white",
              collapsed && "justify-center"
            )}
          >
            <item.icon className="h-5 w-5 flex-shrink-0" />
            {!collapsed && (
              <span className="font-medium text-sm">{item.label}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      {!collapsed && (
        <div className="absolute bottom-4 left-4 right-4">
          <div className="bg-white/10 rounded-lg p-3">
            <p className="text-xs text-white/60">Costing System</p>
            <p className="text-sm font-medium">v1.0.0</p>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
