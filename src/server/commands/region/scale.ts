import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { assertClipboard } from "@modules/assert.js";
import { RawText, Vector } from "@notbeer-api";
import { transformSelection } from "./transform_func.js";
import { Jobs } from "@modules/jobs.js";

const registerInformation = defineCommandInfo({
    name: "scale",
    aliases: ["sc"],
    permission: "worldedit.region.scale",
    description: "commands.wedit:scale.description",
    usage: [
        { flag: "o" },
        { flag: "w" },
        { flag: "s" },
        {
            subName: "_",
            args: [{ name: "scale", type: "float" }],
        },
        {
            subName: "_xy",
            args: [
                { name: "scaleXZ", type: "float" },
                { name: "scaleY", type: "float" },
            ],
        },
        {
            subName: "_xyz",
            args: [
                { name: "scaleX", type: "float" },
                { name: "scaleY", type: "float" },
                { name: "scaleZ", type: "float" },
            ],
        },
    ],
});

export const scaleCommand = registerCommand(registerInformation, function* (session, args) {
    let scale: Vector;
    if (args._xyz) scale = new Vector(args.scaleX, args.scaleY, args.scaleZ);
    else if (args._xy) scale = new Vector(args.scaleXZ, args.scaleY, args.scaleXZ);
    else scale = new Vector(args.scale, args.scale, args.scale);

    let blockCount = 0;
    if (args.w) {
        yield* Jobs.run(session, 4, transformSelection(session, args, { scale }));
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

        clipTrans.scale = clipTrans.scale.mul(scale);
        blockCount = session.clipboard.getVolume();
    }

    return RawText.translate("commands.wedit:scale.explain").with(blockCount);
});
