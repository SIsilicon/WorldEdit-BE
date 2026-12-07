import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "clearclipboard",
    aliases: ["cc"],
    permission: "worldedit.clipboard.clear",
    description: "commands.wedit:clearclipboard.description",
});

export const clearclipboardCommand = registerCommand(registerInformation, function (session) {
    session.clipboard = undefined;
    return "commands.wedit:clearclipboard.explain";
});
