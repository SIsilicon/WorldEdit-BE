import { PlayerUtil } from "@modules/player_util.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { setPos1 } from "./pos1.js";

const registerInformation = defineCommandInfo({
    name: "hpos1",
    permission: "worldedit.selection.hpos",
    description: "commands.wedit:hpos1.description",
});

export const hpos1Command = registerCommand(registerInformation, function (session) {
    const hit = PlayerUtil.traceForBlock(session.player);
    if (!hit) throw "commands.wedit:jumpto.none";
    return setPos1(session, hit);
});
