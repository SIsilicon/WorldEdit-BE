import { PlayerUtil } from "@modules/player_util.js";
import { RawText, Vector, sleep } from "@notbeer-api";
import { getWorldHeightLimits } from "server/util.js";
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
    const dimension = player.dimension;
    const [minY, maxY] = getWorldHeightLimits(dimension);
    const isWithinHeight = (loc: Vector) => loc.y >= minY && loc.y <= maxY;

    let hit: Vector | undefined;
    try {
        hit = PlayerUtil.traceForBlock(player);
    } catch {
        hit = undefined;
    }

    const start = player.getHeadLocation();
    const dir = player.getViewDirection();
    const maxDistance = config.traceDistance;
    if (!hit || !isWithinHeight(hit) || !dimension.isChunkLoaded(hit)) {
        const epsilon = 1e-4;
        const maxSampleY = maxY + 1 - epsilon;

        let tMin = 0;
        let tMax = maxDistance;
        if (dir.y > 0) {
            tMin = Math.max(tMin, (minY - start.y) / dir.y);
            tMax = Math.min(tMax, (maxSampleY - start.y) / dir.y);
        } else if (dir.y < 0) {
            tMin = Math.max(tMin, (maxSampleY - start.y) / dir.y);
            tMax = Math.min(tMax, (minY - start.y) / dir.y);
        } else if (start.y < minY || start.y >= maxY + 1) {
            tMax = -1;
        }

        let lastLoadedPoint: Vector | undefined;
        if (tMin <= tMax) {
            const startPoint = Vector.add(start, Vector.mul(dir, tMin)).floor();
            if (isWithinHeight(startPoint) && dimension.isChunkLoaded(startPoint)) {
                lastLoadedPoint = startPoint;
            }

            let distance = tMin;
            while (distance < tMax) {
                const sampleDistance = Math.min(distance + epsilon, tMax);
                const sample = Vector.add(start, Vector.mul(dir, sampleDistance));
                const chunkSample = sample.floor();

                if (!isWithinHeight(chunkSample) || !dimension.isChunkLoaded(chunkSample)) break;

                const chunkMinX = Math.floor(sample.x / 16) * 16;
                const chunkMinZ = Math.floor(sample.z / 16) * 16;

                let tExitX = Infinity;
                if (dir.x > 0) tExitX = (chunkMinX + 16 - start.x) / dir.x;
                else if (dir.x < 0) tExitX = (chunkMinX - start.x) / dir.x;

                let tExitZ = Infinity;
                if (dir.z > 0) tExitZ = (chunkMinZ + 16 - start.z) / dir.z;
                else if (dir.z < 0) tExitZ = (chunkMinZ - start.z) / dir.z;

                const exitDistance = Math.min(tExitX, tExitZ, tMax);
                if (!Number.isFinite(exitDistance)) {
                    const endPoint = new Vector(start.x + dir.x * tMax, start.y + dir.y * tMax, start.z + dir.z * tMax).floor();
                    if (isWithinHeight(endPoint) && dimension.isChunkLoaded(endPoint)) lastLoadedPoint = endPoint;
                    break;
                }

                if (exitDistance <= distance + epsilon) {
                    distance += epsilon;
                    continue;
                }

                const segmentEnd = new Vector(start.x + dir.x * exitDistance, start.y + dir.y * exitDistance, start.z + dir.z * exitDistance).floor();
                if (!isWithinHeight(segmentEnd) || !dimension.isChunkLoaded(segmentEnd)) break;

                lastLoadedPoint = segmentEnd;
                distance = exitDistance;
            }
        }

        hit = lastLoadedPoint;
    }

    if (!hit || !isWithinHeight(hit)) {
        throw "commands.wedit:jumpto.none";
    }

    player.teleport(hit);
    while (!dimension.getBlock(hit)) yield sleep(1);
    runUnstuck(session);

    return RawText.translate("commands.wedit:jumpto.explain");
});
