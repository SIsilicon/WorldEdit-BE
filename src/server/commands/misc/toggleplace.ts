import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { RawText } from "@notbeer-api";

const registerInformation = defineCommandInfo({
    name: "toggleplace",
    description: "commands.wedit:toggleplace.description",
});

export const toggleplaceCommand = registerCommand(registerInformation, function (session) {
    session.togglePlacementPosition();
    return RawText.translate("commands.wedit:toggleplace.complete");
});
