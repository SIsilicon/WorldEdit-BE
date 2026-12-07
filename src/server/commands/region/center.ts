import { assertSelection } from "@modules/assert.js";
import { Jobs } from "@modules/jobs.js";
import { RawText, Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { CuboidShape } from "server/shapes/cuboid.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "center",
    permission: "worldedit.region.center",
    description: "commands.wedit:center.description",
    usage: [{ name: "pattern", type: Pattern }],
    aliases: ["middle"],
});

export const centerCommand = registerCommand(registerInformation, function* (session, args) {
    assertSelection(session);
    const range = session.selection.getRange();
    const center = Vector.add(range[0], range[1]).mul(0.5);
    const [start, end] = [center.floor().floor(), center.ceil().floor()];

    const shape = new CuboidShape(...Vector.sub(end, start).add(1).toArray());
    const count = yield* Jobs.run(session, 2, shape.generate(start, args.pattern, null, session));
    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
});
