import { useRoute } from "wouter";
import {
  useGetSuperUser,
  useDeleteSuperUser,
  useIssueUserRefund,
  useResetUserStrikes,
  useSuspendUser,
  useUnsuspendUser,
} from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, ShieldAlert, Ban, CheckCircle, RotateCcw } from "lucide-react";
import { Link } from "wouter";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  suspended: "bg-red-100 text-red-800",
  flagged: "bg-yellow-100 text-yellow-800",
  upcoming: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-gray-100 text-gray-800",
  no_show: "bg-red-100 text-red-800",
};

export default function UserDetail() {
  const [, params] = useRoute("/users/:id");
  const userId = Number(params?.id);
  const { toast } = useToast();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: user, isLoading, refetch } = useGetSuperUser(userId, { query: { enabled: !!userId } as any });
  const deleteMutation = useDeleteSuperUser();
  const resetStrikes = useResetUserStrikes();
  const suspendMutation = useSuspendUser();
  const unsuspendMutation = useUnsuspendUser();

  function handleResetStrikes() {
    resetStrikes.mutate({ userId }, {
      onSuccess: () => { toast({ title: "Strikes and no-show count reset to 0; user re-activated." }); refetch(); },
      onError: () => toast({ title: "Failed to reset strikes", variant: "destructive" }),
    });
  }

  function handleSuspend() {
    suspendMutation.mutate({ userId, data: { reason: "Manual suspension by super-admin" } }, {
      onSuccess: () => { toast({ title: "User suspended" }); refetch(); },
      onError: () => toast({ title: "Failed to suspend user", variant: "destructive" }),
    });
  }

  function handleUnsuspend() {
    unsuspendMutation.mutate({ userId }, {
      onSuccess: () => { toast({ title: "User unsuspended" }); refetch(); },
      onError: () => toast({ title: "Failed to unsuspend user", variant: "destructive" }),
    });
  }

  if (isLoading) return <div className="p-8">Loading...</div>;
  if (!user) return <div className="p-8">User not found</div>;

  const isBusy =
    resetStrikes.isPending ||
    suspendMutation.isPending ||
    unsuspendMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/users">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-1" />Back
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{user.name}</h1>
          <p className="text-muted-foreground text-sm">{user.email}</p>
        </div>
        <Badge className={statusColors[user.status]}>{user.status}</Badge>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Total Bookings</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">{user.totalBookings}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Total Spent</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">₹{user.totalSpent?.toFixed(0)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">No-Shows</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{user.noShowCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Strikes</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{user.strikeCount}</div></CardContent>
        </Card>
      </div>

      <p className="text-sm text-muted-foreground">
        Phone: {user.phone} &nbsp;|&nbsp; Joined: {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}
      </p>

      <div className="flex flex-wrap gap-2">
        {user.status !== "suspended" && (
          <Button size="sm" variant="destructive" onClick={handleSuspend} disabled={isBusy}>
            <Ban className="h-4 w-4 mr-1" />Suspend
          </Button>
        )}
        {user.status === "suspended" && (
          <Button size="sm" onClick={handleUnsuspend} disabled={isBusy}>
            <CheckCircle className="h-4 w-4 mr-1" />Unsuspend
          </Button>
        )}
        {user.status === "flagged" && (
          <Badge className="bg-yellow-100 text-yellow-800 self-center px-3 py-1">
            <ShieldAlert className="h-3 w-3 mr-1 inline" />Flagged by system
          </Badge>
        )}
        <Button size="sm" variant="outline" onClick={handleResetStrikes} disabled={isBusy}>
          <RotateCcw className="h-4 w-4 mr-1" />Reset Strikes
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Booking History</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead>Slot Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Fee</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {user.bookingHistory?.map(b => (
                <TableRow key={b.id}>
                  <TableCell>{b.serviceName}</TableCell>
                  <TableCell>{new Date(b.slotTime).toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge className={statusColors[b.status]}>{b.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">₹{b.platformFee}</TableCell>
                </TableRow>
              ))}
              {!user.bookingHistory?.length && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-6">
                    No bookings
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
