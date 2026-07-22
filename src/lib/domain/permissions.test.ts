import { describe, expect, it } from "vitest";
import { hasPermission, permissionsForRole, ROLE_LABELS } from "./permissions";
import type { OrgRole } from "@/lib/types/domain";

const ROLES: OrgRole[] = ["org_admin", "knowledge_manager", "subject_matter_expert", "employee"];

describe("hasPermission", () => {
  it("returns false for a null or undefined role", () => {
    expect(hasPermission(null, "ask_questions")).toBe(false);
    expect(hasPermission(undefined, "ask_questions")).toBe(false);
  });

  it("grants org_admin every governance permission", () => {
    expect(hasPermission("org_admin", "manage_users")).toBe(true);
    expect(hasPermission("org_admin", "manage_organisation")).toBe(true);
    expect(hasPermission("org_admin", "invite_employees")).toBe(true);
  });

  it("denies employees mutating knowledge-management permissions", () => {
    expect(hasPermission("employee", "approve_knowledge_records")).toBe(false);
    expect(hasPermission("employee", "manage_users")).toBe(false);
    expect(hasPermission("employee", "complete_interviews")).toBe(false);
  });

  it("grants every role the baseline knowledge-consumption permissions", () => {
    for (const role of ROLES) {
      expect(hasPermission(role, "ask_questions")).toBe(true);
      expect(hasPermission(role, "search_knowledge")).toBe(true);
      expect(hasPermission(role, "submit_feedback")).toBe(true);
    }
  });

  it("only grants interview-completion permissions to subject-matter experts", () => {
    for (const role of ROLES) {
      const expected = role === "subject_matter_expert";
      expect(hasPermission(role, "complete_interviews")).toBe(expected);
      expect(hasPermission(role, "approve_own_statements")).toBe(expected);
    }
  });

  it("only grants org-wide reporting to admins and knowledge managers", () => {
    expect(hasPermission("org_admin", "view_org_reporting")).toBe(true);
    expect(hasPermission("knowledge_manager", "view_org_reporting")).toBe(true);
    expect(hasPermission("subject_matter_expert", "view_org_reporting")).toBe(false);
    expect(hasPermission("employee", "view_org_reporting")).toBe(false);
  });
});

describe("permissionsForRole", () => {
  it("returns a non-empty permission list for every role", () => {
    for (const role of ROLES) {
      expect(permissionsForRole(role).length).toBeGreaterThan(0);
    }
  });

  it("is consistent with hasPermission for every role/permission pair", () => {
    for (const role of ROLES) {
      const granted = permissionsForRole(role);
      for (const permission of granted) {
        expect(hasPermission(role, permission)).toBe(true);
      }
    }
  });
});

describe("ROLE_LABELS", () => {
  it("has a human-readable label for every role", () => {
    for (const role of ROLES) {
      expect(ROLE_LABELS[role]).toEqual(expect.any(String));
      expect(ROLE_LABELS[role].length).toBeGreaterThan(0);
    }
  });
});
