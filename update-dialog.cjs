const fs = require('fs');
let content = fs.readFileSync('src/features/tenants/components/TenantFormDialog.tsx', 'utf-8');

const oldFormStart = content.indexOf('<div className="grid gap-4 py-4">');
const oldFormEnd = content.indexOf('</DialogContent>');

if (oldFormStart === -1 || oldFormEnd === -1) {
  console.error('Could not find form boundaries');
  process.exit(1);
}

const newForm = `
        <Tabs value={activeTab} onValueChange={setActiveTab as any} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="general">General Info</TabsTrigger>
            <TabsTrigger value="additional">Additional Info</TabsTrigger>
          </TabsList>
          
          <TabsContent value="general" className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="john@example.com"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 234 567 890"
                />
              </div>
            </div>
            
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Property</Label>
                <Select
                  value={propertyId || "none"}
                  onValueChange={(val) => {
                    const newId = val === "none" ? "" : val;
                    setPropertyId(newId);
                    const stat = properties.find((x) => x.property.id === newId);
                    if (stat) {
                      setRentAmount(stat.property.estimated_monthly_rent?.toString() ?? "");
                      if (!leaseStart && stat.property.rental_start_date) {
                        setLeaseStart(stat.property.rental_start_date);
                      }
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Assign to property..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {properties.map((p) => (
                      <SelectItem key={p.property.id} value={p.property.id}>
                        {p.property.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {propertyId && (
                <div className="grid gap-2">
                  <Label htmlFor="rentAmount">Rent Amount</Label>
                  <Input
                    id="rentAmount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={rentAmount}
                    onChange={(e) => setRentAmount(e.target.value)}
                    placeholder="e.g. 1500"
                  />
                </div>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="leaseStart">{t("tenants.leaseStart" as any)}</Label>
                <Input
                  id="leaseStart"
                  type="date"
                  value={leaseStart}
                  onChange={(e) => setLeaseStart(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="leaseEnd">{t("tenants.leaseEnd" as any)}</Label>
                <Input
                  id="leaseEnd"
                  type="date"
                  value={leaseEnd}
                  onChange={(e) => setLeaseEnd(e.target.value)}
                />
              </div>
            </div>
            
            <div className="grid gap-2">
              <Label>Tenancy Duration</Label>
              <Select onValueChange={(val) => {
                const base = leaseStart ? new Date(leaseStart) : new Date();
                if (val === "6m") setLeaseEnd(format(addMonths(base, 6), "yyyy-MM-dd"));
                if (val === "1y") setLeaseEnd(format(addYears(base, 1), "yyyy-MM-dd"));
                if (val === "2y") setLeaseEnd(format(addYears(base, 2), "yyyy-MM-dd"));
                if (val === "3y") setLeaseEnd(format(addYears(base, 3), "yyyy-MM-dd"));
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Quick select duration..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6m">6 months</SelectItem>
                  <SelectItem value="1y">1 year</SelectItem>
                  <SelectItem value="2y">2 years</SelectItem>
                  <SelectItem value="3y">3 years</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </TabsContent>

          <TabsContent value="additional" className="grid gap-4 py-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="securityDeposit">Security Deposit</Label>
                <Input
                  id="securityDeposit"
                  type="number"
                  min="0"
                  step="0.01"
                  value={securityDeposit}
                  onChange={(e) => setSecurityDeposit(e.target.value)}
                  placeholder="e.g. 1500"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="paymentDate">Payment Date (Day of Month)</Label>
                <Input
                  id="paymentDate"
                  type="number"
                  min="1"
                  max="31"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  placeholder="e.g. 1"
                />
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="paymentMethod">Payment Method</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select method..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank">Bank Transfer</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="otherPayments">Other Payments</Label>
                <Input
                  id="otherPayments"
                  value={otherPayments}
                  onChange={(e) => setOtherPayments(e.target.value)}
                  placeholder="e.g. Utilities, Parking"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any additional information..."
                rows={2}
              />
            </div>

            <div className="grid gap-2">
              <Label>Documents</Label>
              <div className="flex flex-col gap-2">
                {documents.map((doc, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-sm bg-muted/30"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <Paperclip className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{doc.name}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={(e) => {
                        e.preventDefault();
                        setDocuments((prev) => prev.filter((_, idx) => idx !== i));
                      }}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                ))}
                
                <div className="relative">
                  <Input
                    type="file"
                    disabled={isUploadingDoc}
                    className="absolute inset-0 opacity-0 cursor-pointer z-10 w-full h-full"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setIsUploadingDoc(true);
                      try {
                        const path = await uploadDocument(file);
                        setDocuments((prev) => [...prev, { name: file.name, path }]);
                        toast.success("Document uploaded");
                      } catch (err: any) {
                        toast.error(err.message || "Failed to upload");
                      } finally {
                        setIsUploadingDoc(false);
                      }
                    }}
                  />
                  <div className="flex items-center justify-center gap-2 border-2 border-dashed rounded-md p-4 text-muted-foreground hover:bg-muted/50 transition-colors">
                    {isUploadingDoc ? (
                      <span className="animate-pulse">Uploading...</span>
                    ) : (
                      <>
                        <Upload className="size-4" />
                        <span className="text-sm">Click or drag file to upload</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex items-center justify-between border-t pt-4 mt-2">
          <div className="flex items-center gap-2">
            {tenant && (
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive hover:bg-destructive/10"
                onClick={(e) => {
                  e.preventDefault();
                  setShowDeleteConfirm(true);
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={(e) => {
              e.preventDefault();
              setOpen(false);
            }}>
              Cancel
            </Button>
            <Button onClick={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Saving..." : "Save Tenant"}
            </Button>
          </div>
        </div>
      `;

content = content.substring(0, oldFormStart) + newForm + '\n      </DialogContent>';
fs.writeFileSync('src/features/tenants/components/TenantFormDialog.tsx', content);
