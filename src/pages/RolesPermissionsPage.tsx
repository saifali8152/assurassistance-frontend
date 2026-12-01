// src/pages/RolesPermissionsPage.tsx
//
// Milestone 5, Day 9 (D12) — roles & permissions, for the main admin only.
//
// The four existing roles keep working exactly as before; the permissions
// here gate only the new features. Built-in roles follow each user's main
// role. A custom role (such as the ready-made "Claims handler") is added on
// top of it, per user. The administrator role always has everything.
//
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { Check, Loader2, Lock, Pencil, Plus, ShieldCheck } from "lucide-react";
import {
  assignUserRoleApi,
  createRoleApi,
  getPermissionCatalogueApi,
  listAuditApi,
  listRolesApi,
  listStaffUsersApi,
  updateRoleApi,
  type AccessRole,
  type AuditEntry,
  type PermissionCode,
  type PermissionInfo,
  type StaffUser,
} from "../api/accessApi";
import { usePermissions } from "../context/PermissionsContext";
import { Badge, Card, Field, Modal, PageHeader } from "../components/admin/ui";
import { apiError, apiFieldErrors, btnPrimary, btnSecondary, formatDateTime, inputCls, inputBase } from "../components/admin/uiHelpers";

type Tab = "roles" | "users" | "audit";
type RoleDraft = { id: number | null; name: string; description: string; permissions: PermissionCode[]; active: boolean };

const RolesPermissionsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "fr";
  const { refresh: refreshMine } = usePermissions();
  const [tab, setTab] = useState<Tab>("roles");
  const [catalogue, setCatalogue] = useState<PermissionInfo[]>([]);
  const [roles, setRoles] = useState<AccessRole[]>([]);
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [auditFilter, setAuditFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<RoleDraft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState<number | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const [c, r, u] = await Promise.all([getPermissionCatalogueApi(), listRolesApi(), listStaffUsersApi()]);
      setCatalogue(c.permissions || []);
      setRoles(r.roles || []);
      setUsers(u.users || []);
    } catch (e) {
      toast.error(apiError(e, t("roles.loadError", "Could not load roles and permissions.")));
    } finally {
      setLoading(false);
    }
  };

  const loadAudit = async (action = auditFilter) => {
    try {
      const r = await listAuditApi({ action: action || undefined, limit: 100 });
      setAudit(r.entries || []);
    } catch (e) {
      toast.error(apiError(e, t("roles.auditError", "Could not load the audit log.")));
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab === "audit") void loadAudit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const groups = useMemo(() => {
    const by = new Map<string, PermissionInfo[]>();
    for (const p of catalogue) by.set(p.group, [...(by.get(p.group) || []), p]);
    return [...by.entries()];
  }, [catalogue]);

  const customRoles = roles.filter((r) => !r.builtin && r.active);
  const permLabel = (p: PermissionInfo) => (lang === "en" ? p.en : p.fr);
  const builtinName = (r: AccessRole) => (r.legacyRole ? t(`roles.builtin_${r.legacyRole}`, r.name) : r.name);

  const save = async () => {
    if (!draft) return;
    try {
      setSaving(true);
      const body = { name: draft.name.trim(), description: draft.description.trim() || null, permissions: draft.permissions, active: draft.active };
      if (draft.id) await updateRoleApi(draft.id, body);
      else await createRoleApi(body);
      toast.success(t("roles.saved", "Role saved."));
      setDraft(null);
      await load();
      await refreshMine();
    } catch (e) {
      setErrors(apiFieldErrors(e));
      toast.error(apiError(e, t("roles.saveError", "The role could not be saved.")));
    } finally {
      setSaving(false);
    }
  };

  const assign = async (user: StaffUser, roleId: number | null) => {
    try {
      setAssigning(user.id);
      await assignUserRoleApi(user.id, roleId);
      setUsers((us) => us.map((u) => (u.id === user.id ? { ...u, accessRoleId: roleId } : u)));
      toast.success(t("roles.assigned", "Access updated for {{name}}.", { name: user.name }));
    } catch (e) {
      toast.error(apiError(e, t("roles.assignError", "The role could not be assigned.")));
    } finally {
      setAssigning(null);
    }
  };

  const tabBtn = (k: Tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(k)}
      role="tab"
      aria-selected={tab === k}
      className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
        tab === k ? "bg-white text-[#E4590F] shadow-[0_1px_3px_rgba(16,24,40,0.12)]" : "text-gray-500 hover:text-gray-800"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <PageHeader
        title={t("roles.title", "Roles & permissions")}
        subtitle={t("roles.subtitle", "Existing roles keep exactly what they had. These permissions only control the new claims, imported-policy and simulator screens.")}
        actions={
          tab === "roles" ? (
            <button type="button" onClick={() => { setErrors({}); setDraft({ id: null, name: "", description: "", permissions: [], active: true }); }} className={btnPrimary}>
              <Plus className="h-4 w-4" />{t("roles.newRole", "New role")}
            </button>
          ) : undefined
        }
      />

      <div role="tablist" className="mb-5 inline-flex flex-wrap gap-1 rounded-xl border border-[#E2E2E2] bg-[#F6F6F6] p-1">
        {tabBtn("roles", t("roles.tabRoles", "Roles"))}
        {tabBtn("users", t("roles.tabUsers", "Who has what"))}
        {tabBtn("audit", t("roles.tabAudit", "Audit log"))}
      </div>

      {loading ? (
        <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#E4590F]" /></div>
      ) : tab === "roles" ? (
        <div className="overflow-x-auto rounded-2xl border border-[#D9D9D9] bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3 font-medium">{t("roles.colPermission", "Permission")}</th>
                {roles.map((r) => (
                  <th key={r.id} className="px-3 py-3 text-center font-medium">
                    <div className="flex flex-col items-center gap-1">
                      <span className={r.active ? "" : "line-through"}>{r.builtin ? builtinName(r) : r.name}</span>
                      <span className="text-[10px] normal-case text-gray-400">{t("roles.nUsers", "{{n}} user(s)", { n: r.users })}</span>
                      {r.builtin ? (
                        <Badge>{t("roles.builtin", "Built-in")}</Badge>
                      ) : !r.active ? (
                        <Badge tone="gray">{t("roles.inactive", "Inactive")}</Badge>
                      ) : null}
                      {r.code !== "admin" && (
                        <button type="button" onClick={() => { setErrors({}); setDraft({ id: r.id, name: r.name, description: r.description || "", permissions: [...r.permissions], active: r.active }); }}
                          className="inline-flex items-center gap-1 text-[11px] normal-case text-[#E4590F] hover:underline">
                          <Pencil className="h-3 w-3" />{t("roles.edit", "Edit")}
                        </button>
                      )}
                      {r.code === "admin" && <span title={t("roles.adminFixed", "Always has every permission")}><Lock className="h-3 w-3 text-gray-400" /></span>}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEEE]">
              {groups.map(([group, perms]) => (
                <React.Fragment key={group}>
                  <tr className="bg-gray-50/60">
                    <td colSpan={roles.length + 1} className="px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                      {t(`roles.group_${group}`, group)}
                    </td>
                  </tr>
                  {perms.map((p) => (
                    <tr key={p.code}>
                      <td className="px-4 py-2.5">
                        <div className="text-gray-900">{permLabel(p)}</div>
                        <div className="font-mono text-[10px] text-gray-400">{p.code}</div>
                      </td>
                      {roles.map((r) => (
                        <td key={r.id} className="px-3 py-2.5 text-center">
                          {r.permissions.includes(p.code) ? <Check className="mx-auto h-4 w-4 text-green-600" /> : <span className="text-gray-300">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
          <p className="border-t border-[#EEEEEE] px-4 py-3 text-[11px] text-gray-500">
            {t("roles.matrixHint", "A built-in role applies to everyone with that main role. Give one person more access by assigning a custom role in “Who has what”.")}
          </p>
        </div>
      ) : tab === "users" ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500">
                  <th className="py-2 pr-4 font-medium">{t("roles.colUser", "User")}</th>
                  <th className="py-2 pr-4 font-medium">{t("roles.colMainRole", "Main role")}</th>
                  <th className="py-2 pr-4 font-medium">{t("roles.colCustomRole", "Additional role")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEE]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-gray-900">{u.name}</div>
                      <div className="text-xs text-gray-500">{u.email}</div>
                      {u.lockedUntil && (
                        <Badge tone="red">{t("roles.lockedUntil", "Locked until {{when}}", { when: formatDateTime(u.lockedUntil, lang) })}</Badge>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-gray-700">{t(`roles.builtin_${u.role}`, u.role)}</td>
                    <td className="py-2.5 pr-4">
                      {u.role === "admin" ? (
                        <span className="inline-flex items-center gap-1 text-xs text-gray-500"><ShieldCheck className="h-3.5 w-3.5" />{t("roles.adminFixed", "Always has every permission")}</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <select
                            value={u.accessRoleId ?? ""}
                            disabled={assigning === u.id}
                            onChange={(e) => void assign(u, e.target.value === "" ? null : Number(e.target.value))}
                            className={`${inputBase} w-64`}
                          >
                            <option value="">{t("roles.noCustomRole", "None")}</option>
                            {customRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                            {u.accessRoleId && !customRoles.some((r) => r.id === u.accessRoleId) && (
                              <option value={u.accessRoleId}>{t("roles.inactiveRole", "(inactive role)")}</option>
                            )}
                          </select>
                          {assigning === u.id && <Loader2 className="h-4 w-4 animate-spin text-[#E4590F]" />}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-gray-500">
            {t("roles.usersHint", "Agents use their own portal, where these screens do not exist, so they are not listed. Changes take effect within 30 seconds.")}
          </p>
        </Card>
      ) : (
        <Card
          actions={
            <select value={auditFilter} onChange={(e) => { setAuditFilter(e.target.value); void loadAudit(e.target.value); }} className={`${inputBase} w-auto`}>
              <option value="">{t("roles.auditAll", "Everything")}</option>
              <option value="claim.">{t("roles.auditClaims", "Claims viewed / changed")}</option>
              <option value="claim_document.">{t("roles.auditDocs", "Documents opened")}</option>
              <option value="claims.">{t("roles.auditActivation", "Activation, allowlist, settings")}</option>
              <option value="role.">{t("roles.auditRoles", "Roles")}</option>
              <option value="user.">{t("roles.auditUsers", "Role assignments")}</option>
              <option value="policies.">{t("roles.auditPolicies", "Imported policies")}</option>
              <option value="simulator.">{t("roles.auditSimulator", "Simulator")}</option>
            </select>
          }
          title={t("roles.tabAudit", "Audit log")}
        >
          {audit.length === 0 ? (
            <p className="text-sm text-gray-500">{t("roles.auditEmpty", "Nothing recorded yet.")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500">
                    <th className="py-2 pr-4 font-medium">{t("roles.colWhen", "When")}</th>
                    <th className="py-2 pr-4 font-medium">{t("roles.colWho", "Who")}</th>
                    <th className="py-2 pr-4 font-medium">{t("roles.colAction", "Action")}</th>
                    <th className="py-2 pr-4 font-medium">{t("roles.colEntity", "On")}</th>
                    <th className="py-2 pr-4 font-medium">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEEEEE]">
                  {audit.map((a) => (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap py-2 pr-4 text-xs text-gray-500">{formatDateTime(a.created_at, lang)}</td>
                      <td className="py-2 pr-4 text-gray-900">{a.user_name || (a.user_id ? `#${a.user_id}` : "—")}</td>
                      <td className="py-2 pr-4 font-mono text-xs text-gray-700">{a.action}</td>
                      <td className="py-2 pr-4 text-xs text-gray-600">{[a.entity, a.entity_id].filter(Boolean).join(" ")}</td>
                      <td className="py-2 pr-4 font-mono text-[11px] text-gray-400">{a.ip || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <Modal
        open={Boolean(draft)}
        onClose={() => setDraft(null)}
        title={draft?.id ? t("roles.editRole", "Edit role") : t("roles.newRole", "New role")}
        footer={
          <>
            <button type="button" onClick={() => setDraft(null)} className={btnSecondary}>{t("claimDetail.cancel", "Cancel")}</button>
            <button type="button" onClick={() => void save()} disabled={saving || !draft?.name.trim()} className={btnPrimary}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("roles.save", "Save")}
            </button>
          </>
        }
      >
        {draft && (
          <div className="space-y-4">
            {draft.id && roles.find((r) => r.id === draft.id)?.builtin && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {t("roles.builtinEditHint", "This is a built-in role: what you tick here applies to every user with that main role.")}
              </p>
            )}
            <Field label={t("roles.name", "Name")} required error={errors.name}>
              <input className={inputCls} value={draft.name} maxLength={100} onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                disabled={Boolean(draft.id && roles.find((r) => r.id === draft.id)?.builtin)} />
            </Field>
            <Field label={t("roles.description", "Description")}>
              <input className={inputCls} value={draft.description} maxLength={500} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Field>
            <div>
              <p className="mb-2 text-xs font-medium text-gray-700">{t("roles.permissions", "Permissions")}</p>
              {errors.permissions && <p className="mb-2 text-xs text-red-600">{errors.permissions}</p>}
              <div className="space-y-3">
                {groups.map(([group, perms]) => (
                  <div key={group}>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">{t(`roles.group_${group}`, group)}</p>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {perms.map((p) => (
                        <label key={p.code} className="flex items-start gap-2 rounded-lg px-2 py-1 text-sm hover:bg-gray-50">
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 accent-[#E4590F]"
                            checked={draft.permissions.includes(p.code)}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                permissions: e.target.checked ? [...draft.permissions, p.code] : draft.permissions.filter((x) => x !== p.code),
                              })
                            }
                          />
                          <span className="text-gray-800">{permLabel(p)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {draft.id && !roles.find((r) => r.id === draft.id)?.builtin && (
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} className="h-4 w-4 accent-[#E4590F]" />
                {t("roles.activeLabel", "Active (an inactive role gives nothing to the people who have it)")}
              </label>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default RolesPermissionsPage;
