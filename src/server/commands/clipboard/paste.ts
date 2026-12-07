import { assertClipboard } from "@modules/assert";
import { Jobs } from "@modules/jobs.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { RegionLoadOptions } from "@modules/region_buffer.js";
import { Mask } from "@modules/mask.js";

const registerInformation = defineCommandInfo({
    name: "paste",
    aliases: ["p"],
    permission: "worldedit.clipboard.paste",
    description: "commands.wedit:paste.description",
    usage: [{ flag: "o" }, { flag: "s" }, { flag: "n" }, { flag: "m", name: "mask", type: Mask }],
});

export const pasteCommand = registerCommand(registerInformation, function* (session, args) {
    assertClipboard(session);

    const player = session.player;
    const setSelection = args.s || args.n;
    const pasteOriginal = args.o;
    const pasteContent = !args.n;

    let pasteFrom = session.getPlacementPosition().add(0.5);
    let transform: RegionLoadOptions = session.clipboardTransform;
    if (pasteOriginal) {
        if (session.clipboardTransform.originalDim != player.dimension.id || !session.clipboardTransform.originalLoc) throw "commands.wedit:paste.noOriginal";
        pasteFrom = session.clipboardTransform.originalLoc;
        transform = {};
    }
    const [pasteStart, pasteEnd] = session.clipboard.getBounds(pasteFrom, transform);

    const history = session.history;
    const record = history.record();
    yield* Jobs.run(session, 1, function* () {
        try {
            if (pasteContent) {
                yield* history.trackRegion(record, pasteStart, pasteEnd);
                yield Jobs.nextStep("commands.wedit:paste.pasting");
                yield* session.clipboard.load(pasteFrom, player.dimension, { ...transform, mask: args.m?.withContext(session) });
            }
            if (setSelection) {
                history.trackSelection(record);
                session.selection.mode = session.selection.mode == "extend" ? "extend" : "cuboid";
                session.selection.set(0, pasteStart);
                session.selection.set(1, pasteEnd);
            }
            yield* history.commit(record);
        } catch (e) {
            history.cancel(record);
            throw e;
        }
    });
    if (pasteContent) {
        return RawText.translate("commands.wedit:paste.explain").with(`${session.clipboard.getVolume()}`);
    }
    return "";
});
