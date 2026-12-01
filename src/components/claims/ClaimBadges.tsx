// src/components/claims/ClaimBadges.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, FlaskConical } from "lucide-react";
import { Badge } from "../admin/ui";
import type { ClaimFlag, ClaimPriority, ClaimStatus } from "../../api/claimsApi";

const STATUS_TONE: Record<ClaimStatus, "blue" | "amber" | "green" | "gray"> = {
  draft: "gray",
  submitted: "blue",
  under_review: "amber",
  closed: "green",
  abandoned: "gray",
};

export const ClaimStatusBadge: React.FC<{ status: ClaimStatus }> = ({ status }) => {
  const { t } = useTranslation();
  return <Badge tone={STATUS_TONE[status] || "gray"}>{t(`claims.status_${status}`, status.replace("_", " "))}</Badge>;
};

export const ClaimPriorityBadge: React.FC<{ priority: ClaimPriority }> = ({ priority }) => {
  const { t } = useTranslation();
  if (priority === "urgent") {
    return (
      <Badge tone="red">
        <AlertTriangle className="h-3 w-3" />
        {t("claims.priority_urgent", "Urgent")}
      </Badge>
    );
  }
  if (priority === "high") return <Badge tone="orange">{t("claims.priority_high", "High")}</Badge>;
  return <Badge tone="gray">{t("claims.priority_normal", "Normal")}</Badge>;
};

export const TestBadge: React.FC = () => {
  const { t } = useTranslation();
  return (
    <Badge tone="purple" title={t("claims.testHint", "From an allowlisted number, the simulator or a test policy")}>
      <FlaskConical className="h-3 w-3" />
      {t("claims.test", "Test")}
    </Badge>
  );
};

function flagCode(flag: ClaimFlag): string {
  if (typeof flag === "string") return flag;
  return String(flag.code || flag.type || "flag");
}

export const FlagBadge: React.FC<{ flag: ClaimFlag }> = ({ flag }) => {
  const { t } = useTranslation();
  const code = flagCode(flag);
  const defaults: Record<string, string> = {
    unpaid_policy: "Policy unpaid",
    policy_expired_since: "Policy expired since",
    uncovered_claim_type: "Not on the plan",
    urgent_keywords: "Urgent words",
    documents_incomplete: "Documents missing",
  };
  return <Badge tone="amber">{t(`claims.flag_${code}`, defaults[code] || code.replace(/_/g, " "))}</Badge>;
};
