import type { CvDoc, ProfilePatch } from "@cv/schema";

export type Cv = { id: string; title: string; updatedAt: string; doc: CvDoc };
export type Version = { id: string; reason: string; createdAt: string };
export type Me = Required<ProfilePatch> & {
  email: string;
  role: "user" | "admin";
  /** True until an invited person finishes the setup form. */
  setupPending: boolean;
};
/** An account as the admin sees it. */
export type Account = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "user" | "admin";
  suspended: boolean;
  joinedAt: string | null;
  cvCount: number;
  status: "invited" | "expired" | "setting-up" | "active" | "suspended";
  invitedAt: string | null;
  /** True until they finish the setup form. */
  setupPending: boolean;
};
