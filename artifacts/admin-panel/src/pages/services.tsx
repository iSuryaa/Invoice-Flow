import React, { useState } from "react";
import { Layout } from "@/components/layout";
import { useListProviderServices, useCreateProviderService, useUpdateProviderService, useDeleteProviderService } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { getListProviderServicesQueryKey } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

export default function Services() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("30");
  const [price, setPrice] = useState("0");
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading } = useListProviderServices();

  const createService = useCreateProviderService();
  const updateService = useUpdateProviderService();
  const deleteService = useDeleteProviderService();

  const resetForm = () => {
    setName("");
    setDescription("");
    setDuration("30");
    setPrice("0");
    setIsActive(true);
    setEditingId(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    createService.mutate({ data: { 
      name, 
      description: description || null,
      durationMinutes: parseInt(duration),
      price: parseFloat(price)
    } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProviderServicesQueryKey() });
        toast({ title: "Service added" });
        setIsAddOpen(false);
        resetForm();
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  const handleEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    updateService.mutate({ serviceId: editingId, data: { 
      name, 
      description: description || null,
      durationMinutes: parseInt(duration),
      price: parseFloat(price),
      isActive
    } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProviderServicesQueryKey() });
        toast({ title: "Service updated" });
        setIsEditOpen(false);
        resetForm();
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  const openEdit = (service: any) => {
    setEditingId(service.id);
    setName(service.name);
    setDescription(service.description || "");
    setDuration(service.durationMinutes.toString());
    setPrice(service.price.toString());
    setIsActive(service.isActive);
    setIsEditOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this service?")) {
        deleteService.mutate({ serviceId: id }, {
            onSuccess: () => {
                queryClient.invalidateQueries({ queryKey: getListProviderServicesQueryKey() });
                toast({ title: "Service deleted" });
            },
            onError: (err) => {
                toast({ variant: "destructive", title: "Error", description: err.message });
            }
        })
    }
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Services</h1>
            <p className="text-muted-foreground mt-1">Manage the services you offer.</p>
          </div>
          <Dialog open={isAddOpen} onOpenChange={(open) => { setIsAddOpen(open); if(!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button>Add Service</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Service</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Input value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                    <Label>Duration (mins)</Label>
                    <Input type="number" min="1" value={duration} onChange={(e) => setDuration(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                    <Label>Price ($)</Label>
                    <Input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
                    </div>
                </div>
                <Button type="submit" className="w-full" disabled={createService.isPending}>
                  {createService.isPending ? "Adding..." : "Add Service"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={isEditOpen} onOpenChange={(open) => { setIsEditOpen(open); if(!open) resetForm(); }}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Service</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleEdit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Input value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                    <Label>Duration (mins)</Label>
                    <Input type="number" min="1" value={duration} onChange={(e) => setDuration(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                    <Label>Price ($)</Label>
                    <Input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
                    </div>
                </div>
                <div className="flex items-center space-x-2">
                    <Switch id="is-active" checked={isActive} onCheckedChange={setIsActive} />
                    <Label htmlFor="is-active">Active</Label>
                </div>
                <Button type="submit" className="w-full" disabled={updateService.isPending}>
                  {updateService.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardContent className="pt-6">
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">Loading services...</div>
            ) : data && data.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>
                        <div className="font-medium">{s.name}</div>
                        <div className="text-xs text-muted-foreground truncate max-w-[200px]">{s.description}</div>
                      </TableCell>
                      <TableCell>{s.durationMinutes} mins</TableCell>
                      <TableCell>${s.price}</TableCell>
                      <TableCell>
                        {s.isActive ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Active</span>
                        ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200">Inactive</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button size="sm" variant="outline" onClick={() => openEdit(s)}>Edit</Button>
                        <Button size="sm" variant="destructive" onClick={() => handleDelete(s.id)} disabled={deleteService.isPending}>Delete</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-8 text-center text-muted-foreground">No services found. Add one to get started.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
