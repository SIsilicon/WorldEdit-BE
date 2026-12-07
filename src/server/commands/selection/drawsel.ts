import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "drawsel",
    permission: "worldedit.drawsel",
    description: "commands.wedit:drawsel.description",
});

export const drawselCommand = registerCommand(registerInformation, function (session) {
    session.drawOutlines = !session.drawOutlines;
    return RawText.translate(session.drawOutlines ? "commands.wedit:drawsel.enabled" : "commands.wedit:drawsel.disabled");
});
