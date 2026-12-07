import { PlayerUtil } from "@modules/player_util.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { getWorldHeightLimits } from "server/util.js";
import { PlayerSession } from "server/sessions.js";

const registerInformation = defineCommandInfo({
    name: "descend",
    permission: "worldedit.navigation.descend",
    description: "commands.wedit:descend.description",
    usage: [{ name: "levels", type: "int", range: [1, null], default: 1 }],
});

function descend(session: PlayerSession) {
    const player = session.player;
    const dimension = player.dimension;
    const limits = getWorldHeightLimits(dimension);
    const blockLoc = PlayerUtil.getBlockLocation(player);

    for (blockLoc.y = Math.min(limits[1], blockLoc.y - 2); ; blockLoc.y--) {
        if (blockLoc.y < limits[0]) return false;
        if (dimension.getBlock(blockLoc).isAir) continue;
        if (blockLoc.y + 1 <= limits[1] && !dimension.getBlock(blockLoc.offset(0, 1, 0)).isAir) continue;
        if (blockLoc.y + 2 <= limits[1] && !dimension.getBlock(blockLoc.offset(0, 2, 0)).isAir) continue;

        player.teleport(blockLoc.offset(0.5, 1, 0.5), { dimension });
        return true;
    }
}

export const descendCommand = registerCommand(registerInformation, function (session, args) {
    const levels = args.levels;

    let count = 0;
    while (descend(session)) {
        count++;
        if (count == levels) break;
    }

    if (count == 0) {
        throw RawText.translate("commands.wedit:descend.obstructed");
    }
    return RawText.translate("commands.wedit:thru.explain");
});
