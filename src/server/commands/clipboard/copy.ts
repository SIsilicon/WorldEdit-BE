import { assertCuboidSelection } from "@modules/assert.js";
import { JobFunction, Jobs } from "@modules/jobs.js";
import { Mask } from "@modules/mask.js";
import { RawText, Vector } from "@notbeer-api";
import { BlockPermutation, Block } from "@minecraft/server";
import { PlayerSession } from "../../sessions.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { RegionBuffer } from "@modules/region_buffer.js";
import type { commandArguments } from "library/@types/classes/CommandBuilder.js";

const registerInformation = defineCommandInfo({
    name: "copy",
    permission: "worldedit.clipboard.copy",
    description: "commands.wedit:copy.description",
    usage: [{ flag: "a" }, { flag: "e" }, { flag: "m", name: "mask", type: Mask }],
});

/**
 * Copies a region into a buffer. When performed in a job, takes 1 step to execute.
 * @param session The session whose player is running this command
 * @param args The command arguments that change how the copying will happen
 * @param toClipboard Whether the created buffer is set to the session's clipboard.
 */
type CopyArgs = commandArguments<typeof registerInformation.usage>;

export function* copy(session: PlayerSession, args: CopyArgs, toClipboard: boolean): Generator<JobFunction | Promise<unknown>, RegionBuffer> {
    assertCuboidSelection(session);
    const player = session.player;
    const [start, end] = session.selection.getRange();
    const sourceMin = start.clone();
    const sourceMax = end.clone();
    const sourceDimensionId = player.dimension.id;
    const sourceOrigin = session.getPlacementPosition().clone();

    const includeEntities = args.e;
    const includeAir = !args.a;
    const mask = args.m?.withContext(session);

    const airBlock = BlockPermutation.resolve("minecraft:air");
    const filter = mask || !includeAir;

    yield Jobs.nextStep("commands.wedit:copy.copying");
    const blocks = (block: Block) => {
        const isAir = block.isAir;
        const willBeAir = isAir || (mask ? !mask.matchesBlock(block) : false);
        if (includeAir && mask && !isAir && willBeAir) return airBlock;
        else if (!includeAir && willBeAir) return false;
        return true;
    };

    const buffer = yield* session.createRegion(start, end, { includeEntities, modifier: filter ? blocks : undefined });
    if (!buffer) return undefined;

    if (toClipboard) {
        session.clipboard = buffer;
        session.setCopiedRegion(buffer, sourceMin, sourceMax, sourceDimensionId, sourceOrigin);
        session.clipboardTransform = {
            rotation: Vector.ZERO,
            scale: Vector.ONE,
            originalLoc: start,
            originalDim: sourceDimensionId,
            offset: Vector.sub(start, sourceOrigin.offset(0.5, 0.5, 0.5)),
        };
    }

    return buffer;
}

export const copyCommand = registerCommand(registerInformation, function* (session, args) {
    assertCuboidSelection(session);
    if (!(yield* Jobs.run(session, 1, copy(session, args, true)))) throw RawText.translate("commands.generic.wedit:commandFail");
    return RawText.translate("commands.wedit:copy.explain").with(`${session.clipboard.getVolume()}`);
});
