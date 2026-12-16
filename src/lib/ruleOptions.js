// Options shared by the rule builder form and the rule engine.
export const ACCOUNT_FIELDS = {
  stage: { label: "Rollout stage", values: ["Kickoff", "Workspace setup", "SSO and governance", "First app live", "Team rollout", "Live"] },
  plan_health: { label: "Rollout health", values: ["On track", "At risk", "Off track"] },
  deal_stage: { label: "Deal stage", values: null }, // the HubSpot pipeline's stage labels
};
export const TASK_STATUSES = ["Not started", "Working on it", "Stuck", "Done"];
export const TRIGGER_OPTIONS = [
  ["account_field", "An account field changes"],
  ["account_flagged", "An account is flagged as needing attention"],
  ["account_created", "A new account is created"],
  ["task_status", "A task's status changes"],
  ["task_overdue", "A task becomes overdue"],
];
export const ROLE_OPTIONS = [["csm", "CSM"], ["ae", "AE"], ["se", "SE"]];
