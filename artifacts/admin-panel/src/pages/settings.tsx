import React, { useEffect, useState } from "react";
import { Layout } from "@/components/layout";
import { useGetProviderSettings, useUpdateProviderSettings } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getGetProviderSettingsQueryKey } from "@workspace/api-client-react";

export default function Settings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data, isLoading } = useGetProviderSettings();
  const updateSettings = useUpdateProviderSettings();

  const [bookingWindowDays, setBookingWindowDays] = useState("30");
  const [walkInCapacityPercent, setWalkInCapacityPercent] = useState("20");
  const [lateToleranceMinutes, setLateToleranceMinutes] = useState("15");
  const [compensationEnabled, setCompensationEnabled] = useState(true);
  const [notifyOnNewBooking, setNotifyOnNewBooking] = useState(true);
  const [notifyOnCancellation, setNotifyOnCancellation] = useState(true);

  useEffect(() => {
    if (data) {
      setBookingWindowDays(data.bookingWindowDays?.toString() || "30");
      setWalkInCapacityPercent(data.walkInCapacityPercent?.toString() || "20");
      setLateToleranceMinutes(data.lateToleranceMinutes?.toString() || "15");
      setCompensationEnabled(data.compensationEnabled ?? true);
      setNotifyOnNewBooking(data.notifyOnNewBooking ?? true);
      setNotifyOnCancellation(data.notifyOnCancellation ?? true);
    }
  }, [data]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings.mutate({ data: {
      bookingWindowDays: parseInt(bookingWindowDays),
      walkInCapacityPercent: parseInt(walkInCapacityPercent),
      lateToleranceMinutes: parseInt(lateToleranceMinutes),
      compensationEnabled,
      notifyOnNewBooking,
      notifyOnCancellation
    }}, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProviderSettingsQueryKey() });
        toast({ title: "Settings updated successfully" });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6 max-w-4xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Operational Settings</h1>
          <p className="text-muted-foreground mt-1">Configure your booking rules and notifications.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Preferences</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-4 text-muted-foreground">Loading settings...</div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-8">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Booking Window (Days in advance)</Label>
                    <Input type="number" min="1" value={bookingWindowDays} onChange={e => setBookingWindowDays(e.target.value)} required />
                    <p className="text-xs text-muted-foreground">How far in advance users can book.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Walk-in Capacity (%)</Label>
                    <Input type="number" min="0" max="100" value={walkInCapacityPercent} onChange={e => setWalkInCapacityPercent(e.target.value)} required />
                    <p className="text-xs text-muted-foreground">Percentage of slots reserved for walk-ins.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Late Tolerance (Minutes)</Label>
                    <Input type="number" min="0" value={lateToleranceMinutes} onChange={e => setLateToleranceMinutes(e.target.value)} required />
                    <p className="text-xs text-muted-foreground">Grace period before marking as no-show.</p>
                  </div>
                </div>
                
                <div className="space-y-4 pt-4 border-t">
                  <h3 className="text-lg font-medium">Features & Notifications</h3>
                  
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>No-Show Compensation</Label>
                      <p className="text-xs text-muted-foreground">Receive payouts when users fail to arrive.</p>
                    </div>
                    <Switch checked={compensationEnabled} onCheckedChange={setCompensationEnabled} />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>New Booking Alerts</Label>
                      <p className="text-xs text-muted-foreground">Receive notifications for new bookings.</p>
                    </div>
                    <Switch checked={notifyOnNewBooking} onCheckedChange={setNotifyOnNewBooking} />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Cancellation Alerts</Label>
                      <p className="text-xs text-muted-foreground">Receive notifications when a user cancels.</p>
                    </div>
                    <Switch checked={notifyOnCancellation} onCheckedChange={setNotifyOnCancellation} />
                  </div>
                </div>

                <div className="flex justify-end pt-4 border-t">
                  <Button type="submit" disabled={updateSettings.isPending}>
                    {updateSettings.isPending ? "Saving..." : "Save Settings"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
