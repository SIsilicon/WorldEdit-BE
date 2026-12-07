import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { VERSION } from "config.js";
import { PlayerSession } from "../../sessions.js";
import { Jobs } from "@modules/jobs.js";
import { printLocation } from "../../util.js";
import { RawText } from "@notbeer-api";

const debugToggleArgs = [{ flag: "d" }, { subName: "info" }, { subName: "on" }, { subName: "off" }, { subName: "_toggle", args: [] }] as const;

function debugInfo(session: PlayerSession) {
    const selection = session.selection;
    const range = selection.isEmpty ? undefined : selection.getRange();
    const volume = selection.isEmpty ? undefined : selection.getBlockCount();
    const points = selection.points;
    const lines = [
        `§8[Debug] §7Session info: ${session.player.name}`,
        `Dimension: ${session.player.dimension.id}`,
        `Debug chat: ${session.debugChat ? "on" : "off"}`,
        `Debug chat default: ${session.getDebugDefault() ? "on" : "off"}`,
        `Performance mode: ${session.performanceMode ? "on" : "off"}`,
        `Selection: ${selection.mode} | Outlines: ${selection.visible} | Complete: ${!!range}`,
    ];
    points.forEach((point, index) => {
        if (point) lines.push(`${index === 0 ? "Pos1" : `Pos2 #${index}`}: ${printLocation(point)}`);
    });
    if (range) lines.push(`Bounds: ${printLocation(range[0])} -> ${printLocation(range[1])}`);
    lines.push(
        `Selection volume: ${Number.isFinite(volume) ? `${volume} blocks${selection.isCuboid ? "" : " (approx.)"}` : "unavailable"}`,
        `Global mask: ${session.globalMask.toString()}`,
        `Global pattern: ${session.globalPattern.toString()}`,
        `Change limit: ${session.changeLimit === Infinity ? "unlimited" : session.changeLimit}`,
        `History recording: ${session.history.isRecording() ? "yes" : "no"}`,
        `Active jobs: ${Jobs.getJobsForSession(session).join(", ") || "none"}`,
        `Continuous strokes: ${session.continuousStrokes} | Include air: ${session.includeAir} | Include entities: ${session.includeEntities}`,
        `Clipboard: ${session.clipboard ? `${printLocation(session.clipboard.getSize())} size, ${session.clipboard.getVolume()} blocks` : "empty"}`
    );
    if (session.clipboard) {
        const transform = session.clipboardTransform;
        if (transform.originalLoc) lines.push(`Clipboard original location: ${printLocation(transform.originalLoc)} (${transform.originalDim ?? "unknown"})`);
        lines.push(`Clipboard rotation: ${printLocation(transform.rotation)} | Scale: ${printLocation(transform.scale)} | Offset: ${printLocation(transform.offset)}`);
    }
    return RawText.text(lines.join("\n"));
}

const registerInformation = defineCommandInfo({
    name: "worldedit",
    description: "commands.wedit:worldedit.description",
    usage: [{ subName: "version" }, { subName: "perf" }, { subName: "debug", args: debugToggleArgs }, { subName: "app" }],
    aliases: ["we"],
});

export const worldeditCommand = registerCommand(registerInformation, function (session, args) {
    if (args.version) {
        return RawText.translate("commands.wedit:worldedit.version").with(VERSION);
    } else if (args.perf) {
        session.performanceMode = !session.performanceMode;
        return RawText.translate(`commands.wedit:worldedit.perf.${session.performanceMode ? "enabled" : "disabled"}`);
    } else if (args.debug) {
        if (args.info) {
            if (args.d) throw RawText.translate("commands.generic.wedit:invalidFlag").with("d");
            return debugInfo(session);
        }
        session.debugChat = args.on || (!args.off && !session.debugChat);
        if (args.d) session.setDebugDefault(session.debugChat);
        const result = RawText.translate(`commands.wedit:worldedit.debug.${session.debugChat ? "enabled" : "disabled"}`);
        return args.d ? result.append("text", " (Saved as default)") : result;
    } else if (args.app) {
        return RawText.text("https://github.com/8Crafter-Studios/Bedrock-World-Editor");
    }
    return "";
});
