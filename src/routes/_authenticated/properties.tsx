import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/properties")({
  component: PropertiesLayout,
});

function PropertiesLayout() {
  return <Outlet />;
}
