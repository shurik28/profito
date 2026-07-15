import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/tenants")({
  component: TenantsLayout,
});

function TenantsLayout() {
  return <Outlet />;
}
