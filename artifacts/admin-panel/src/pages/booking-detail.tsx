import React, { useEffect, useState } from "react";
import { Layout } from "@/components/layout";
import { useGetProviderBooking, useMarkBookingArrived, useMarkBookingNoShow } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getGetProviderBookingQueryKey, getListProviderBookingsQueryKey } from "@workspace/api-client-react";
import { useParams, useLocation } from "wouter";

export default function BookingDetail() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const bookingId = parseInt(id || "0");

  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: booking, isLoading, isError } = useGetProviderBooking(bookingId, {
    query: {
        enabled: !!bookingId,
        queryKey: getGetProviderBookingQueryKey(bookingId)
    }
  });

  const markArrived = useMarkBookingArrived();
  const markNoShow = useMarkBookingNoShow();

  const handleArrived = () => {
    markArrived.mutate({ bookingId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProviderBookingQueryKey(bookingId) });
        queryClient.invalidateQueries({ queryKey: getListProviderBookingsQueryKey() });
        toast({ title: "Marked as arrived" });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  const handleNoShow = (type: "late" | "absent") => {
    markNoShow.mutate({ bookingId, data: { type } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProviderBookingQueryKey(bookingId) });
        queryClient.invalidateQueries({ queryKey: getListProviderBookingsQueryKey() });
        toast({ title: `Marked as no-show (${type})` });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  if (isError) {
      return (
        <Layout>
            <div className="py-8 text-center text-red-500">Failed to load booking details.</div>
        </Layout>
      )
  }

  return (
    <Layout>
      <div className="flex flex-col gap-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-4">
            <Button variant="outline" onClick={() => setLocation("/bookings")}>Back</Button>
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Booking #{bookingId}</h1>
            </div>
        </div>

        {isLoading ? (
             <div className="py-8 text-center text-muted-foreground">Loading details...</div>
        ) : booking ? (
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>{booking.serviceName}</CardTitle>
                        <CardDescription>{new Date(booking.slotTime).toLocaleString()}</CardDescription>
                    </div>
                    <div>
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium capitalize
                          ${booking.status === 'upcoming' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' : 
                            booking.status === 'completed' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 
                            booking.status === 'cancelled' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' : 
                            'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'}`}>
                          {booking.status.replace('_', ' ')}
                        </span>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="grid grid-cols-2 gap-4 border-b pb-6">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Customer</p>
                            <p className="font-medium text-lg">{booking.userName}</p>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Contact</p>
                            <p className="font-medium">{booking.userPhone}</p>
                            <p className="text-sm">{(booking as any).userEmail}</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-3 gap-4 border-b pb-6">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Duration</p>
                            <p className="font-medium">{booking.durationMinutes} mins</p>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Platform Fee</p>
                            <p className="font-medium">${booking.platformFee}</p>
                        </div>
                        {booking.status === 'no_show' && (
                            <div>
                                <p className="text-sm font-medium text-muted-foreground">Compensation</p>
                                <p className="font-medium text-green-600">${booking.compensationAmount || 0}</p>
                            </div>
                        )}
                    </div>

                    {booking.status === 'upcoming' && (
                        <div className="flex gap-4 pt-4">
                            <Button 
                                className="w-full" 
                                size="lg"
                                onClick={handleArrived}
                                disabled={markArrived.isPending || markNoShow.isPending}
                            >
                                User Arrived
                            </Button>
                            <div className="w-full flex gap-2">
                                <Button 
                                    className="w-full" 
                                    variant="outline" 
                                    onClick={() => handleNoShow("late")}
                                    disabled={markArrived.isPending || markNoShow.isPending}
                                >
                                    No-Show (Late)
                                </Button>
                                <Button 
                                    className="w-full" 
                                    variant="outline" 
                                    onClick={() => handleNoShow("absent")}
                                    disabled={markArrived.isPending || markNoShow.isPending}
                                >
                                    No-Show (Absent)
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        ) : null}
      </div>
    </Layout>
  );
}
