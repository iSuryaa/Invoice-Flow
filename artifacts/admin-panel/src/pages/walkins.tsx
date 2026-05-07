import React, { useState } from "react";
import { Layout } from "@/components/layout";
import { useListProviderWalkins, useCreateProviderWalkin, useUpdateProviderWalkin, useListProviderServices } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { getListProviderWalkinsQueryKey } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export default function Walkins() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [date, setDate] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);

  // Form state
  const [serviceId, setServiceId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [startTime, setStartTime] = useState("");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, isLoading } = useListProviderWalkins({
    date: date || undefined,
  }, { query: { refetchInterval: 15000 } as any });

  const { data: services } = useListProviderServices();

  const createWalkin = useCreateProviderWalkin();
  const updateWalkin = useUpdateProviderWalkin();

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceId || !startTime) {
      toast({ variant: "destructive", title: "Validation Error", description: "Service and start time are required." });
      return;
    }
    
    // Combine current date with time if start time is just time, else use start time if datetime-local
    let finalTime = startTime;
    if (startTime.length <= 5) {
        const today = new Date().toISOString().split('T')[0];
        finalTime = `${today}T${startTime}:00`;
    }

    createWalkin.mutate({ data: { 
      serviceId: parseInt(serviceId), 
      customerName: customerName || null,
      startTime: new Date(finalTime).toISOString() 
    } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProviderWalkinsQueryKey() });
        toast({ title: "Walk-in added" });
        setIsAddOpen(false);
        setServiceId("");
        setCustomerName("");
        setStartTime("");
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  const handleUpdateStatus = (id: number, status: 'completed' | 'cancelled') => {
    updateWalkin.mutate({ walkinId: id, data: { status } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProviderWalkinsQueryKey() });
        toast({ title: `Walk-in marked as ${status}` });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Walk-ins</h1>
            <p className="text-muted-foreground mt-1">Manage real-time walk-in customers.</p>
          </div>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button>Add Walk-in</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Walk-in</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="space-y-2">
                  <Label>Service</Label>
                  <Select value={serviceId} onValueChange={setServiceId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a service" />
                    </SelectTrigger>
                    <SelectContent>
                      {services?.map(s => (
                        <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Customer Name (Optional)</Label>
                  <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="e.g. John Doe" />
                </div>
                <div className="space-y-2">
                  <Label>Start Time</Label>
                  <Input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full" disabled={createWalkin.isPending}>
                  {createWalkin.isPending ? "Adding..." : "Add Walk-in"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row gap-4">
              <Input 
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="max-w-xs"
              />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">Loading walk-ins...</div>
            ) : data && data.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell className="font-medium">{w.customerName || "Anonymous"}</TableCell>
                      <TableCell>{w.serviceName}</TableCell>
                      <TableCell>
                        {new Date(w.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - 
                        {new Date(w.estimatedEndTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                      </TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                          ${w.status === 'in_progress' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' : 
                            w.status === 'completed' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 
                            'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'}`}>
                          {w.status.replace('_', ' ')}
                        </span>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        {w.status === 'in_progress' && (
                          <>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => handleUpdateStatus(w.id, 'cancelled')}
                              disabled={updateWalkin.isPending}
                            >
                              Cancel
                            </Button>
                            <Button 
                              size="sm" 
                              onClick={() => handleUpdateStatus(w.id, 'completed')}
                              disabled={updateWalkin.isPending}
                            >
                              Complete
                            </Button>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-8 text-center text-muted-foreground">No walk-ins found for this date.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
