import React, { useState } from "react";
import { Layout } from "@/components/layout";
import { useListProviderResources, useCreateProviderResource, useUpdateProviderResource, useDeleteProviderResource, useListProviderServices } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { getListProviderResourcesQueryKey } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

export default function Resources() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [type, setType] = useState("staff");
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading } = useListProviderResources();
  const { data: services } = useListProviderServices();

  const createResource = useCreateProviderResource();
  const updateResource = useUpdateProviderResource();
  const deleteResource = useDeleteProviderResource();

  const resetForm = () => {
    setName("");
    setType("staff");
    setIsActive(true);
    setEditingId(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    createResource.mutate({ data: { 
      name, 
      type,
      assignedServiceIds: [] // Simple version for now
    } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProviderResourcesQueryKey() });
        toast({ title: "Resource added" });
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
    updateResource.mutate({ resourceId: editingId, data: { 
      name, 
      type,
      isActive,
      assignedServiceIds: []
    } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProviderResourcesQueryKey() });
        toast({ title: "Resource updated" });
        setIsEditOpen(false);
        resetForm();
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  const openEdit = (resource: any) => {
    setEditingId(resource.id);
    setName(resource.name);
    setType(resource.type);
    setIsActive(resource.isActive);
    setIsEditOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this resource?")) {
        deleteResource.mutate({ resourceId: id }, {
            onSuccess: () => {
                queryClient.invalidateQueries({ queryKey: getListProviderResourcesQueryKey() });
                toast({ title: "Resource deleted" });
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
            <h1 className="text-3xl font-bold tracking-tight">Resources</h1>
            <p className="text-muted-foreground mt-1">Manage staff, rooms, or equipment.</p>
          </div>
          <Dialog open={isAddOpen} onOpenChange={(open) => { setIsAddOpen(open); if(!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button>Add Resource</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Resource</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. John Smith or Room 1" required />
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Input value={type} onChange={(e) => setType(e.target.value)} placeholder="e.g. staff, room, chair" required />
                </div>
                <Button type="submit" className="w-full" disabled={createResource.isPending}>
                  {createResource.isPending ? "Adding..." : "Add Resource"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={isEditOpen} onOpenChange={(open) => { setIsEditOpen(open); if(!open) resetForm(); }}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Resource</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleEdit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Input value={type} onChange={(e) => setType(e.target.value)} required />
                </div>
                <div className="flex items-center space-x-2">
                    <Switch id="is-active-res" checked={isActive} onCheckedChange={setIsActive} />
                    <Label htmlFor="is-active-res">Active</Label>
                </div>
                <Button type="submit" className="w-full" disabled={updateResource.isPending}>
                  {updateResource.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardContent className="pt-6">
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">Loading resources...</div>
            ) : data && data.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell className="capitalize">{r.type}</TableCell>
                      <TableCell>
                        {r.isActive ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Active</span>
                        ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200">Inactive</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button size="sm" variant="outline" onClick={() => openEdit(r)}>Edit</Button>
                        <Button size="sm" variant="destructive" onClick={() => handleDelete(r.id)} disabled={deleteResource.isPending}>Delete</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-8 text-center text-muted-foreground">No resources found.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
