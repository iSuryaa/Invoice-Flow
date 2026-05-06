import { useState } from "react";
import { useListSuperUsers, useUpdateSuperUser } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Search, Eye } from "lucide-react";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  suspended: "bg-red-100 text-red-800",
  flagged: "bg-yellow-100 text-yellow-800",
};

export default function Users() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [page, setPage] = useState(1);
  const { toast } = useToast();

  const { data, isLoading, refetch } = useListSuperUsers({
    search: search || undefined,
    status: (status !== "all" ? status : undefined) as any,
    page,
    limit: 20,
  });

  const updateMutation = useUpdateSuperUser();

  function handleSuspend(userId: number, currentStatus: string) {
    const newStatus = currentStatus === "suspended" ? "active" : "suspended";
    updateMutation.mutate({ userId, data: { status: newStatus as any } }, {
      onSuccess: () => { toast({ title: `User ${newStatus}` }); refetch(); },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">User Management</h1>
        <p className="text-muted-foreground text-sm">Manage all platform users</p>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name, email, phone..." className="pl-9" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Select value={status} onValueChange={v => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
            <SelectItem value="flagged">Flagged</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Bookings</TableHead>
              <TableHead className="text-right">No-Shows</TableHead>
              <TableHead className="text-right">Strikes</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : data?.data?.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No users found</TableCell></TableRow>
            ) : data?.data?.map(u => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.name}</TableCell>
                <TableCell className="text-muted-foreground">{u.email}</TableCell>
                <TableCell>{u.phone}</TableCell>
                <TableCell><Badge className={statusColors[u.status]}>{u.status}</Badge></TableCell>
                <TableCell className="text-right">{u.totalBookings}</TableCell>
                <TableCell className="text-right">{u.noShowCount}</TableCell>
                <TableCell className="text-right">{u.strikeCount}</TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Link href={`/users/${u.id}`}>
                      <Button variant="outline" size="sm"><Eye className="h-3 w-3 mr-1" />View</Button>
                    </Link>
                    <Button variant="outline" size="sm" onClick={() => handleSuspend(u.id, u.status)}>
                      {u.status === "suspended" ? "Activate" : "Suspend"}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Total: {data?.total ?? 0} users</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={!data || page * 20 >= data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
