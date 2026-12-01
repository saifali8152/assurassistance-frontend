// src/components/PermissionGuard.tsx
//
// Route guard for the Phase 2 screens: lets the user through when they hold
// ANY of the listed permissions. The server checks again on every call; this
// only keeps people away from screens that would answer 403.
//
import React from "react";
import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { usePermissions } from "../context/PermissionsContext";
import type { PermissionCode } from "../api/accessApi";

const PermissionGuard: React.FC<{ any: PermissionCode[]; children: React.ReactNode }> = ({ any, children }) => {
  const { loaded, canAny } = usePermissions();
  if (!loaded) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="w-5 h-5 animate-spin text-[#E4590F]" />
      </div>
    );
  }
  if (!canAny(...any)) return <Navigate to="/unauthorized" replace />;
  // The old Vite starter stylesheet (App.css) centres all text under #root;
  // the existing screens undo it one element at a time. The Phase 2 screens
  // are laid out left-aligned, so they say so once, here.
  return <div className="text-left">{children}</div>;
};

export default PermissionGuard;
