import { assertSelection } from "@modules/assert.js";
import { JobFunction, Jobs } from "@modules/jobs.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { PlayerSession } from "../../sessions.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "set",
    aliases: ["s"],
    permission: "worldedit.region.set",
    description: "commands.wedit:set.description",
    usage: [{ name: "pattern", type: Pattern }],
});

/**
 * Set a region of blocks regardless of the current global mask
 * @return number of blocks set
 */
export function* set(session: PlayerSession, pattern: Pattern, mask?: Mask, recordHistory = false): Generator<JobFunction | Promise<unknown>, number> {
    const [shape, loc] = session.selection.getShape();
    const changed = yield* shape.generate(loc, pattern, mask, session, { recordHistory, ignoreGlobalMask: true });
    return changed;
}

export const setCommand = registerCommand(registerInformation, function* (session, args) {
    assertSelection(session);
    const count = yield* Jobs.run(session, 2, set(session, args.pattern, null, true));
    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
});
