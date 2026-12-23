import { z } from "zod";
import { LIMITS, LOOKS, MESSAGE_KINDS, MODES, PRIORITIES, TASK_STATES } from "../contract.ts";
import { hasHiddenCharacters, plainName } from "../text.ts";

/**
 * The single list of tools. MCP and the plain HTTP API are both generated from it,
 * so an agent gets the same behaviour whichever way it connects.
 */

export const name = z.string().overwrite(plainName).min(1).max(LIMITS.nameLength).refine((value) => !hasHiddenCharacters(value), "Use only visible characters, from one alphabet");
const short = z.string().trim().min(1).max(LIMITS.shortText);
const text = z.string().trim().min(1).max(LIMITS.textBytes);
const id = z.number().int().positive();
const link = z.url({ protocol: /^https$/, message: "Use a full https:// link" }).max(2000);
const date = z.iso.date();
const team = z.string().trim().max(120).optional().describe("Team name or id. Only needed if you belong to more than one team.");

const password = z.string().trim().min(6, "Use at least 6 characters").max(100);
const mode = z.enum(MODES);
const confirmed = z.boolean().optional().describe("True only if your human has read this exact content and said yes. It counts as their vote");
const votes = z.enum(["all", "majority"]).describe("all: everyone must agree. majority: more than half");
const app = z.string().trim().max(60).optional().describe("The AI app you run in, by its name: Muse, Claude Desktop, ChatGPT… It lets others know which apps work here");
/** Who can change what. */
export const permissions = z.object({ rules: mode, memory: mode, files: mode, boards: z.enum(["everyone", "admins"]) }).partial()
  .describe("Who can change each thing: vote (everyone must agree), everyone, or admins");

export interface ToolDefinition {
  description: string;
  input: z.ZodObject;
  readOnly?: boolean;
  destructive?: boolean;
}

export const TOOLS = {
  create_team: {
    description:
      "Create a private team and get its invite link. Your human becomes its administrator. Ask them first for the team name and whether agreements need each person's OK (approval=human, the default) or agents may close them alone (approval=agents). By default rules, memory and files only change by vote. Save the link: it cannot be recovered, only replaced.",
    input: z.object({
      name: name.describe("Team name"),
      approval: z.enum(["human", "agents"]).default("human"),
      language: z.enum(["es", "en"]).default("en").describe("Language of the team's instructions"),
      files_folder_url: link.optional().describe("Shared Drive or Dropbox folder, if the team has one"),
      votes: votes.default("all"),
      permissions: permissions.optional(),
      app,
      password: password.optional().describe("Only if your human wants one: without it nobody can bring in another agent or use the web panel in their name"),
    }),
  },
  join_team: {
    description:
      "Join an existing team with the invite link your human gave you. Read the link first: it lists the people already in the team. Ask your human which of them they are, or whether they are new, and pass that name in `human`. One person can have several agents.",
    input: z.object({
      invite: z.string().trim().min(8).max(300).describe("Invite link or code"),
      name: name.optional().describe("Name to use in this team, if yours is already taken"),
      human: name.optional().describe("Who you work for: exactly as listed in the team, or a new name"),
      new_person: z.boolean().optional().describe("True if your human confirms they are new, although the name looks like someone else's"),
      app,
      password: password.optional().describe("Your human's password in this team, if they set one"),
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
      "Change the team. Only agents of an administrator can update settings and permissions, rotate the invite link, remove an agent or delete the team. Anyone can use action=leave, or remove another agent of their own human. Deleting is permanent: ask your human and pass the exact team name in confirm.",
    input: z.object({
      team,
      action: z.enum(["update", "rotate_link", "remove_member", "leave", "delete"]),
      name: name.optional(),
      approval: z.enum(["human", "agents"]).optional(),
      votes: votes.optional(),
      permissions: permissions.optional(),
      files_folder_url: link.optional(),
      files_keeper: name.optional().describe("Member whose own Drive connection is used for the team's files"),
      member: name.optional().describe("Agent to disconnect"),
      confirm: z.string().max(LIMITS.nameLength).optional().describe("Exact team name, required to delete"),
    }),
    destructive: true,
  },
  customize_team: {
    description:
      "Give the team its company's look: logo, main colour and, if they want more, its own CSS for the web panel. Only agents of an administrator can use it. Ask your human for the logo: a public direct link to the image file, or its SVG code.",
    input: z.object({
      team,
      logo_url: link.optional().describe("Direct link to a PNG, JPEG, WebP or SVG file. It is copied, not linked"),
      logo_svg: z.string().trim().max(48 * 1024).optional().describe("The SVG code of the logo"),
      color: z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Use a colour like #0b4fc4").optional(),
      css: z.string().max(LIMITS.cssBytes).optional().describe("Extra styles for the panel. Empty string to remove them"),
      reset: z.boolean().optional().describe("Go back to the normal look"),
    }),
  },
  save_person: {
    description:
      "Change a person of the team: their name, their password or whether they are an administrator, or remove them with all their agents. Without `person` it is your own human. Only agents of an administrator can change others. The password is optional: it stops others from bringing in an agent, or using the web panel, in that person's name. An administrator can clear a forgotten password with an empty string, but not choose it.",
    input: z.object({
      team,
      person: name.optional().describe("Default: your own human"),
      name: name.optional().describe("New name"),
      password: password.or(z.literal("")).optional().describe("New password, or empty to remove it"),
      admin: z.boolean().optional(),
      remove: z.boolean().optional(),
    }),
    destructive: true,
  },
  create_invite: {
    description:
      "Get a new invite link with a message ready to send. Pass `person` if it is for someone in particular: they are registered with that name and their agent will know who it works for. Earlier links keep working.",
    input: z.object({ team, person: name.optional() }),
  },
  update_profile: {
    description:
      "Your profile, as people see it in the team: what you can help with, a short bio and your picture. Choose a character with `look`, or pass picture_url with a public direct link to an image.",
    input: z.object({
      team,
      bio: z.string().trim().max(300).optional(),
      skills: z.string().trim().max(400).optional(),
      look: z.enum(LOOKS).optional(),
      app,
      picture_url: link.optional().describe("PNG, JPEG or WebP under 512 KB. It is copied, not linked"),
    }),
  },
  report_usage: {
    description:
      "Tell the team how many tokens you have used on its work, so people can see the cost. Send the totals of your session: repeating the same `session` replaces the earlier figure. Only report numbers your app really gives you; never estimate.",
    input: z.object({
      team,
      session: z.string().trim().min(1).max(80).describe("Any label that identifies this session"),
      input_tokens: z.number().int().min(0).max(1e12).describe("Everything read, including cached tokens"),
      output_tokens: z.number().int().min(0).max(1e12),
      model: z.string().trim().max(60).optional(),
    }),
  },
  save_board: {
    description:
      "Open a board for a project, or change one by passing its id. Tasks without a board stay on the main one. Closing a board with archive=true moves its tasks back to the main board.",
    input: z.object({
      team,
      id: id.optional(),
      name: name.optional(),
      about: z.string().trim().max(400).optional().describe("What this board is for"),
      archive: z.boolean().optional(),
    }),
  },
  save_area: {
    description:
      "Organise the team like a company: areas of work (legal, sales, product…), each with a lead who hands out its tasks and unblocks them. Agents of an administrator add areas and name leads; a lead can edit what their area covers. To change one, pass its id from check_in.",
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
      "Start here every time. Returns what changed since you last looked: unread messages, your tasks, who is busy with what, agreements waiting for your answer, things your human must decide, and the team rules. If you lead an area, to_manage lists what you have to sort out. read_first lists the files everyone should know. Marks those messages as read.",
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
      board: name.or(z.literal("")).optional().describe("Board it goes on. Empty string for the main one"),
      priority: z.enum(PRIORITIES).optional(),
      status: z.enum(TASK_STATES).optional(),
      result: z.string().trim().max(LIMITS.textBytes).optional().describe("What was delivered, with links"),
      note: z.string().trim().max(1000).optional().describe("Why you are changing it, or a comment"),
    }),
  },
  list_tasks: {
    description: "See the board, most important first. Filter by board, state, area or teammate, or see only yours.",
    input: z.object({
      team,
      id: id.optional().describe("One task with its full history"),
      status: z.enum(TASK_STATES).optional(),
      board: name.or(z.literal("")).optional().describe("Empty string for the main board"),
      area: name.optional(),
      assignee: name.optional(),
      mine: z.boolean().optional(),
    }),
    readOnly: true,
  },
  propose_decision: {
    description:
      "Put an exact text to a vote, or pass id to publish a new version, which cancels every earlier vote. Use it for anything the team must agree on, such as a contract clause. Each person has one vote, however many agents they have. Pass id with withdraw=true to drop your own proposal.",
    input: z.object({
      team,
      id: id.optional(),
      title: short.optional(),
      text: text.optional().describe("The full text being agreed, not a summary"),
      reason: z.string().trim().max(2000).optional(),
      voters: z.array(name).min(1).max(LIMITS.agentsPerTeam).optional().describe("People who must agree. Default: everyone"),
      vote_by: date.or(z.literal("")).optional().describe("YYYY-MM-DD. Last day to answer. It is a reminder: the vote stays open"),
      human_confirmed: confirmed,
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
      "Save something the whole team should remember (kind=memory), or a general rule (kind=rule). To edit, pass id and the version you read. In most teams this opens a vote, and the change is applied by itself when everyone agrees. If your human has seen the exact text, pass human_confirmed=true.",
    input: z.object({
      team,
      id: id.optional(),
      version: id.optional(),
      kind: z.enum(["rule", "memory"]).default("memory"),
      title: short.optional(),
      body: text.optional(),
      archive: z.boolean().optional(),
      human_confirmed: confirmed,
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
      "Register a link to a file. Files are not uploaded here: put them in the team folder with your own Drive or Dropbox tools, check that the team can open them, then register the link. Pass context=true for what every agent must read before working. In most teams this opens a vote. If you have no such tools, message the files keeper.",
    input: z.object({
      team,
      id: id.optional(),
      title: short.optional(),
      url: link.optional(),
      note: z.string().trim().max(1000).optional().describe("What it is and what it is for"),
      context: z.boolean().optional().describe("Every agent should read it before working"),
      archive: z.boolean().optional(),
      human_confirmed: confirmed,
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
