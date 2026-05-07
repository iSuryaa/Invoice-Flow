import { useRoute } from "wouter";
import { useGetSuperProvider, useUpdateSuperProvider } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, CheckCircle, Ban } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  pending: "bg-yellow-100 text-yellow-800",
  suspended: "bg-red-100 text-red-800",
  rejected: "bg-gray-100 text-gray-800",
};

export default function ProviderDetail() {
  const [, params] = useRoute("/providers/:id");
  const providerId = Number(params?.id);
  const { toast } = useToast();
  const [feeOverride, setFeeOverride] = useState("");
  const [compensationSplit, setCompensationSplit] = useState("");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: provider, isLoading, refetch } = useGetSuperProvider(providerId, { query: { enabled: !!providerId } as any });
  const updateMutation = useUpdateSuperProvider();

  function handleStatus(status: "active" | "suspended" | "rejected") {
    updateMutation.mutate({ providerId, data: { status } }, {
      onSuccess: () => { toast({ title: `Provider ${status}` }); refetch(); },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  function handleSaveConfig() {
    const data: Record<string, any> = {};
    if (feeOverride) data.platformFeeOverride = Number(feeOverride);
    if (compensationSplit) data.noShowCompensationSplit = Number(compensationSplit);
    updateMutation.mutate({ providerId, data }, {
      onSuccess: () => { toast({ title: "Config saved" }); refetch(); },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  if (isLoading) return <div className="p-8">Loading...</div>;
  if (!provider) return <div className="p-8">Provider not found</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/providers"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-1" />Back</Button></Link>
        <div>
          <h1 className="text-2xl font-bold">{provider.businessName}</h1>
          <p className="text-muted-foreground text-sm">{provider.category} &bull; {provider.city}</p>
        </div>
        <Badge className={statusColors[provider.status]}>{provider.status}</Badge>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Total Bookings</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{provider.totalBookings}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Total Revenue</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">₹{provider.totalRevenue?.toFixed(0)}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Compensation Owed</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-orange-600">₹{provider.compensationOwed?.toFixed(0)}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Comp. Split</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{(provider.noShowCompensationSplit * 100).toFixed(0)}%</div></CardContent></Card>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Contact Info</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Address:</span> {provider.address}</p>
            <p><span className="text-muted-foreground">Phone:</span> {provider.contactPhone}</p>
            <p><span className="text-muted-foreground">Email:</span> {provider.contactEmail}</p>
            <p><span className="text-muted-foreground">Joined:</span> {provider.createdAt ? new Date(provider.createdAt).toLocaleDateString() : "—"}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Fee Configuration</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Platform Fee Override (₹)</Label>
              <Input placeholder={provider.platformFeeOverride?.toString() ?? "Default"} value={feeOverride} onChange={e => setFeeOverride(e.target.value)} />
            </div>
            <div>
              <Label>No-Show Compensation Split (0-1)</Label>
              <Input placeholder={provider.noShowCompensationSplit?.toString() ?? "0.5"} value={compensationSplit} onChange={e => setCompensationSplit(e.target.value)} />
            </div>
            <Button onClick={handleSaveConfig} size="sm">Save Config</Button>
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2">
        {provider.status === "pending" && <>
          <Button onClick={() => handleStatus("active")}><CheckCircle className="h-4 w-4 mr-1" />Approve</Button>
          <Button variant="destructive" onClick={() => handleStatus("rejected")}>Reject</Button>
        </>}
        {provider.status === "active" && <Button variant="destructive" onClick={() => handleStatus("suspended")}><Ban className="h-4 w-4 mr-1" />Suspend</Button>}
        {provider.status === "suspended" && <Button onClick={() => handleStatus("active")}><CheckCircle className="h-4 w-4 mr-1" />Reactivate</Button>}
      </div>
    </div>
  );
}
