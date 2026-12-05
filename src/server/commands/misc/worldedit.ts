import { registerCommand } from "../register_commands.js";
import { VERSION } from "config.js";
import { PlayerSession } from "../../sessions.js";
import { Jobs } from "@modules/jobs.js";
import { printLocation } from "../../util.js";
import { RawText } from "@notbeer-api";
import { CommandInfo } from "@notbeer-api";

const debugToggleArgs = [{ flag: "d" }, { subName: "on" }, { subName: "off" }, { subName: "_toggle", args: [] }];

function debugInfo(session: PlayerSession) {
    const selection = session.selection;
    const range = selection.isEmpty ? undefined : selection.getRange();
    const volume = selection.isEmpty ? undefined : selection.getBlockCount();
    const points = selection.points;
    const lines = [
        `§8[Debug] §7Session info: ${session.player.name}`,
        `Dimension: ${session.player.dimension.id}`,
        `Debug chat: ${session.debugChat ? "on" : "off"} | Selection info: ${session.debugSelectionInfo ? "on" : "off"}`,
        `Debug defaults: chat ${session.getDebugDefault("chat") ? "on" : "off"} | Selection info ${session.getDebugDefault("sel_info") ? "on" : "off"}`,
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
    const bounds = session.clipboardBounds;
    if (bounds) lines.push(`Copied from: ${printLocation(bounds.min)} -> ${printLocation(bounds.max)} (${bounds.dimensionId})`);
    if (session.clipboard) {
        const transform = session.clipboardTransform;
        lines.push(`Clipboard rotation: ${printLocation(transform.rotation)} | Scale: ${printLocation(transform.scale)} | Offset: ${printLocation(transform.offset)}`);
    }
    return RawText.text(lines.join("\n"));
}

const registerInformation: CommandInfo = {
    name: "worldedit",
    description: "commands.wedit:worldedit.description",
    usage: [
        { subName: "version" },
        { subName: "perf" },
        {
            subName: "debug",
            args: [{ subName: "info" }, { subName: "chat", args: debugToggleArgs }, { subName: "sel_info", args: debugToggleArgs }, { subName: "_status", args: [] }],
        },
        { subName: "app" },
    ],
    aliases: ["we"],
};

registerCommand(registerInformation, function (session, builder, args) {
    if (args.has("version")) {
        return RawText.translate("commands.wedit:worldedit.version").with(VERSION);
    } else if (args.has("perf")) {
        session.performanceMode = !session.performanceMode;
        return RawText.translate(`commands.wedit:worldedit.perf.${session.performanceMode ? "enabled" : "disabled"}`);
    } else if (args.has("debug")) {
        if (args.has("info")) return debugInfo(session);
        if (args.has("chat")) {
            session.debugChat = args.has("on") || (!args.has("off") && !session.debugChat);
            if (args.has("d")) session.setDebugDefault("chat", session.debugChat);
            return RawText.translate(`commands.wedit:worldedit.debug.${session.debugChat ? "enabled" : "disabled"}`).append("text", args.has("d") ? " (Chat, saved as default)" : " (Chat)");
        } else if (args.has("sel_info")) {
            session.debugSelectionInfo = args.has("on") || (!args.has("off") && !session.debugSelectionInfo);
            if (args.has("d")) session.setDebugDefault("sel_info", session.debugSelectionInfo);
            return RawText.translate(`commands.wedit:worldedit.debug.${session.debugSelectionInfo ? "enabled" : "disabled"}`).append(
                "text",
                args.has("d") ? " (Selection info, saved as default)" : " (Selection info)"
            );
        }
        return RawText.text(
            `Debug chat: ${session.debugChat ? "on" : "off"} | Selection info: ${session.debugSelectionInfo ? "on" : "off"}\n` +
                "Use ;we debug chat [on/off] [-d], ;we debug sel_info [on/off] [-d], or ;we debug info."
        );
    } else if (args.has("app")) {
        return RawText.text("https://github.com/8Crafter-Studios/Bedrock-World-Editor");
    }
    return "";
});
