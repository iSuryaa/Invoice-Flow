import React, { useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useAdminLogout, useGetAuthMe } from "@workspace/api-client-react";
import { clearToken, isAuthenticated } from "@/lib/auth";
import { 
  LayoutDashboard, 
  CalendarDays, 
  Users, 
  Settings, 
  Scissors, 
  Clock, 
  BarChart3, 
  LogOut,
  User
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function Layout({ children }: { children: React.ReactNode }) {
  const [, setLocation] = useLocation();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: user, isLoading } = useGetAuthMe({ query: { enabled: isAuthenticated() } as any });

  const logout = useAdminLogout();

  useEffect(() => {
    if (!isAuthenticated()) {
      setLocation("/login");
    }
  }, [setLocation]);

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSettled: () => {
        clearToken();
        setLocation("/login");
      }
    });
  };

  if (!isAuthenticated()) {
    return null; // Will redirect
  }

  const navItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Bookings", href: "/bookings", icon: CalendarDays },
    { name: "Walk-ins", href: "/walkins", icon: Clock },
    { name: "Services", href: "/services", icon: Scissors },
    { name: "Resources", href: "/resources", icon: Users },
    { name: "Availability", href: "/availability", icon: CalendarDays },
    { name: "No-Show Report", href: "/noshow-report", icon: BarChart3 },
    { name: "Profile", href: "/profile", icon: User },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <div className="flex h-screen bg-gray-50/50">
      {/* Sidebar */}
      <div className="w-64 border-r bg-white flex flex-col h-full">
        <div className="h-16 flex items-center px-6 border-b">
          <span className="text-xl font-bold tracking-tight text-gray-900">QuickBook Admin</span>
        </div>
        
        <div className="flex-1 overflow-y-auto py-4">
          <nav className="space-y-1 px-3">
            {navItems.map((item) => (
              <Link 
                key={item.href} 
                href={item.href}
                className="flex items-center px-3 py-2.5 text-sm font-medium rounded-md text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition-colors"
              >
                <item.icon className="mr-3 h-5 w-5 text-gray-400" />
                {item.name}
              </Link>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-gray-900">{user?.name || "Admin"}</span>
              <span className="text-xs text-gray-500">{user?.email}</span>
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout} title="Log out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto bg-gray-50/30 p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
