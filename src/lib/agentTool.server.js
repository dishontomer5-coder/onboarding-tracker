// Runs one assistant tool as the chatting user: validates the input, calls the same action the app uses,
// and returns a compact { success, ... } result. Errors become short generic messages.
export async function runAgentTool({ request, context }, schema, action, notFound = "I cannot find that account") {
  const input = request.method === "GET"
    ? Object.fromEntries(new URL(request.url).searchParams)
    : await request.json().catch(() => ({}));
  const parsed = schema.safeParse(input);
  if (!parsed.success) return Response.json({ success: false, error: "Some details are missing or invalid." });
  try {
    const res = await action(context.getBase44(), parsed.data);
    if (res?.error) return Response.json({ success: false, error: res.error });
    const { ok, ...rest } = res ?? {};
    return Response.json({ success: true, ...rest });
  } catch (error) {
    const messages = { 401: "Please sign in again.", 403: "You don't have permission to make that change.", 404: notFound };
    const message = messages[error?.status] ?? (error?.status === 400 ? error.message : null);
    if (message) return Response.json({ success: false, error: message });
    throw error;
  }
}