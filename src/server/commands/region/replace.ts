import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Jobs } from "@modules/jobs.js";
import { assertSelection } from "@modules/assert.js";
import { RawText } from "@notbeer-api";
import { Pattern } from "@modules/pattern.js";

import { Mask } from "@modules/mask.js";

const registerInformation = defineCommandInfo({
    name: "replace",
    aliases: ["r", "repalce"], // common typo that i do half the time so im adding it as an alias
    permission: "worldedit.region.replace",
    description: "commands.wedit:replace.description",
    usage: [
        { name: "mask", type: Mask },
        { name: "pattern", type: Pattern },
    ],
});

export const replaceCommand = registerCommand(registerInformation, function* (session, args) {
    assertSelection(session);
    const [shape, loc] = session.selection.getShape();
    const count = yield* Jobs.run(session, 2, shape.generate(loc, args.pattern, args.mask, session));
    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
});
