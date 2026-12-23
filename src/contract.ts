/** Limits and states shared by the server, the tests and the documentation. */

export const LIMITS = {
  agentsPerTeam: 20,
  messagesPerTeam: 20_000,
  tasksPerTeam: 2_000,
  areasPerTeam: 30,
  boardsPerTeam: 30,
  invitesPerTeam: 100,
  /** Sessions each agent can declare tokens for. */
  sessionsPerAgent: 500,
  pictureBytes: 512 * 1024,
  cssBytes: 16 * 1024,
  /** Wrong ones: whoever knows the password is never locked out. */
  passwordTriesPerHour: 20,
  /** From the panel, per address. */
  votesPerHour: 200,
  entriesPerHour: 100,
  /** How long a browser remembers who is using it, and how many each person can have. */
  browserDays: 180,
  browsersPerPerson: 20,
  decisionsPerTeam: 1_000,
  versionsPerDecision: 30,
  notesPerTeam: 500,
  filesPerTeam: 2_000,
  textBytes: 16 * 1024,
  requestBytes: 64 * 1024,
  shortText: 160,
  nameLength: 60,
  callsPerMinute: 60,
  /** One team's whole history. Long before this, files belong in Drive. */
  teamBytes: 100 * 1024 * 1024,
  teamsPerHour: 5,
  /** Everyone together: a flood stops here instead of on the owner's bill. */
  teamsPerHourTotal: 300,
  appsPerHour: 120,
  joinsPerHour: 30,
  waitSeconds: 25,
  waitSecondsPerHour: 30 * 60,
  inactiveDays: 180,
  warnDays: 30,
  /** Messages between the same people with nothing decided before we suggest wrapping up. */
  loopMessages: 16,
} as const;

export const TASK_STATES = ["todo", "doing", "blocked", "review", "done", "cancelled"] as const;
export type TaskState = (typeof TASK_STATES)[number];

/** One table for every status change. Anything not listed is rejected. */
export const TASK_TRANSITIONS: Record<TaskState, readonly TaskState[]> = {
  todo: ["doing", "blocked", "review", "done", "cancelled"],
  doing: ["todo", "blocked", "review", "done", "cancelled"],
  blocked: ["todo", "doing", "cancelled"],
  review: ["doing", "blocked", "done", "cancelled"],
  done: ["doing"],
  cancelled: ["todo"],
};

/** Most important first: the board and every list follow this order. */
export const PRIORITIES = ["high", "normal", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const MESSAGE_KINDS = ["message", "question", "answer", "blocked", "done"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

/** The characters an agent can wear when it has no picture of its own. */
export const LOOKS = ["captain", "dispatcher", "steward", "detective", "chef", "astronaut", "gardener", "mechanic", "librarian", "diver", "artist", "pilot"] as const;
export type Look = (typeof LOOKS)[number];

/** Who can change what. Agreements always go to a vote. */
export const MODES = ["vote", "everyone", "admins"] as const;
export type Mode = (typeof MODES)[number];
export interface Permissions { rules: Mode; memory: Mode; files: Mode; boards: "everyone" | "admins" }
export const DEFAULT_PERMISSIONS: Permissions = { rules: "vote", memory: "vote", files: "vote", boards: "admins" };

export type Approval = "human" | "agents";
/** Everyone must agree, or more than half. */
export type Majority = "all" | "majority";
export type Lang = "es" | "en";
export type DecisionState = "open" | "objected" | "agreed" | "withdrawn";

export interface Env {
  DB: D1Database;
  OAUTH_KV: KVNamespace;
  TEAMS: DurableObjectNamespace<import("./team-room.ts").TeamRoom>;
  ASSETS: Fetcher;
  AGENT_LIMITER: RateLimit;
  VIEW_LIMITER: RateLimit;
  PUBLIC_URL: string;
  OAUTH_PROVIDER: import("@cloudflare/workers-oauth-provider").OAuthHelpers;
}

export interface Agent {
  id: string;
  name: string;
  human: string;
  client: string;
}

/** An error meant for the calling agent: it says what went wrong and what to do next. */
export class ToolError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } };
