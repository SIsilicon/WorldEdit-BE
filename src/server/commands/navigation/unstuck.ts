import { PlayerUtil } from "@modules/player_util.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { getWorldHeightLimits } from "server/util.js";
import type { PlayerSession } from "server/sessions.js";

const registerInformation = defineCommandInfo({
    name: "unstuck",
    permission: "worldedit.navigation.unstuck",
    description: "commands.wedit:unstuck.description",
    aliases: ["!"],
});

export function runUnstuck(session: PlayerSession) {
    const player = session.player;
    const dimension = player.dimension;
    const limits = getWorldHeightLimits(dimension);
    const blockLoc = PlayerUtil.getBlockLocation(player);

    for (blockLoc.y = Math.max(limits[0], blockLoc.y); ; blockLoc.y++) {
        if (blockLoc.y <= limits[1] && !dimension.getBlock(blockLoc).isAir) continue;
        if (blockLoc.y + 1 <= limits[1] && !dimension.getBlock(blockLoc.offset(0, 1, 0)).isAir) continue;

        player.teleport(blockLoc.offset(0.5, 0, 0.5), { dimension });
        return RawText.translate("commands.wedit:unstuck.explain");
    }
}

export const unstuckCommand = registerCommand(registerInformation, runUnstuck);
