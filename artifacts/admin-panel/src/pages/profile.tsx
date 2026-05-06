import React, { useEffect, useState } from "react";
import { Layout } from "@/components/layout";
import { useGetProviderProfile, useUpdateProviderProfile } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getGetProviderProfileQueryKey } from "@workspace/api-client-react";

export default function Profile() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data, isLoading } = useGetProviderProfile();
  const updateProfile = useUpdateProviderProfile();

  const [businessName, setBusinessName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (data) {
      setBusinessName(data.businessName || "");
      setAddress(data.address || "");
      setCity(data.city || "");
      setContactPhone(data.contactPhone || "");
      setContactEmail(data.contactEmail || "");
      setDescription(data.description || "");
    }
  }, [data]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile.mutate({ data: {
      businessName,
      address,
      city,
      contactPhone,
      contactEmail,
      description
    }}, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProviderProfileQueryKey() });
        toast({ title: "Profile updated successfully" });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error", description: err.message });
      }
    });
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6 max-w-4xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Business Profile</h1>
          <p className="text-muted-foreground mt-1">Update your public business information.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Profile Details</CardTitle>
            <CardDescription>This information will be displayed to customers.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-4 text-muted-foreground">Loading profile...</div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Business Name</Label>
                    <Input value={businessName} onChange={e => setBusinessName(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label>City</Label>
                    <Input value={city} onChange={e => setCity(e.target.value)} required />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label>Address</Label>
                  <Input value={address} onChange={e => setAddress(e.target.value)} required />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Contact Email</Label>
                    <Input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label>Contact Phone</Label>
                    <Input value={contactPhone} onChange={e => setContactPhone(e.target.value)} required />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea 
                    value={description} 
                    onChange={e => setDescription(e.target.value)} 
                    rows={4}
                    placeholder="Tell customers about your business..."
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={updateProfile.isPending}>
                    {updateProfile.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
