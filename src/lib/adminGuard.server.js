import { setResponseStatus } from "@tanstack/react-start/server";

export function assertAdmin(user) {
  if (user.role !== "admin") {
    setResponseStatus(403);
    throw Object.assign(new Error("Admins only"), { status: 403 });
  }
}