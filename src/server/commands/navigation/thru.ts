import { Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Cardinal } from "@modules/directions.js";
import { PlayerUtil } from "@modules/player_util.js";
import { getWorldHeightLimits } from "server/util.js";

const registerInformation = defineCommandInfo({
    name: "thru",
    permission: "worldedit.navigation.thru.command",
    description: "commands.wedit:thru.description",
});

export const thruCommand = registerCommand(registerInformation, function (session) {
    const player = session.player;
    const dimension = player.dimension;
    const limits = getWorldHeightLimits(dimension);
    const blockLoc = PlayerUtil.getBlockLocation(player);

    const dir = new Cardinal().getDirection(player);

    function isSpaceEmpty(loc: Vector) {
        return (loc.y < limits[0] || loc.y > limits[1] || dimension.getBlock(loc).isAir) && (loc.y + 1 < limits[0] || loc.y + 1 > limits[1] || dimension.getBlock(loc.offset(0, 1, 0)).isAir);
    }

    let testLoc = blockLoc.offset(dir.x, dir.y, dir.z);
    if (isSpaceEmpty(testLoc)) {
        throw "commands.wedit:thru.none";
    }

    let canGoThrough = false;
    for (let i = 0; i < (dir.y == 0 ? 3 : 4); i++) {
        testLoc = testLoc.offset(dir.x, dir.y, dir.z);
        if (isSpaceEmpty(testLoc)) {
            canGoThrough = true;
            break;
        }
    }

    if (canGoThrough) {
        player.teleport(testLoc.offset(0.5, 0, 0.5), { dimension });
        return "commands.wedit:thru.explain";
    } else {
        throw "commands.wedit:thru.obstructed";
    }
});
