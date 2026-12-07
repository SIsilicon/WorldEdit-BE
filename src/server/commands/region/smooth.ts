import { assertSelection } from "@modules/assert.js";
import { Jobs } from "@modules/jobs.js";
import { Mask } from "@modules/mask.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { smooth } from "./heightmap_func.js";

const registerInformation = defineCommandInfo({
    name: "smooth",
    aliases: ["sm"],
    permission: "worldedit.region.smooth",
    description: "commands.wedit:smooth.description",
    usage: [
        { name: "iterations", type: "int", range: [1, null], default: 1 },
        { name: "mask", type: Mask, default: new Mask() },
    ],
});

export const smoothCommand = registerCommand(registerInformation, function* (session, args) {
    assertSelection(session);
    const [shape, loc] = session.selection.getShape();
    const count = yield* Jobs.run(session, 2 + args.iterations * 2, smooth(session, args.iterations, shape, loc, args.mask, null));
    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
});
