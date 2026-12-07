import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { assertClipboard } from "@modules/assert.js";
import { Cardinal, CardinalDirection } from "@modules/directions.js";
import { RawText, Vector } from "@notbeer-api";
import { transformSelection } from "./transform_func.js";
import { Jobs } from "@modules/jobs.js";

const registerInformation = defineCommandInfo({
    name: "flip",
    aliases: ["fl"],
    permission: "worldedit.region.flip",
    description: "commands.wedit:flip.description",
    usage: [{ flag: "o" }, { flag: "w" }, { flag: "s" }, { name: "direction", type: Cardinal, default: new Cardinal(CardinalDirection.Left) }],
});

export const flipCommand = registerCommand(registerInformation, function* (session, args) {
    const dir: Vector = args.direction.getDirection(session.player);
    const flip = Vector.ONE;
    if (dir.x) flip.x *= -1;
    if (dir.y) flip.y *= -1;
    if (dir.z) flip.z *= -1;

    let blockCount = 0;
    if (args.w) {
        yield* Jobs.run(session, 4, transformSelection(session, args, { scale: flip }));
        blockCount = session.selection.getBlockCount();
    } else {
        assertClipboard(session);
        const clipTrans = session.clipboardTransform;

        // TODO: Get -o flag working for clipboard flips again
        // if (!args.o) {
        //     if (Math.abs(dir.x)) {
        //         clipTrans.offset.x *= -1;
        //     } else if (Math.abs(dir.z)) {
        //         clipTrans.offset.z *= -1;
        //     }
        // }

        clipTrans.scale = clipTrans.scale.mul(flip);
        blockCount = session.clipboard.getVolume();
    }

    return RawText.translate("commands.wedit:flip.explain").with(blockCount);
});
