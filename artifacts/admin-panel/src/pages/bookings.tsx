import React, { useState } from "react";
import { Layout } from "@/components/layout";
import { useListProviderBookings, useMarkBookingArrived, useMarkBookingNoShow, useCancelProviderBooking } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getListProviderBookingsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";

export default function Bookings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [status, setStatus] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, isLoading } = useListProviderBookings({
    status: status !== "all" ? status as any : undefined,
    search: search || undefined,
    date: date || undefined,
  }, { query: { refetchInterval: 15000 } as any });

  const markArrived = useMarkBookingArrived();
  const markNoShow = useMarkBookingNoShow();
  const cancelBooking = useCancelProviderBooking();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListProviderBookingsQueryKey() });

  const handleArrived = (id: number) => {
    markArrived.mutate({ bookingId: id }, {
      onSuccess: () => { invalidate(); toast({ title: "Marked as arrived" }); },
      onError: (err) => { toast({ variant: "destructive", title: "Error", description: err.message }); }
    });
  };

  const handleNoShow = (id: number) => {
    markNoShow.mutate({ bookingId: id, data: { type: "absent" } }, {
      onSuccess: () => { invalidate(); toast({ title: "Marked as no-show" }); },
      onError: (err) => { toast({ variant: "destructive", title: "Error", description: err.message }); }
    });
  };

  const handleCancel = (id: number) => {
    cancelBooking.mutate({ bookingId: id }, {
      onSuccess: (b) => {
        invalidate();
        const refund = (b as any).refundAmount;
        toast({
          title: "Booking cancelled",
          description: refund > 0 ? `Refund of ₹${refund.toFixed(2)} will be processed.` : "No refund applicable.",
        });
      },
      onError: (err) => { toast({ variant: "destructive", title: "Error", description: err.message }); }
    });
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Bookings</h1>
            <p className="text-muted-foreground mt-1">Manage all your bookings.</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row gap-4">
              <Input 
                placeholder="Search user or service..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="max-w-xs"
              />
              <Input 
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="max-w-xs"
              />
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="upcoming">Upcoming</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="no_show">No Show</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">Loading bookings...</div>
            ) : data && data.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>
                        <div className="font-medium">{b.userName}</div>
                        <div className="text-xs text-muted-foreground">{b.userPhone}</div>
                      </TableCell>
                      <TableCell>{b.serviceName}</TableCell>
                      <TableCell>{new Date(b.slotTime).toLocaleString()}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                          ${b.status === 'upcoming' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' : 
                            b.status === 'completed' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 
                            b.status === 'cancelled' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' : 
                            'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'}`}>
                          {b.status.replace('_', ' ')}
                        </span>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        {b.status === 'upcoming' && (
                          <>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => handleNoShow(b.id)}
                              disabled={markNoShow.isPending}
                            >
                              No-Show
                            </Button>
                            <Button 
                              size="sm" 
                              onClick={() => handleArrived(b.id)}
                              disabled={markArrived.isPending}
                            >
                              Arrived
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleCancel(b.id)}
                              disabled={cancelBooking.isPending}
                            >
                              Cancel
                            </Button>
                          </>
                        )}
                        {b.status === 'cancelled' && b.refundAmount != null && (
                          <span className="text-xs text-muted-foreground">
                            Refund: ₹{b.refundAmount.toFixed(2)}
                          </span>
                        )}
                        <Link href={`/bookings/${b.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-8 px-3">
                          View
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-8 text-center text-muted-foreground">No bookings found.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
