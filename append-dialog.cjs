const fs = require('fs');
let content = fs.readFileSync('src/features/tenants/components/TenantFormDialog.tsx', 'utf-8');

const toAppend = `
      {/* Delete/Archive Confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("tenants.archiveConfirm" as any)}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("tenants.archiveDesc" as any)}
            </AlertDialogDescription>
            <div className="mt-4 grid gap-2 text-left">
              <Label htmlFor="archiveDate">{t("tenants.archiveDateLabel" as any)}</Label>
              <Input
                id="archiveDate"
                type="date"
                value={archiveDate}
                onChange={(e) => setArchiveDate(e.target.value)}
              />
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:justify-between">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending || archiveMutation.isPending}
              >
                {t("tenants.deleteAction" as any)}
              </Button>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  archiveMutation.mutate();
                }}
                disabled={deleteMutation.isPending || archiveMutation.isPending}
              >
                {t("tenants.archiveAction" as any)}
              </AlertDialogAction>
            </div>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
`;

content = content.trim() + '\n' + toAppend;
fs.writeFileSync('src/features/tenants/components/TenantFormDialog.tsx', content);
