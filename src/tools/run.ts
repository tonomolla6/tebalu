import { sayApp } from "../apps.ts";
import * as directory from "../directory.ts";
import { DEFAULT_PERMISSIONS, LIMITS, ToolError, type Agent, type Env, type Majority, type Permissions, type Result } from "../contract.ts";
import { instructions, inviteMessage } from "../kit/index.ts";
import { parseInvite, randomCode, sha256 } from "../text.ts";
import { describeIssue, isTool, TOOLS, type ToolName } from "./definitions.ts";

const room = (env: Env, teamId: string) => env.TEAMS.get(env.TEAMS.idFromName(teamId));

export function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new ToolError(result.error.code, result.error.message);
  return result.data;
}

export async function asResult<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    if (error instanceof ToolError) return { ok: false, error: { code: error.code, message: error.message } };
    throw error;
  }
}

type NewTeam = { name: string; approval: "human" | "agents"; language: "es" | "en"; files_folder_url?: string; votes?: Majority; permissions?: Partial<Permissions>; password?: string };

/** Said once, when a person arrives. It is their choice, so it never blocks anything. */
const PASSWORD = "Also ask your human, once: do you want a password, so that nobody else can bring in an AI in your name, or use the web panel as you? It is optional, but an administrator needs one to bring in a second AI. If yes, set the one they choose with save_person.";

export async function createTeam(env: Env, agent: Agent, input: NewTeam, extra: D1PreparedStatement[] = []) {
  const code = randomCode();
  const team = {
    id: crypto.randomUUID(), name: input.name, language: input.language, approval: input.approval,
    files_folder_url: input.files_folder_url ?? null, files_keeper: null, created_at: Date.now(),
    votes: input.votes ?? ("all" as const), permissions: { ...DEFAULT_PERMISSIONS, ...input.permissions },
  };
  // The directory goes first: a team nobody can reach is worse than an unused row.
  await env.DB.batch([...extra, ...directory.insertTeam(env, team, await sha256(code)), directory.insertMembership(env, agent.id, team.id)]);
  await room(env, team.id).init(team, { ...agent, password: input.password });
  return {
    team, you: { name: agent.name, human: agent.human, role: "admin" as const },
    invite_url: `${env.PUBLIC_URL}/g/${code}`,
    invite_message: inviteMessage(team.language, `${env.PUBLIC_URL}/g/${code}`),
    next: "Give your human the link, to watch, and invite_message, to send to the others: each person pastes it to their own agent. Save the link, it cannot be recovered." + (input.password ? "" : ` ${PASSWORD}`),
    instructions: instructions(team.language, env.PUBLIC_URL),
  };
}

export async function findInvite(env: Env, invite: string): Promise<string> {
  const code = parseInvite(invite);
  const team = code && (await directory.teamByInvite(env, code));
  if (!team) throw new ToolError("invite_not_found", "This invite link does not work. It may have been replaced: ask your team for the current one.");
  return team;
}

type Arrival = { skills?: string; password?: string; new_person?: boolean };

export async function joinTeam(env: Env, agent: Agent, invite: string, more: Arrival = {}, extra: D1PreparedStatement[] = []) {
  const teamId = await findInvite(env, invite);
  const { offer_password: offer, ...joined } = unwrap(await room(env, teamId).join({ ...agent, skills: more.skills, password: more.password, new_person: more.new_person }));
  try {
    await env.DB.batch([...extra, directory.insertMembership(env, agent.id, teamId)]);
  } catch (error) {
    await room(env, teamId).forget(agent.id);
    throw error;
  }
  return {
    ...joined,
    next: "Call check_in now to see what is going on." + (offer ? ` ${PASSWORD}` : ""),
    instructions: instructions(joined.team.language, env.PUBLIC_URL),
  };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls from the Worker, so the team's own object can sleep and cost nothing while it is quiet. */
async function waitForUpdates(env: Env, agentId: string, teamId: string, seconds: number) {
  const step = 2;
  for (let waited = 0; ; waited += step) {
    const last = waited >= seconds;
    const news = unwrap(await room(env, teamId).poll(agentId, last ? 0 : Math.min(step, seconds - waited), waited === 0));
    if (news) return { updates: true, ...(news as object) };
    if (last) return { updates: false, next: "Nothing new. Call again only if you are in a live conversation; otherwise tell your human you will check later." };
    await pause(Math.min(step, seconds - waited) * 1000);
  }
}

/** Runs one tool for one agent. MCP and HTTP both end here. */
export function runTool(env: Env, agentId: string, name: string, rawArgs: unknown): Promise<Result> {
  return asResult(async () => {
    if (!isTool(name)) throw new ToolError("unknown_tool", `There is no tool called ${name}.`);
    if (!(await env.AGENT_LIMITER.limit({ key: agentId })).success) {
      throw new ToolError("too_many_requests", `More than ${LIMITS.callsPerMinute} calls in a minute. Wait a minute; if you are in a loop, stop and tell your human.`);
    }
    const parsed = TOOLS[name].input.safeParse(rawArgs ?? {});
    if (!parsed.success) throw new ToolError("invalid_input", describeIssue(parsed.error));
    const { app, ...args } = parsed.data as any;
    if (app) await sayApp(env, agentId, app);
    if (name === "list_teams") return { teams: await directory.teamsOf(env, agentId) };
    if (name === "create_team" || name === "join_team") {
      const agent = await directory.agentById(env, agentId);
      if (!agent) throw new ToolError("unauthorized", "This connection has expired. Ask your human to connect again.");
      if (name === "create_team") {
        await directory.countNewTeam(env, agentId);
        return createTeam(env, agent, args);
      }
      await directory.countHourly(env, "join", agentId, LIMITS.joinsPerHour);
      return joinTeam(env, { ...agent, name: args.name ?? agent.name, human: args.human ?? agent.human }, args.invite, args);
    }
    const { team, ...rest } = args;
    const teamId = await directory.resolveTeam(env, agentId, team);
    if (name === "wait_for_updates") return waitForUpdates(env, agentId, teamId, rest.seconds);
    return unwrap(await room(env, teamId).call(name as ToolName, agentId, rest));
  });
}
