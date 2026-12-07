import { PlayerUtil } from "@modules/player_util.js";
import { RawText, Vector, sleep } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { runUnstuck } from "./unstuck.js";
import config from "config.js";

const registerInformation = defineCommandInfo({
    name: "jumpto",
    permission: "worldedit.navigation.jumpto.command",
    description: "commands.wedit:jumpto.description",
    aliases: ["j"],
});

export const jumptoCommand = registerCommand(registerInformation, function* (session) {
    const player = session.player;
    let hit = PlayerUtil.traceForBlock(player);
    const start = player.getHeadLocation();
    const dir = player.getViewDirection();
    const maxDistance = config.traceDistance;
    if (!hit || !player.dimension.isChunkLoaded(hit)) {
        let lastLoadedPoint = Vector.from(start).floor();
        let distance = 0;
        const epsilon = 1e-4;

        while (distance < maxDistance) {
            const sampleDistance = Math.min(distance + epsilon, maxDistance);
            const sample = Vector.add(start, Vector.mul(dir, sampleDistance));
            const chunkSample = sample.floor();

            if (!player.dimension.isChunkLoaded(chunkSample)) break;

            const chunkMinX = Math.floor(sample.x / 16) * 16;
            const chunkMinZ = Math.floor(sample.z / 16) * 16;

            let tExitX = Infinity;
            if (dir.x > 0) tExitX = (chunkMinX + 16 - start.x) / dir.x;
            else if (dir.x < 0) tExitX = (chunkMinX - start.x) / dir.x;

            let tExitZ = Infinity;
            if (dir.z > 0) tExitZ = (chunkMinZ + 16 - start.z) / dir.z;
            else if (dir.z < 0) tExitZ = (chunkMinZ - start.z) / dir.z;

            const exitDistance = Math.min(tExitX, tExitZ, maxDistance);
            if (!Number.isFinite(exitDistance)) {
                const endPoint = new Vector(start.x + dir.x * maxDistance, start.y + dir.y * maxDistance, start.z + dir.z * maxDistance).floor();
                if (player.dimension.isChunkLoaded(endPoint)) lastLoadedPoint = endPoint;
                break;
            }

            if (exitDistance <= distance + epsilon) {
                distance += epsilon;
                continue;
            }

            const segmentEnd = new Vector(start.x + dir.x * exitDistance, start.y + dir.y * exitDistance, start.z + dir.z * exitDistance).floor();
            if (!player.dimension.isChunkLoaded(segmentEnd)) break;

            lastLoadedPoint = segmentEnd;
            distance = exitDistance;
        }

        hit = lastLoadedPoint;
    }
    player.teleport(hit);
    while (!player.dimension.getBlock(hit)) yield sleep(1);
    runUnstuck(session);

    return RawText.translate("commands.wedit:jumpto.explain");
});
