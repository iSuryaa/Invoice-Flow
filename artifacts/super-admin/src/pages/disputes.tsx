import { useState } from "react";
import { useListSuperDisputes, useResolveSuperDispute } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, XCircle } from "lucide-react";

const statusColors: Record<string, string> = {
  open: "bg-yellow-100 text-yellow-800",
  resolved: "bg-green-100 text-green-800",
  rejected: "bg-gray-100 text-gray-800",
};

export default function Disputes() {
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [resolveDialog, setResolveDialog] = useState<{ id: number; action: "grant_refund" | "reject" } | null>(null);
  const [resolution, setResolution] = useState("");
  const { toast } = useToast();

  const { data, isLoading, refetch } = useListSuperDisputes({
    status: (status !== "all" ? status : undefined) as any,
    page, limit: 20,
  });

  const resolveMutation = useResolveSuperDispute();

  function handleResolve() {
    if (!resolveDialog) return;
    resolveMutation.mutate({
      disputeId: resolveDialog.id,
      data: { action: resolveDialog.action, resolution },
    }, {
      onSuccess: () => {
        toast({ title: resolveDialog.action === "grant_refund" ? "Refund granted" : "Dispute rejected" });
        setResolveDialog(null);
        setResolution("");
        refetch();
      },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dispute Management</h1>
        <p className="text-muted-foreground text-sm">Review and resolve customer disputes</p>
      </div>

      <div className="flex gap-3">
        <Select value={status} onValueChange={v => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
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
              <TableHead>Claim</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : data?.data?.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No disputes</TableCell></TableRow>
            ) : data?.data?.map(d => (
              <TableRow key={d.id}>
                <TableCell className="font-mono text-xs">#{d.id}</TableCell>
                <TableCell>{d.userName}</TableCell>
                <TableCell>{d.providerName}</TableCell>
                <TableCell className="max-w-xs truncate text-sm">{d.userClaim}</TableCell>
                <TableCell><Badge className={statusColors[d.status]}>{d.status}</Badge></TableCell>
                <TableCell className="text-sm">{new Date(d.createdAt).toLocaleDateString()}</TableCell>
                <TableCell>
                  {d.status === "open" && (
                    <div className="flex gap-1">
                      <Button size="sm" onClick={() => setResolveDialog({ id: d.id, action: "grant_refund" })}>
                        <CheckCircle className="h-3 w-3 mr-1" />Grant Refund
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setResolveDialog({ id: d.id, action: "reject" })}>
                        <XCircle className="h-3 w-3 mr-1" />Reject
                      </Button>
                    </div>
                  )}
                  {d.status !== "open" && <span className="text-sm text-muted-foreground">{d.resolution ?? "—"}</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!resolveDialog} onOpenChange={() => setResolveDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{resolveDialog?.action === "grant_refund" ? "Grant Refund" : "Reject Dispute"}</DialogTitle>
          </DialogHeader>
          <div>
            <Label>Resolution Note</Label>
            <Input value={resolution} onChange={e => setResolution(e.target.value)} placeholder="Enter resolution details..." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveDialog(null)}>Cancel</Button>
            <Button onClick={handleResolve} disabled={!resolution}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Total: {data?.total ?? 0}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={!data || page * 20 >= data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
