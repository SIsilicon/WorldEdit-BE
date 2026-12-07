import { assertSelection } from "@modules/assert.js";
import { Jobs } from "@modules/jobs.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "faces",
    aliases: ["face", "f"],
    permission: "worldedit.region.faces",
    description: "commands.wedit:faces.description",
    usage: [
        { name: "pattern", type: Pattern },
        { name: "mask", type: Mask, default: new Mask() },
    ],
});

export const facesCommand = registerCommand(registerInformation, function* (session, args) {
    assertSelection(session);
    const [shape, loc] = session.selection.getShape();
    const count = yield* Jobs.run(session, 2, shape.generate(loc, args.pattern, args.mask, session, { hollow: true }));
    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
});
