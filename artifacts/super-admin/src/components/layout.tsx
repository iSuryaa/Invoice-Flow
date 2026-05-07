import React from "react";
import { Link, useLocation } from "wouter";
import { useGetAuthMe, useAdminLogout } from "@workspace/api-client-react";
import { clearToken } from "@/lib/auth";
import { 
  LayoutDashboard, 
  Users, 
  Store, 
  Calendar, 
  AlertCircle, 
  DollarSign, 
  Settings, 
  ScrollText, 
  ShieldCheck,
  LogOut,
  Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/users", label: "Users", icon: Users },
  { href: "/providers", label: "Providers", icon: Store },
  { href: "/bookings", label: "Bookings", icon: Calendar },
  { href: "/disputes", label: "Disputes", icon: AlertCircle },
  { href: "/financials", label: "Financials", icon: DollarSign },
  { href: "/config", label: "Configuration", icon: Settings },
  { href: "/audit-logs", label: "Audit Logs", icon: ScrollText },
  { href: "/admins", label: "Admins", icon: ShieldCheck },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: user, isLoading } = useGetAuthMe({ query: { retry: false, refetchOnWindowFocus: false } as any });

  const logout = useAdminLogout();

  React.useEffect(() => {
    if (!isLoading && !user && location !== "/login") {
      setLocation("/login");
    }
  }, [user, isLoading, location, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user && location !== "/login") {
    return null; // Will redirect
  }

  if (location === "/login") {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r bg-card flex flex-col hidden md:flex">
        <div className="p-4 border-b h-14 flex items-center">
          <h1 className="font-bold text-lg tracking-tight">QuickBook Admin</h1>
        </div>
        
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = location.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href}>
                <div 
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    isActive 
                      ? "bg-primary/10 text-primary" 
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </div>
              </Link>
            );
          })}
        </nav>
        
        <div className="p-4 border-t">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
              {user?.name?.charAt(0) || "A"}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          </div>
          <Button 
            variant="outline" 
            className="w-full justify-start gap-2" 
            onClick={() => {
              logout.mutate(undefined, {
                onSuccess: () => {
                  clearToken();
                  setLocation("/login");
                }
              });
            }}
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b bg-card flex items-center px-6 md:hidden">
          <h1 className="font-bold text-lg tracking-tight">QuickBook Admin</h1>
        </header>
        <div className="flex-1 overflow-y-auto p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
