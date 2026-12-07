import { assertHistoryNotRecording } from "@modules/assert.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Jobs } from "@modules/jobs.js";

const registerInformation = defineCommandInfo({
    name: "undo",
    aliases: ["u"],
    permission: "worldedit.history.undo",
    description: "commands.wedit:undo.description",
    usage: [{ name: "times", type: "int", range: [1, null], default: 1 }],
});

export const undoCommand = registerCommand(registerInformation, function* (session, args) {
    const history = session.history;
    assertHistoryNotRecording(history);
    let i: number;
    yield* Jobs.run(session, 1, function* () {
        const times = args.times;
        for (i = 0; i < times; i++) if (yield* history.undo()) break;
    });
    return RawText.translate(i == 0 ? "commands.wedit:undo.none" : "commands.wedit:undo.explain").with(`${i}`);
});
