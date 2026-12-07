import { PlayerUtil } from "@modules/player_util.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { getWorldHeightLimits } from "server/util.js";

const registerInformation = defineCommandInfo({
    name: "ceil",
    permission: "worldedit.navigation.ceiling",
    description: "commands.wedit:ceiling.description",
    usage: [{ name: "clearance", type: "int", range: [0, null], default: 0 }],
});

export const ceilCommand = registerCommand(registerInformation, function (session, args) {
    let clearance = args.clearance;
    const player = session.player;
    const dimension = player.dimension;
    const limits = getWorldHeightLimits(dimension);
    const blockLoc = PlayerUtil.getBlockLocation(player).offset(0, 2, 0);

    for (let i = 0; ; i++, blockLoc.y++) {
        if (blockLoc.y > limits[1]) {
            throw RawText.translate("commands.wedit:ascend.obstructed");
        }
        if (blockLoc.y >= limits[0] && !dimension.getBlock(blockLoc).isAir) {
            if (clearance > i) clearance = i;
            break;
        }
    }

    blockLoc.y -= clearance + 3;
    if (blockLoc.y >= limits[0] && blockLoc.y <= limits[1]) {
        const block = dimension.getBlock(blockLoc);
        if (block.isAir) block.setType("minecraft:glass");
    }

    player.teleport(blockLoc.offset(0.5, 1, 0.5), { dimension });
    return RawText.translate("commands.wedit:up.explain");
});
