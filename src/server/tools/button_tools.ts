/* eslint-disable @typescript-eslint/no-unused-vars */
import { Player } from "@minecraft/server";
import { everyCall, regionSize, Server, Vector } from "@notbeer-api";
import { PlayerSession } from "../sessions.js";
import { Tool } from "./base_tool.js";
import { Tools } from "./tool_manager.js";
import { CuboidShape } from "server/shapes/cuboid.js";
import { copyCommand } from "server/commands/clipboard/copy.js";
import { cutCommand } from "server/commands/clipboard/cut.js";
import { pasteCommand } from "server/commands/clipboard/paste.js";
import { undoCommand } from "server/commands/history/undo.js";
import { redoCommand } from "server/commands/history/redo.js";
import { rotateCommand } from "server/commands/region/rotate.js";
import { flipCommand } from "server/commands/region/flip.js";

const outlines = new WeakMap<PlayerSession, { lazyCall: (cb: () => any) => void }>();

interface PreviewPaste {
    tick: typeof previewPaste;
}

function clipboardArguments(session: PlayerSession): Parameters<typeof copyCommand>[1] {
    return { a: session.includeAir ? undefined : true, e: session.includeEntities ? true : undefined, m: session.globalMask };
}

abstract class CommandButton extends Tool {
    abstract readonly command: (player: Player, args: Record<string, never>, options?: { toActionBar?: boolean }) => unknown;

    use(player: Player, session: PlayerSession) {
        this.command(player, {}, { toActionBar: true });
    }
}

class CutTool extends CommandButton {
    command = cutCommand;
    permission = "worldedit.clipboard.cut";

    use(player: Player, session: PlayerSession) {
        this.command(player, clipboardArguments(session), { toActionBar: true });
    }
}
Tools.register(CutTool, "cut", "wedit:cut_button");

class CopyTool extends CommandButton {
    command = copyCommand;
    permission = "worldedit.clipboard.copy";

    use(player: Player, session: PlayerSession) {
        this.command(player, clipboardArguments(session), { toActionBar: true });
    }
}
Tools.register(CopyTool, "copy", "wedit:copy_button");

class PasteTool extends CommandButton implements PreviewPaste {
    command = pasteCommand;
    permission = "worldedit.clipboard.paste";

    use(player: Player, session: PlayerSession) {
        this.command(player, { s: true }, { toActionBar: true });
    }

    outlines = new WeakMap();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tick = <any>previewPaste;
}
Tools.register(PasteTool, "paste", "wedit:paste_button");

class UndoTool extends CommandButton {
    command = undoCommand;
    permission = "worldedit.history.undo";
}
Tools.register(UndoTool, "undo", "wedit:undo_button");

class RedoTool extends CommandButton {
    command = redoCommand;
    permission = "worldedit.history.redo";
}
Tools.register(RedoTool, "redo", "wedit:redo_button");

class RotateCWTool extends Tool implements PreviewPaste {
    permission = "worldedit.region.rotate";

    use(player: Player, session: PlayerSession) {
        rotateCommand(player, { rotate: 90, o: Server.player.isSneaking(player) ? true : undefined }, { toActionBar: true });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tick = <any>previewPaste;
}
Tools.register(RotateCWTool, "rotate_cw", "wedit:rotate_cw_button");

class RotateCCWTool extends Tool implements PreviewPaste {
    permission = "worldedit.region.rotate";

    use(player: Player, session: PlayerSession) {
        rotateCommand(player, { rotate: -90, o: Server.player.isSneaking(player) ? true : undefined }, { toActionBar: true });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tick = <any>previewPaste;
}
Tools.register(RotateCCWTool, "rotate_ccw", "wedit:rotate_ccw_button");

class FlipTool extends Tool implements PreviewPaste {
    permission = "worldedit.region.flip";

    use(player: Player, session: PlayerSession) {
        flipCommand(player, { o: Server.player.isSneaking(player) ? true : undefined }, { toActionBar: true });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tick = <any>previewPaste;
}
Tools.register(FlipTool, "flip", "wedit:flip_button");

class SpawnGlassTool extends Tool {
    use(player: Player) {
        Server.queueCommand("setblock ~~~ glass", player);
    }
}
Tools.register(SpawnGlassTool, "spawn_glass", "wedit:spawn_glass");

class ConfigTool extends Tool {
    use(player: Player, session: PlayerSession) {
        session.enterSettings();
    }
}
Tools.register(ConfigTool, "config", "wedit:config_button");

function* previewPaste(player: Player, session: PlayerSession): Generator<void> {
    if (!session.clipboard || !session.drawOutlines) return;

    if (!outlines.has(session)) outlines.set(session, { lazyCall: everyCall(8) });
    const [pasteStart, pasteEnd] = session.clipboard.getBounds(Vector.from(player.location).floor().add(0.5), session.clipboardTransform);
    const size = regionSize(pasteStart, pasteEnd);
    const shape = new CuboidShape(...size.toArray());
    outlines.get(session)!.lazyCall(() => shape.draw(player, pasteStart));
    yield;
}
