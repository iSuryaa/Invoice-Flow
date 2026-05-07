import React from "react";
import { Layout } from "@/components/layout";
import { 
  useGetProviderDashboard, 
  useGetProviderUpcomingBookings,
  useMarkBookingArrived,
  useMarkBookingNoShow
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { getGetProviderUpcomingBookingsQueryKey, getGetProviderDashboardQueryKey } from "@workspace/api-client-react";

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: stats, isLoading: statsLoading } = useGetProviderDashboard({ query: { refetchInterval: 15000 } as any });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: upcoming, isLoading: upcomingLoading } = useGetProviderUpcomingBookings({ query: { refetchInterval: 15000 } as any });

  const markArrived = useMarkBookingArrived();
  const markNoShow = useMarkBookingNoShow();

  const handleArrived = (id: number) => {
    markArrived.mutate({ bookingId: id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProviderUpcomingBookingsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProviderDashboardQueryKey() });
        toast({ title: "Marked as arrived" });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  const handleNoShow = (id: number) => {
    markNoShow.mutate({ bookingId: id, data: { type: "absent" } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProviderUpcomingBookingsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProviderDashboardQueryKey() });
        toast({ title: "Marked as no-show" });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Overview of today's operations and performance.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Today's Bookings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.todayBookings || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Arrivals</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.pendingArrivals || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Walk-ins Today</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.walkinsTodayCount || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Compensation Earned</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${stats?.compensationEarned || 0}</div>
            </CardContent>
          </Card>
        </div>

        {/* Upcoming Bookings */}
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Upcoming Arrivals (Next 4 Hours)</CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingLoading ? (
              <div className="text-sm text-muted-foreground">Loading upcoming bookings...</div>
            ) : upcoming && upcoming.length > 0 ? (
              <div className="space-y-4">
                {upcoming.map((booking) => (
                  <div key={booking.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <div className="font-semibold">{booking.userName}</div>
                      <div className="text-sm text-muted-foreground">{booking.serviceName} at {new Date(booking.slotTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => handleNoShow(booking.id)}
                        disabled={markNoShow.isPending}
                      >
                        No-Show
                      </Button>
                      <Button 
                        size="sm" 
                        onClick={() => handleArrived(booking.id)}
                        disabled={markArrived.isPending}
                      >
                        User Arrived
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground py-4 text-center border rounded-lg bg-gray-50/50">
                No upcoming bookings in the next 4 hours.
              </div>
            )}
          </CardContent>
        </Card>

      </div>
    </Layout>
  );
}
