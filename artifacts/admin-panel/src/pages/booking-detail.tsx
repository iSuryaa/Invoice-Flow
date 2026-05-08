import React, { useState } from "react";
import { Layout } from "@/components/layout";
import {
  useGetProviderBooking,
  useMarkBookingArrived,
  useMarkBookingNoShow,
  useModifyProviderBooking,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetProviderBookingQueryKey,
  getListProviderBookingsQueryKey,
} from "@workspace/api-client-react";
import { useParams, useLocation } from "wouter";
import { ModifyBookingConflict } from "@workspace/api-client-react";

interface ConflictWarningProps {
  conflicts: ModifyBookingConflict[];
  onForceAccept: () => void;
  onCancel: () => void;
  isPending: boolean;
}

function ConflictWarning({ conflicts, onForceAccept, onCancel, isPending }: ConflictWarningProps) {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-700 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <svg className="h-5 w-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        </svg>
        <p className="font-semibold text-amber-800 dark:text-amber-300">Scheduling Conflict Detected</p>
      </div>
      <p className="text-sm text-amber-700 dark:text-amber-400">
        Extending this booking will overlap with {conflicts.length} other booking{conflicts.length !== 1 ? "s" : ""}.
        You can force accept — the affected bookings will be marked as <strong>Delayed</strong>.
      </p>
      <ul className="space-y-1">
        {conflicts.map((c) => (
          <li key={c.bookingId} className="text-sm text-amber-800 dark:text-amber-300 pl-2 border-l-2 border-amber-400">
            {c.bookingId > 0 ? (
              <><strong>{c.userName}</strong> — Booking #{c.bookingId}, {new Date(c.slotTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}, {c.durationMinutes} mins</>
            ) : (
              <><strong>{c.userName}</strong></>
            )}
          </li>
        ))}
      </ul>
      <div className="flex gap-2 pt-1">
        <Button size="sm" variant="destructive" onClick={onForceAccept} disabled={isPending}>
          Force Accept & Delay Others
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

export default function BookingDetail() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const bookingId = parseInt(id || "0");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: booking, isLoading, isError } = useGetProviderBooking(bookingId, {
    query: {
      enabled: !!bookingId,
      queryKey: getGetProviderBookingQueryKey(bookingId),
    },
  } as any);

  const markArrived = useMarkBookingArrived();
  const markNoShow = useMarkBookingNoShow();
  const modifyBooking = useModifyProviderBooking();

  // Modify Visit state
  const [newDuration, setNewDuration] = useState("");
  const [modifyNote, setModifyNote] = useState("");
  const [conflicts, setConflicts] = useState<ModifyBookingConflict[] | null>(null);
  const [pendingForce, setPendingForce] = useState(false);

  const handleArrived = () => {
    markArrived.mutate({ bookingId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProviderBookingQueryKey(bookingId) });
        queryClient.invalidateQueries({ queryKey: getListProviderBookingsQueryKey() });
        toast({ title: "Marked as arrived" });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      },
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
      },
    });
  };

  const submitModify = (forceAccept: boolean) => {
    const mins = parseInt(newDuration);
    if (!mins || mins < 1) {
      toast({ variant: "destructive", title: "Invalid duration", description: "Enter a valid duration in minutes." });
      return;
    }
    modifyBooking.mutate(
      {
        bookingId,
        data: {
          newDurationMinutes: mins,
          forceAccept,
          note: modifyNote || undefined,
        },
      },
      {
        onSuccess: (res) => {
          setConflicts(null);
          setPendingForce(false);
          setNewDuration("");
          setModifyNote("");
          queryClient.invalidateQueries({ queryKey: getGetProviderBookingQueryKey(bookingId) });
          queryClient.invalidateQueries({ queryKey: getListProviderBookingsQueryKey() });
          const isUpgrade = booking && mins > booking.durationMinutes;
          const delayed = (res as any).delayedBookingIds as number[];
          toast({
            title: isUpgrade ? "Visit upgraded" : "Visit downgraded",
            description: delayed?.length
              ? `${delayed.length} booking(s) marked as delayed: #${delayed.join(", #")}`
              : `Duration changed to ${mins} min.`,
          });
        },
        onError: (err: any) => {
          if (err?.response?.status === 409) {
            const body = err?.response?.data;
            setConflicts(body?.conflicts ?? []);
            setPendingForce(true);
          } else {
            toast({ variant: "destructive", title: "Error", description: err.message });
          }
        },
      },
    );
  };

  const currentDuration = booking?.durationMinutes ?? 0;
  const newDurationNum = parseInt(newDuration) || 0;
  const changeType = newDurationNum > currentDuration ? "upgrade" : newDurationNum < currentDuration ? "downgrade" : null;

  const statusColor = (status: string) => {
    switch (status) {
      case "upcoming": return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
      case "completed": return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
      case "cancelled": return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
      case "delayed": return "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200";
      default: return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200";
    }
  };

  if (isError) {
    return (
      <Layout>
        <div className="py-8 text-center text-red-500">Failed to load booking details.</div>
      </Layout>
    );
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
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>{booking.serviceName}</CardTitle>
                  <CardDescription>{new Date(booking.slotTime).toLocaleString()}</CardDescription>
                </div>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium capitalize ${statusColor(booking.status)}`}>
                  {booking.status.replace("_", " ")}
                </span>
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
                    {(booking as any).actualDurationMinutes != null &&
                      (booking as any).actualDurationMinutes !== booking.durationMinutes && (
                      <p className="text-xs text-muted-foreground">
                        Actual: {(booking as any).actualDurationMinutes} mins
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Platform Fee</p>
                    <p className="font-medium">${booking.platformFee}</p>
                  </div>
                  {booking.status === "no_show" && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Compensation</p>
                      <p className="font-medium text-green-600">${booking.compensationAmount || 0}</p>
                    </div>
                  )}
                </div>

                {(booking as any).modifyNote && (
                  <div className="border-b pb-4">
                    <p className="text-sm font-medium text-muted-foreground">Modification Note</p>
                    <p className="text-sm mt-1">{(booking as any).modifyNote}</p>
                  </div>
                )}

                {(booking.status === "upcoming" || booking.status === "delayed") && (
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

            {(booking.status === "upcoming" || booking.status === "delayed") && (
              <Card>
                <CardHeader>
                  <CardTitle>Modify Visit Duration</CardTitle>
                  <CardDescription>
                    Change the duration of this in-progress or scheduled visit.
                    Upgrading (extending) checks for scheduling conflicts; downgrading releases the time slot immediately.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="current-duration">Current Duration</Label>
                      <p id="current-duration" className="font-semibold text-lg">{currentDuration} min</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-duration">New Duration (minutes)</Label>
                      <div className="flex items-center gap-3">
                        <Input
                          id="new-duration"
                          type="number"
                          min={1}
                          placeholder={`e.g. ${currentDuration + 15}`}
                          value={newDuration}
                          onChange={(e) => {
                            setNewDuration(e.target.value);
                            setConflicts(null);
                            setPendingForce(false);
                          }}
                          className="w-40"
                        />
                        {changeType && (
                          <span className={`text-sm font-medium px-2 py-1 rounded-full ${
                            changeType === "upgrade"
                              ? "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300"
                              : "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300"
                          }`}>
                            {changeType === "upgrade" ? `+${newDurationNum - currentDuration} min` : `−${currentDuration - newDurationNum} min`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="modify-note">Note (optional)</Label>
                    <Textarea
                      id="modify-note"
                      placeholder="Reason for modification..."
                      value={modifyNote}
                      onChange={(e) => setModifyNote(e.target.value)}
                      rows={2}
                    />
                  </div>

                  {conflicts && pendingForce ? (
                    <ConflictWarning
                      conflicts={conflicts}
                      onForceAccept={() => submitModify(true)}
                      onCancel={() => { setConflicts(null); setPendingForce(false); }}
                      isPending={modifyBooking.isPending}
                    />
                  ) : (
                    <Button
                      onClick={() => submitModify(false)}
                      disabled={!newDuration || !changeType || modifyBooking.isPending}
                      className="w-full"
                    >
                      {modifyBooking.isPending
                        ? "Applying..."
                        : changeType === "upgrade"
                          ? "Upgrade Visit (Extend Duration)"
                          : changeType === "downgrade"
                            ? "Downgrade Visit (Shorten Duration)"
                            : "Apply Change"}
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        ) : null}
      </div>
    </Layout>
  );
}
