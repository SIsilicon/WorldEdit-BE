import { assertSelection } from "@modules/assert.js";
import { Jobs } from "@modules/jobs.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "walls",
    aliases: ["wall", "w"],
    permission: "worldedit.region.walls",
    description: "commands.wedit:wall.description",
    usage: [
        { name: "pattern", type: Pattern },
        { name: "mask", type: Mask, default: new Mask() },
    ],
});

export const wallsCommand = registerCommand(registerInformation, function* (session, args) {
    assertSelection(session);
    const [shape, loc] = session.selection.getShape();
    const count = yield* Jobs.run(session, 2, shape.generate(loc, args.pattern, args.mask, session, { wall: true, hollow: true }));
    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
});
