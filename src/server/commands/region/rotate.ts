import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { RawText, Vector } from "@notbeer-api";
import { assertClipboard } from "@modules/assert.js";
import { transformSelection } from "./transform_func.js";
import { Jobs } from "@modules/jobs.js";

const registerInformation = defineCommandInfo({
    name: "rotate",
    aliases: ["rot"],
    permission: "worldedit.region.rotate",
    description: "commands.wedit:rotate.description",
    usage: [{ flag: "o" }, { flag: "w" }, { flag: "s" }, { name: "rotate", type: "int" }, { name: "rotateX", type: "int", default: 0 }, { name: "rotateZ", type: "int", default: 0 }],
});

export const rotateCommand = registerCommand(registerInformation, function* (session, args) {
    let blockCount = 0;
    const rotation = new Vector(args.rotateX, args.rotate, args.rotateZ);

    if (args.w) {
        yield* Jobs.run(session, 4, transformSelection(session, args, { rotation }));
        blockCount = session.selection.getBlockCount();
    } else {
        assertClipboard(session);

        // TODO: Get -o flag working for clipboard rotations again
        // if (!args.o) {
        //     session.clipboardTransform.offset = session.clipboardTransform.offset.rotate(args.rotate, "y");
        // }
        session.clipboardTransform.rotation = session.clipboardTransform.rotation.add(rotation);
        blockCount = session.clipboard.getVolume();
    }

    return RawText.translate("commands.wedit:rotate.explain").with(blockCount);
});
