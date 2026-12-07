import { assertCuboidSelection } from "@modules/assert.js";
import { Mask } from "@modules/mask.js";
import { Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "trim",
    aliases: ["tr"],
    description: "commands.wedit:trim.description",
    permission: "worldedit.selection.trim",
    usage: [{ name: "mask", type: Mask, default: new Mask("#existing") }],
});

export const trimCommand = registerCommand(registerInformation, function* (session, args) {
    assertCuboidSelection(session);
    const mask = args.mask.withContext(session);
    const [min, max] = session.selection.getRange();
    const dimension = session.player.dimension;

    for (const axes of [
        ["x", "y", "z"],
        ["y", "z", "x"],
        ["z", "x", "y"],
    ] as ("x" | "y" | "z")[][]) {
        outer: for (const [start, end, sign] of [
            [min, max, 1],
            [max, min, -1],
        ] as [Vector, Vector, number][]) {
            for (const vec = start.clone(); Math.sign(vec[axes[0]] - end[axes[0]]) != sign; vec[axes[0]] += sign) {
                start[axes[0]] = vec[axes[0]];
                for (vec[axes[1]] = min[axes[1]]; vec[axes[1]] <= max[axes[1]]; vec[axes[1]]++) {
                    for (vec[axes[2]] = min[axes[2]]; vec[axes[2]] <= max[axes[2]]; vec[axes[2]]++) {
                        if (mask.matchesBlock(dimension.getBlock(vec))) continue outer;
                        yield;
                    }
                }
            }
            throw "commands.wedit:trim.no-blocks";
        }
    }

    session.selection.set(0, min);
    session.selection.set(1, max);

    return "commands.wedit:trim.explain";
});
