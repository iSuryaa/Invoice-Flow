import { useRoute } from "wouter";
import { useGetSuperBooking, useOverrideSuperBooking } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";

const statusColors: Record<string, string> = {
  upcoming: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-gray-100 text-gray-800",
  no_show: "bg-red-100 text-red-800",
  open: "bg-yellow-100 text-yellow-800",
  resolved: "bg-green-100 text-green-800",
  rejected: "bg-gray-100 text-gray-800",
};

export default function BookingDetail() {
  const [, params] = useRoute("/bookings/:id");
  const bookingId = Number(params?.id);
  const { toast } = useToast();
  const [refundAmount, setRefundAmount] = useState("");
  const [reason, setReason] = useState("");

  const { data: booking, isLoading, refetch } = useGetSuperBooking(bookingId, { query: { enabled: !!bookingId } });
  const overrideMutation = useOverrideSuperBooking();

  function handleOverride(status: string) {
    overrideMutation.mutate({
      bookingId,
      data: { status: status as any, reason, refundAmount: refundAmount ? Number(refundAmount) : undefined },
    }, {
      onSuccess: () => { toast({ title: "Booking overridden" }); refetch(); },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  if (isLoading) return <div className="p-8">Loading...</div>;
  if (!booking) return <div className="p-8">Booking not found</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/bookings"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-1" />Back</Button></Link>
        <div>
          <h1 className="text-2xl font-bold">Booking #{booking.id}</h1>
          <p className="text-muted-foreground text-sm">{booking.serviceName}</p>
        </div>
        <Badge className={statusColors[booking.status]}>{booking.status}</Badge>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Booking Details</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">User:</span> {(booking as any).userName} ({(booking as any).userPhone})</p>
            <p><span className="text-muted-foreground">Provider:</span> {(booking as any).providerName}</p>
            <p><span className="text-muted-foreground">Service:</span> {booking.serviceName}</p>
            <p><span className="text-muted-foreground">Slot:</span> {new Date(booking.slotTime).toLocaleString()}</p>
            <p><span className="text-muted-foreground">Duration:</span> {booking.durationMinutes} min</p>
            <p><span className="text-muted-foreground">Platform Fee:</span> ₹{booking.platformFee}</p>
            {booking.refundAmount != null && <p><span className="text-muted-foreground">Refund:</span> ₹{booking.refundAmount}</p>}
            {booking.compensationAmount != null && <p><span className="text-muted-foreground">Compensation:</span> ₹{booking.compensationAmount}</p>}
          </CardContent>
        </Card>

        {(booking as any).dispute && (
          <Card>
            <CardHeader><CardTitle className="text-base">Dispute</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Badge className={statusColors[(booking as any).dispute.status]}>{(booking as any).dispute.status}</Badge>
              <p><span className="text-muted-foreground">Claim:</span> {(booking as any).dispute.userClaim}</p>
              {(booking as any).dispute.resolution && <p><span className="text-muted-foreground">Resolution:</span> {(booking as any).dispute.resolution}</p>}
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Override Controls</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Refund Amount (₹)</Label>
              <Input placeholder="e.g. 100" value={refundAmount} onChange={e => setRefundAmount(e.target.value)} />
            </div>
            <div>
              <Label>Reason</Label>
              <Input placeholder="Override reason..." value={reason} onChange={e => setReason(e.target.value)} />
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="destructive" size="sm" onClick={() => handleOverride("cancelled")}>Force Cancel</Button>
            <Button variant="outline" size="sm" onClick={() => handleOverride("completed")}>Mark Completed</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
