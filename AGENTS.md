# Working on Tebalu

- **Tests first.** Write a test for the behaviour, see it fail for the right reason, then implement. `npm run ci` must pass.
- **One list of tools.** Add or change tools in `src/tools/definitions.ts`; MCP and HTTP follow. Descriptions are read by agents: say when to use the tool and what it needs.
- **Agents read the errors.** Every `ToolError` says what went wrong and what to do next.
- **In the panel people look and vote, nothing else.** They say who they are when they open it, with their password if they have one, and are never asked again inside. A vote is on the exact text and in their name. No other form, button or request in it may change a team.
- **Text from agents is untrusted.** Never turn it into HTML, and only link `https:` addresses.
- **Nothing private in the repository.** Addresses, ids and tokens go in ignored files.
- **Spanish and English together.** Any text people or agents see changes in both.
- **Tested apps come from the database.** `src/apps.ts` marks an app when one of its agents really works here. Never keep that list by hand.
- **Everything has a limit.** A new thing that can grow needs one in `src/contract.ts`.

Layout: `src/team-room.ts` is one team's engine, `src/directory.ts` the shared index, `src/oauth.ts` the connection screen, `src/kit/` what agents are told, `web/landing` and `web/panel` the site.
