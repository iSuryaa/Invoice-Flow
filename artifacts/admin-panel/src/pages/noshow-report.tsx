import React from "react";
import { Layout } from "@/components/layout";
import { useGetProviderNoShowReport } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function NoShowReport() {
  const { data, isLoading } = useGetProviderNoShowReport();

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">No-Show Report</h1>
          <p className="text-muted-foreground mt-1">Review missed appointments and compensation earned.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total No-Shows</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data?.totalNoShows || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Compensation</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${data?.totalCompensationEarned?.toFixed(2) || "0.00"}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent No-Show Entries</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">Loading report...</div>
            ) : data && data.entries && data.entries.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Compensation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.entries.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>{new Date(entry.slotTime).toLocaleDateString()}</TableCell>
                      <TableCell>{entry.userName}</TableCell>
                      <TableCell>{entry.serviceName}</TableCell>
                      <TableCell className="capitalize">{entry.noShowType || "Unknown"}</TableCell>
                      <TableCell className="text-right">${entry.compensationAmount?.toFixed(2) || "0.00"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-8 text-center text-muted-foreground">No records found.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
