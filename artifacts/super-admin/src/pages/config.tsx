import { useGetSystemConfig, useUpdateSystemConfig } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";

export default function Config() {
  const { data: config, isLoading, refetch } = useGetSystemConfig();
  const updateMutation = useUpdateSystemConfig();
  const { toast } = useToast();

  const [form, setForm] = useState<Record<string, any>>({});

  useEffect(() => {
    if (config) setForm({ ...config });
  }, [config]);

  function set(key: string, value: any) {
    setForm(f => ({ ...f, [key]: value }));
  }

  function handleSave() {
    updateMutation.mutate({ data: form as any }, {
      onSuccess: () => { toast({ title: "Config saved" }); refetch(); },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  }

  if (isLoading || !config) return <div className="p-8">Loading...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">System Configuration</h1>
        <p className="text-muted-foreground text-sm">Platform-wide rules and operational parameters</p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">No-Show & Strike Rules</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Grace Period (minutes)</Label>
              <Input type="number" value={form.defaultGracePeriodMinutes ?? ""} onChange={e => set("defaultGracePeriodMinutes", Number(e.target.value))} />
            </div>
            <div>
              <Label>Strike Threshold (no-shows before suspension)</Label>
              <Input type="number" value={form.noShowStrikeThreshold ?? ""} onChange={e => set("noShowStrikeThreshold", Number(e.target.value))} />
            </div>
            <div>
              <Label>Strike Window (days)</Label>
              <Input type="number" value={form.noShowStrikeWindowDays ?? ""} onChange={e => set("noShowStrikeWindowDays", Number(e.target.value))} />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={!!form.suspensionOnStrikesEnabled} onCheckedChange={v => set("suspensionOnStrikesEnabled", v)} />
              <Label>Auto-suspend on strike threshold</Label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Refund & Compensation</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Refund % if cancelled 24h+ before</Label>
              <Input type="number" value={form.defaultRefundPercentage24h ?? ""} onChange={e => set("defaultRefundPercentage24h", Number(e.target.value))} />
            </div>
            <div>
              <Label>Refund % if cancelled 1-24h before</Label>
              <Input type="number" value={form.defaultRefundPercentage1to24h ?? ""} onChange={e => set("defaultRefundPercentage1to24h", Number(e.target.value))} />
            </div>
            <div>
              <Label>Default Compensation Split (provider %)</Label>
              <Input type="number" step="0.01" value={form.defaultCompensationSplit ?? ""} onChange={e => set("defaultCompensationSplit", Number(e.target.value))} />
            </div>
            <div>
              <Label>Refund Method</Label>
              <Select value={form.refundMethod ?? "reverse_transaction"} onValueChange={v => set("refundMethod", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="reverse_transaction">Reverse Transaction</SelectItem>
                  <SelectItem value="wallet_credit">Wallet Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Reminders & Disputes</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Switch checked={!!form.reminderEnabled} onCheckedChange={v => set("reminderEnabled", v)} />
              <Label>Enable booking reminders</Label>
            </div>
            <div>
              <Label>Reminder lead time (minutes)</Label>
              <Input type="number" value={form.reminderLeadTimeMinutes ?? ""} onChange={e => set("reminderLeadTimeMinutes", Number(e.target.value))} />
            </div>
            <div>
              <Label>Dispute window (hours after booking)</Label>
              <Input type="number" value={form.disputeWindowHours ?? ""} onChange={e => set("disputeWindowHours", Number(e.target.value))} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Platform Guarantee</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Switch checked={!!form.platformGuaranteeEnabled} onCheckedChange={v => set("platformGuaranteeEnabled", v)} />
              <Label>Enable platform guarantee</Label>
            </div>
            <div>
              <Label>Guarantee wait time (minutes late)</Label>
              <Input type="number" value={form.platformGuaranteeWaitMinutes ?? ""} onChange={e => set("platformGuaranteeWaitMinutes", Number(e.target.value))} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Button onClick={handleSave} disabled={updateMutation.isPending}>
        {updateMutation.isPending ? "Saving..." : "Save Configuration"}
      </Button>
    </div>
  );
}
