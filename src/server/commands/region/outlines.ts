import { assertCuboidSelection } from "@modules/assert.js";
import { Jobs } from "@modules/jobs.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "outlines",
    permission: "worldedit.region.outlines",
    description: "commands.wedit:outlines.description",
    usage: [
        { name: "pattern", type: Pattern },
        { name: "mask", type: Mask, default: new Mask() },
    ],
});

export const outlinesCommand = registerCommand(registerInformation, function* (session, args) {
    assertCuboidSelection(session);

    const [shape, loc] = session.selection.getShape();

    const count = yield* Jobs.run(session, 2, shape.generate(loc, args.pattern, args.mask, session, { edges: true }));

    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
});
