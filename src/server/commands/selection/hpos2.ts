import { PlayerUtil } from "@modules/player_util.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { setPos2 } from "./pos2.js";

const registerInformation = defineCommandInfo({
    name: "hpos2",
    permission: "worldedit.selection.hpos",
    description: "commands.wedit:hpos2.description",
});

export const hpos2Command = registerCommand(registerInformation, function (session) {
    const hit = PlayerUtil.traceForBlock(session.player);
    if (!hit) throw "commands.wedit:jumpto.none";
    return setPos2(session, hit);
});
