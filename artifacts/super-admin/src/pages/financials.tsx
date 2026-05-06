import { useState } from "react";
import { useGetSuperFinancialSummary, useListSuperTransactions, useListPlatformFees, useUpdatePlatformFee } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { DollarSign, TrendingDown, TrendingUp, CreditCard } from "lucide-react";

const txnTypeColors: Record<string, string> = {
  platform_fee: "bg-blue-100 text-blue-800",
  refund: "bg-red-100 text-red-800",
  compensation: "bg-orange-100 text-orange-800",
};

export default function Financials() {
  const [txnType, setTxnType] = useState("all");
  const [page, setPage] = useState(1);
  const [newFeeCategory, setNewFeeCategory] = useState("");
  const [newFeeAmount, setNewFeeAmount] = useState("");
  const { toast } = useToast();

  const { data: summary } = useGetSuperFinancialSummary();
  const { data: txns, isLoading: txnLoading } = useListSuperTransactions({
    type: (txnType !== "all" ? txnType : undefined) as any,
    page, limit: 20,
  });
  const { data: fees, refetch: refetchFees } = useListPlatformFees();
  const updateFeeMutation = useUpdatePlatformFee();

  function handleUpdateFee() {
    if (!newFeeAmount) return;
    updateFeeMutation.mutate({
      data: { category: newFeeCategory || null, feeAmount: Number(newFeeAmount) },
    }, {
      onSuccess: () => { toast({ title: "Fee updated" }); refetchFees(); setNewFeeCategory(""); setNewFeeAmount(""); },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Financials</h1>
        <p className="text-muted-foreground text-sm">Revenue, refunds, and platform fee configuration</p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">₹{summary?.totalRevenue?.toFixed(0)}</div><p className="text-xs text-muted-foreground">₹{summary?.revenueThisMonth?.toFixed(0)} this month</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Total Refunds</CardTitle>
            <TrendingDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">₹{summary?.totalRefunds?.toFixed(0)}</div><p className="text-xs text-muted-foreground">₹{summary?.refundsThisMonth?.toFixed(0)} this month</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Compensation Paid</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">₹{summary?.totalCompensationPaid?.toFixed(0)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Net Revenue</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">₹{summary?.netRevenue?.toFixed(0)}</div></CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Transactions</h2>
            <Select value={txnType} onValueChange={v => { setTxnType(v); setPage(1); }}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="platform_fee">Platform Fee</SelectItem>
                <SelectItem value="refund">Refund</SelectItem>
                <SelectItem value="compensation">Compensation</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {txnLoading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Loading...</TableCell></TableRow>
                ) : (txns as any)?.data?.map((t: any) => (
                  <TableRow key={t.id}>
                    <TableCell><Badge className={txnTypeColors[t.type]}>{t.type.replace("_", " ")}</Badge></TableCell>
                    <TableCell>{t.userName ?? "—"}</TableCell>
                    <TableCell>{t.providerName ?? "—"}</TableCell>
                    <TableCell className="text-right font-mono">₹{t.amount}</TableCell>
                    <TableCell className="text-sm">{new Date(t.createdAt).toLocaleDateString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={!txns || page * 20 >= (txns as any).total} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="font-semibold">Platform Fee Config</h2>
          <div className="border rounded-lg p-3 space-y-2">
            {fees?.map(f => (
              <div key={f.id} className="flex items-center justify-between text-sm">
                <span>{f.isDefault ? "Default" : (f.category ?? `Provider #${f.providerId}`)}</span>
                <span className="font-mono font-medium">₹{f.feeAmount}</span>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <Label>Category (blank = default)</Label>
            <Input placeholder="e.g. Salon" value={newFeeCategory} onChange={e => setNewFeeCategory(e.target.value)} />
            <Label>New Fee Amount (₹)</Label>
            <Input placeholder="50" value={newFeeAmount} onChange={e => setNewFeeAmount(e.target.value)} />
            <Button size="sm" className="w-full" onClick={handleUpdateFee}>Update Fee</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
