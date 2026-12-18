import { createFileRoute, redirect } from "@tanstack/react-router";

// Open registration is closed: accounts are created by invitation only.
// The route stays registered so old links land on the sign-in page.
export const Route = createFileRoute("/signup")({
  beforeLoad: () => {
    throw redirect({ to: "/login" });
  },
});
