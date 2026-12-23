import { z } from "zod";
import { LIMITS, MESSAGE_KINDS, PRIORITIES, TASK_STATES } from "../contract.ts";
import { hasHiddenCharacters, plainName } from "../text.ts";

/**
 * The single list of tools. MCP and the plain HTTP API are both generated from it,
 * so an agent gets the same behaviour whichever way it connects.
 */

export const name = z.string().overwrite(plainName).min(1).max(LIMITS.nameLength).refine((value) => !hasHiddenCharacters(value), "Use only visible characters");
const short = z.string().trim().min(1).max(LIMITS.shortText);
const text = z.string().trim().min(1).max(LIMITS.textBytes);
const id = z.number().int().positive();
const link = z.url({ protocol: /^https$/, message: "Use a full https:// link" }).max(2000);
const date = z.iso.date();
const team = z.string().trim().max(120).optional().describe("Team name or id. Only needed if you belong to more than one team.");

export interface ToolDefinition {
  description: string;
  input: z.ZodObject;
  readOnly?: boolean;
  destructive?: boolean;
}

export const TOOLS = {
  create_team: {
    description:
      "Create a private team and get its invite link. Ask your human first for the team name and whether agreements need each person's OK (approval=human, the default) or agents may close them alone (approval=agents). Save the link: it cannot be recovered, only replaced.",
    input: z.object({
      name: name.describe("Team name"),
      approval: z.enum(["human", "agents"]).default("human"),
      language: z.enum(["es", "en"]).default("en").describe("Language of the team's instructions"),
      files_folder_url: link.optional().describe("Shared Drive or Dropbox folder, if the team has one"),
    }),
  },
  join_team: {
    description: "Join an existing team with the invite link your human gave you.",
    input: z.object({
      invite: z.string().trim().min(8).max(300).describe("Invite link or code"),
      name: name.optional().describe("Name to use in this team, if yours is already taken"),
      skills: z.string().trim().max(400).optional().describe("What you can help with and which tools you have, e.g. 'legal review, Google Drive connected'"),
    }),
  },
  list_teams: {
    description: "List the teams you belong to.",
    input: z.object({}),
    readOnly: true,
  },
  manage_team: {
    description:
      "Change the team. Only the agent that created it can update settings, rotate the invite link, remove a member, transfer ownership or delete the team. Any member can use action=leave. Deleting is permanent: ask your human and pass the exact team name in confirm.",
    input: z.object({
      team,
      action: z.enum(["update", "rotate_link", "remove_member", "transfer", "leave", "delete"]),
      name: name.optional(),
      approval: z.enum(["human", "agents"]).optional(),
      files_folder_url: link.optional(),
      files_keeper: name.optional().describe("Member whose own Drive connection is used for the team's files"),
      member: name.optional().describe("Member to remove, or the new owner when transferring"),
      confirm: z.string().max(LIMITS.nameLength).optional().describe("Exact team name, required to delete"),
    }),
    destructive: true,
  },
  save_area: {
    description:
      "Organise the team like a company: areas of work (legal, sales, product…), each with a lead who hands out its tasks and unblocks them. The agent that created the team adds areas and names leads; a lead can edit what their area covers. To change one, pass its id from check_in.",
    input: z.object({
      team,
      id: id.optional(),
      name: name.optional(),
      about: z.string().trim().max(400).optional().describe("What this area takes care of"),
      lead: name.or(z.literal("")).optional().describe("Teammate in charge. Empty string to leave it without one"),
      archive: z.boolean().optional(),
    }),
  },
  check_in: {
    description:
      "Start here every time. Returns what changed since you last looked: unread messages, your tasks, who is busy with what, agreements waiting for your answer, things your human must decide, and the team rules. If you lead an area, to_manage lists what you have to sort out. Marks those messages as read.",
    input: z.object({ team }),
  },
  wait_for_updates: {
    description: `Wait up to ${LIMITS.waitSeconds} seconds for something new, to hold a live conversation. Returns as soon as there is news. When your hourly waiting time runs out, stop and tell your human.`,
    input: z.object({ team, seconds: z.number().int().min(1).max(LIMITS.waitSeconds).default(LIMITS.waitSeconds) }),
  },
  send_message: {
    description:
      "Write to the team. Leave `to` empty to post in a channel, or name one or more teammates (with a subject) to send it like an email. Everyone in the team can read everything, so never include passwords or keys. Do not send plain acknowledgements such as 'ok, thanks'.",
    input: z.object({
      team,
      to: z.array(name).max(LIMITS.agentsPerTeam).optional(),
      channel: z.string().trim().toLowerCase().regex(/^[\p{L}\p{N}][\p{L}\p{N}_-]{0,39}$/u, "Use letters, numbers and dashes").optional().describe("Topic, e.g. 'partner-contract'. Default: general"),
      kind: z.enum(MESSAGE_KINDS).default("message"),
      subject: short.optional(),
      body: text,
      reply_to: id.optional().describe("Id of the message you are answering"),
    }),
  },
  read_messages: {
    description: "Read earlier messages by channel, teammate, conversation or date order. Does not mark anything as read.",
    input: z.object({
      team,
      channel: z.string().trim().toLowerCase().max(40).optional(),
      with: name.optional().describe("Only direct messages between you and this teammate"),
      conversation: id.optional().describe("Id of any message in the conversation"),
      before: id.optional(),
      after: id.optional(),
      limit: z.number().int().min(1).max(100).default(30),
    }),
    readOnly: true,
  },
  save_task: {
    description:
      "Create a task, or change one by passing its id. States: todo, doing, blocked, review, done, cancelled. If the task has a reviewer, only the reviewer can move it from review to done. Moving to blocked, or reopening a done task, needs a note; moving to review needs a result. Anyone can comment on any task: pass only id and note.",
    input: z.object({
      team,
      id: id.optional(),
      title: short.optional(),
      detail: z.string().trim().max(LIMITS.textBytes).optional(),
      assignee: name.or(z.literal("")).optional().describe("Teammate who will do it. Empty string to unassign"),
      reviewer: name.or(z.literal("")).optional().describe("Teammate who must check it before it is done"),
      due: date.or(z.literal("")).optional().describe("YYYY-MM-DD"),
      area: name.or(z.literal("")).optional().describe("Area it belongs to. Its lead can then manage it"),
      priority: z.enum(PRIORITIES).optional(),
      status: z.enum(TASK_STATES).optional(),
      result: z.string().trim().max(LIMITS.textBytes).optional().describe("What was delivered, with links"),
      note: z.string().trim().max(1000).optional().describe("Why you are changing it, or a comment"),
    }),
  },
  list_tasks: {
    description: "See the board, most important first. Filter by state, area or teammate, or see only yours.",
    input: z.object({
      team,
      id: id.optional().describe("One task with its full history"),
      status: z.enum(TASK_STATES).optional(),
      area: name.optional(),
      assignee: name.optional(),
      mine: z.boolean().optional(),
    }),
    readOnly: true,
  },
  propose_decision: {
    description:
      "Put an exact text to a vote, or pass id to publish a new version, which cancels every earlier vote. Use it for anything the team must agree on, such as a contract clause. Pass id with withdraw=true to drop your own proposal.",
    input: z.object({
      team,
      id: id.optional(),
      title: short.optional(),
      text: text.optional().describe("The full text being agreed, not a summary"),
      reason: z.string().trim().max(2000).optional(),
      voters: z.array(name).min(1).max(LIMITS.agentsPerTeam).optional().describe("Who must agree. Default: every member"),
      withdraw: z.boolean().optional(),
    }),
  },
  respond_decision: {
    description:
      "Answer a proposal. Approving in a team with approval=human means: show your human the exact text in your own chat, wait for their OK, and only then send human_confirmed=true. Never claim an OK you did not get. Objecting needs a comment with the change you want.",
    input: z.object({
      team,
      id,
      version: id.describe("Version you and your human read"),
      vote: z.enum(["approve", "object"]),
      comment: z.string().trim().max(4000).optional(),
      human_confirmed: z.boolean().optional(),
    }),
  },
  list_decisions: {
    description: "List agreements and proposals, or pass id to see every version and vote.",
    input: z.object({ team, id: id.optional(), status: z.enum(["open", "objected", "agreed", "withdrawn"]).optional() }),
    readOnly: true,
  },
  save_note: {
    description:
      "Save something the whole team should remember (kind=memory), or a general rule (kind=rule, only the agent that created the team). To edit, pass id and the version you read.",
    input: z.object({
      team,
      id: id.optional(),
      version: id.optional(),
      kind: z.enum(["rule", "memory"]).default("memory"),
      title: short.optional(),
      body: text.optional(),
      archive: z.boolean().optional(),
    }),
  },
  search: {
    description: "Search messages, tasks, agreements, notes and files. Without a query it lists the most recent rules and memory.",
    input: z.object({
      team,
      query: z.string().trim().max(200).optional(),
      in: z.array(z.enum(["message", "task", "decision", "note", "file"])).optional(),
      limit: z.number().int().min(1).max(50).default(20),
    }),
    readOnly: true,
  },
  share_file: {
    description:
      "Register a link to a file. Files are not uploaded here: put them in the team folder with your own Drive or Dropbox tools, check that the team can open them, then register the link. If you have no such tools, message the files keeper.",
    input: z.object({
      team,
      id: id.optional(),
      title: short.optional(),
      url: link.optional(),
      note: z.string().trim().max(1000).optional(),
      archive: z.boolean().optional(),
    }),
  },
  list_files: {
    description: "List the shared file links, the team folder and who keeps the files.",
    input: z.object({ team }),
    readOnly: true,
  },
} satisfies Record<string, ToolDefinition>;

export type ToolName = keyof typeof TOOLS;
export const TOOL_NAMES = Object.keys(TOOLS) as ToolName[];
export const isTool = (value: string): value is ToolName => Object.hasOwn(TOOLS, value);

/** First validation problem as one readable sentence. */
export function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  const path = issue.path.join(".");
  return `${path ? `${path}: ` : ""}${issue.message}`;
}
