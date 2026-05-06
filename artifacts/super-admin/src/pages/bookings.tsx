import { useState } from "react";
import { useListSuperBookings } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Eye } from "lucide-react";

const statusColors: Record<string, string> = {
  upcoming: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-gray-100 text-gray-800",
  no_show: "bg-red-100 text-red-800",
};

export default function Bookings() {
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useListSuperBookings({
    status: (status !== "all" ? status : undefined) as any,
    page,
    limit: 20,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">All Bookings</h1>
        <p className="text-muted-foreground text-sm">Platform-wide booking management and overrides</p>
      </div>

      <div className="flex gap-3">
        <Select value={status} onValueChange={v => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="upcoming">Upcoming</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="no_show">No Show</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>User</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Slot Time</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Platform Fee</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : (data as any)?.data?.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No bookings</TableCell></TableRow>
            ) : (data as any)?.data?.map((b: any) => (
              <TableRow key={b.id}>
                <TableCell className="font-mono text-xs">#{b.id}</TableCell>
                <TableCell>{b.userName}</TableCell>
                <TableCell>{b.providerName}</TableCell>
                <TableCell>{b.serviceName}</TableCell>
                <TableCell className="text-sm">{new Date(b.slotTime).toLocaleString()}</TableCell>
                <TableCell><Badge className={statusColors[b.status]}>{b.status}</Badge></TableCell>
                <TableCell className="text-right">₹{b.platformFee}</TableCell>
                <TableCell>
                  <Link href={`/bookings/${b.id}`}><Button variant="outline" size="sm"><Eye className="h-3 w-3 mr-1" />View</Button></Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Total: {(data as any)?.total ?? 0}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={!data || page * 20 >= (data as any).total} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
