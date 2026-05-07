import React, { useState } from "react";
import { Layout } from "@/components/layout";
import { useGetProviderAvailability, useBlockProviderSlots, useUnblockProviderSlot, useListProviderResources } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { getGetProviderAvailabilityQueryKey } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function Availability() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // By default, show next 7 days
  const today = new Date();
  const nextWeek = new Date(today);
  nextWeek.setDate(today.getDate() + 7);
  
  const [from, setFrom] = useState(today.toISOString().split('T')[0]);
  const [to, setTo] = useState(nextWeek.toISOString().split('T')[0]);

  const [isBlockOpen, setIsBlockOpen] = useState(false);
  const [blockDate, setBlockDate] = useState("");
  const [blockStartTime, setBlockStartTime] = useState("");
  const [blockEndTime, setBlockEndTime] = useState("");
  const [blockReason, setBlockReason] = useState("");
  const [isFullDay, setIsFullDay] = useState(true);
  const [resourceId, setResourceId] = useState<string>("all");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, isLoading } = useGetProviderAvailability({ from, to }, { query: { enabled: !!from && !!to } as any });

  const { data: resources } = useListProviderResources();

  const blockSlot = useBlockProviderSlots();
  const unblockSlot = useUnblockProviderSlot();

  const handleBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockDate) return;

    blockSlot.mutate({ data: {
      date: blockDate,
      startTime: isFullDay ? null : blockStartTime || null,
      endTime: isFullDay ? null : blockEndTime || null,
      reason: blockReason || null,
      isFullDay,
      resourceId: resourceId !== "all" ? parseInt(resourceId) : null
    }}, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProviderAvailabilityQueryKey({ from, to }) });
        toast({ title: "Slot(s) blocked successfully" });
        setIsBlockOpen(false);
        setBlockDate("");
        setBlockStartTime("");
        setBlockEndTime("");
        setBlockReason("");
        setIsFullDay(true);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  const handleUnblock = (id: number) => {
    unblockSlot.mutate({ blockId: id }, {
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getGetProviderAvailabilityQueryKey({ from, to }) });
            toast({ title: "Slot unblocked" });
        },
        onError: (err) => {
            toast({ variant: "destructive", title: "Error", description: err.message });
        }
    })
  }

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Availability</h1>
            <p className="text-muted-foreground mt-1">Manage your schedule and block time off.</p>
          </div>
          <Dialog open={isBlockOpen} onOpenChange={setIsBlockOpen}>
            <DialogTrigger asChild>
              <Button>Block Time</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Block Time Off</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleBlock} className="space-y-4">
                <div className="space-y-2">
                    <Label>Resource (Optional)</Label>
                    <Select value={resourceId} onValueChange={setResourceId}>
                        <SelectTrigger>
                            <SelectValue placeholder="All Resources" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Resources</SelectItem>
                            {resources?.map(r => (
                                <SelectItem key={r.id} value={r.id.toString()}>{r.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                  <Label>Date</Label>
                  <Input type="date" value={blockDate} onChange={(e) => setBlockDate(e.target.value)} required />
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox id="full-day" checked={isFullDay} onCheckedChange={(c) => setIsFullDay(c as boolean)} />
                  <Label htmlFor="full-day">Full Day</Label>
                </div>
                {!isFullDay && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Start Time</Label>
                      <Input type="time" value={blockStartTime} onChange={(e) => setBlockStartTime(e.target.value)} required={!isFullDay} />
                    </div>
                    <div className="space-y-2">
                      <Label>End Time</Label>
                      <Input type="time" value={blockEndTime} onChange={(e) => setBlockEndTime(e.target.value)} required={!isFullDay} />
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Reason</Label>
                  <Input value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="e.g. Maintenance, Holiday" />
                </div>
                <Button type="submit" className="w-full" disabled={blockSlot.isPending}>
                  {blockSlot.isPending ? "Blocking..." : "Block Time"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row gap-4 items-center">
              <div className="flex items-center gap-2">
                <Label>From:</Label>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
              </div>
              <div className="flex items-center gap-2">
                <Label>To:</Label>
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">Loading availability...</div>
            ) : data && data.dates && data.dates.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-center">Total Slots</TableHead>
                    <TableHead className="text-center">Booked</TableHead>
                    <TableHead className="text-center">Walk-ins</TableHead>
                    <TableHead className="text-center">Blocked</TableHead>
                    <TableHead className="text-center">Available</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.dates.map((day) => (
                    <TableRow key={day.date}>
                      <TableCell className="font-medium">{new Date(day.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</TableCell>
                      <TableCell className="text-center">{day.totalSlots}</TableCell>
                      <TableCell className="text-center text-blue-600 font-semibold">{day.bookedSlots}</TableCell>
                      <TableCell className="text-center text-orange-600">{day.walkInSlots}</TableCell>
                      <TableCell className="text-center text-red-600">{day.blockedSlots}</TableCell>
                      <TableCell className="text-center text-green-600 font-bold">{day.availableSlots}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-8 text-center text-muted-foreground">No availability data found for this range.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
