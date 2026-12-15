import { createFileRoute, redirect } from "@tanstack/react-router";

// The app is private and Okta-only: no self-registration. Anyone landing here goes to sign-in.
export const Route = createFileRoute("/register")({
  beforeLoad: () => {
    throw redirect({ to: "/login" });
  },
});