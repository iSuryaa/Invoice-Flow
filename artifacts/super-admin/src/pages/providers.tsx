import { useState } from "react";
import { useListSuperProviders, useUpdateSuperProvider } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Search, Eye, CheckCircle, Ban } from "lucide-react";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  pending: "bg-yellow-100 text-yellow-800",
  suspended: "bg-red-100 text-red-800",
  rejected: "bg-gray-100 text-gray-800",
};

export default function Providers() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const { toast } = useToast();

  const { data, isLoading, refetch } = useListSuperProviders({
    search: search || undefined,
    status: (status !== "all" ? status : undefined) as any,
    page,
    limit: 20,
  });

  const updateMutation = useUpdateSuperProvider();

  function handleApprove(providerId: number) {
    updateMutation.mutate({ providerId, data: { status: "active" } }, {
      onSuccess: () => { toast({ title: "Provider approved" }); refetch(); },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  function handleReject(providerId: number) {
    updateMutation.mutate({ providerId, data: { status: "rejected" } }, {
      onSuccess: () => { toast({ title: "Provider rejected" }); refetch(); },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  function handleSuspend(providerId: number, currentStatus: string) {
    const newStatus = currentStatus === "suspended" ? "active" : "suspended";
    updateMutation.mutate({ providerId, data: { status: newStatus as any } }, {
      onSuccess: () => { toast({ title: `Provider ${newStatus}` }); refetch(); },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Provider Management</h1>
        <p className="text-muted-foreground text-sm">Approve, suspend, and configure providers</p>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search providers..." className="pl-9" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Select value={status} onValueChange={v => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Business</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Bookings</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : data?.data?.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No providers found</TableCell></TableRow>
            ) : data?.data?.map(p => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.businessName}</TableCell>
                <TableCell>{p.category}</TableCell>
                <TableCell>{p.city}</TableCell>
                <TableCell><Badge className={statusColors[p.status]}>{p.status}</Badge></TableCell>
                <TableCell className="text-right">{p.totalBookings}</TableCell>
                <TableCell className="text-right">₹{p.totalRevenue?.toFixed(0)}</TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Link href={`/providers/${p.id}`}><Button variant="outline" size="sm"><Eye className="h-3 w-3 mr-1" />View</Button></Link>
                    {p.status === "pending" && <>
                      <Button size="sm" variant="default" onClick={() => handleApprove(p.id)}><CheckCircle className="h-3 w-3 mr-1" />Approve</Button>
                      <Button size="sm" variant="destructive" onClick={() => handleReject(p.id)}>Reject</Button>
                    </>}
                    {(p.status === "active" || p.status === "suspended") &&
                      <Button size="sm" variant="outline" onClick={() => handleSuspend(p.id, p.status)}>
                        {p.status === "suspended" ? "Activate" : "Suspend"}
                      </Button>
                    }
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Total: {data?.total ?? 0} providers</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={!data || page * 20 >= data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
