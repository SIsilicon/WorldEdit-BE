import { CommandInfo, Server, Thread, Timer, RawText, contentLog } from "@notbeer-api";
import { getDebugSessions, getSession, hasSession, PlayerSession } from "../sessions.js";
import { print, printerr, printLocation } from "../util.js";
import { Jobs } from "@modules/jobs.js";
import { Player, system } from "@minecraft/server";
import { UnloadedChunksError } from "@modules/assert.js";
import type { commandArguments, commandArgList } from "library/@types/classes/CommandBuilder.js";

export type commandFunc<TUsage extends commandArgList = commandArgList> = (s: PlayerSession, args: commandArguments<TUsage>) => Generator<unknown, RawText | string> | RawText | string;

function debugLog(sessions: PlayerSession[], message: string) {
    for (const session of sessions) {
        print(RawText.text(`§8[Debug] §7${message}`), session.player, false);
    }
}

Server.command.on("commandError", (player, command, args, error) => {
    const commandText = `${Server.command.prefix}${command}${args.length ? ` ${args.join(" ")}` : ""}`;
    const playerName = player.name;

    system.run(() => {
        for (const session of getDebugSessions()) {
            if (session.player.id === player.id) continue;

            print(RawText.text(`§8[Debug] §cCommand error from '${playerName}': ${commandText}`), session.player, false);

            printerr(error, session.player, false);
        }
    });
});

const sawOutsideWorldErr: Player[] = [];

function selectionSummary(session: PlayerSession) {
    const selection = session.selection;
    const range = selection.isEmpty ? undefined : selection.getRange();
    const count = selection.isEmpty ? undefined : selection.getBlockCount();
    const volume = Number.isFinite(count) ? `${count}${selection.isCuboid ? "" : " (approx.)"}` : "unavailable";
    return `${selection.mode} | ${selection.points.filter((point) => point).length} points | volume: ${volume}${range ? ` | bounds: ${printLocation(range[0])} -> ${printLocation(range[1])}` : ""}`;
}

export function defineCommandInfo<const T extends CommandInfo>(info: T): T {
    return info;
}

export function registerCommand<const TUsage extends commandArgList = []>(registerInformation: CommandInfo<TUsage>, callback: commandFunc<TUsage>) {
    return Server.command.register(registerInformation, (player, msg, args, options) => {
        if (!hasSession(player.id)) return undefined;
        const toActionBar = options?.toActionBar === true;
        const commandArgs = args as commandArguments<TUsage>;

        const thread = new Thread();
        thread.start(
            function* (msg, player) {
                const session = getSession(player);
                const timer = new Timer();
                const captureStats = getDebugSessions().length > 0;
                const initialSelection = captureStats ? selectionSummary(session) : undefined;
                const dimension = player.dimension.id;
                if (captureStats) Jobs.startDebugStats(thread);

                try {
                    timer.start();

                    const processingMessage = `Processing command '${msg}' for '${player.name}'`;
                    contentLog.log(processingMessage);
                    debugLog(getDebugSessions(), processingMessage);

                    let result: string | RawText;

                    if (callback.constructor.name == "GeneratorFunction") {
                        result = yield* callback(session, commandArgs) as Generator<void, RawText | string>;
                    } else {
                        result = callback(session, commandArgs) as string | RawText;
                    }
                    const time = timer.end();
                    const timeMessage = `Time taken to execute: ${time}ms (${time / 1000.0} secs)`;
                    contentLog.log(timeMessage);

                    const debugSessions = getDebugSessions();
                    debugLog(debugSessions, `Command '${msg}' for '${player.name}': ${timeMessage}`);
                    const stats = Jobs.takeDebugStats(thread);
                    if (debugSessions.length) {
                        const lines = [
                            `Operation summary: '${msg}' (${player.name})`,
                            `Dimension: ${dimension} | Status: success | Time: ${time}ms`,
                            `Selection before: ${initialSelection ?? "not captured"}`,
                            `Selection after: ${selectionSummary(session)}`,
                            `Clipboard: ${session.clipboard ? `${session.clipboard.getVolume()} blocks` : "empty"} | History recording now: ${session.history.isRecording()}`,
                        ];
                        if (stats)
                            lines.push(
                                `Jobs: ${stats.jobs} | Steps: ${stats.steps} | Failed/cancelled jobs: ${stats.failedJobs}`,
                                `Block-load calls: ${stats.blockLoadCalls} | Area-load calls: ${stats.areaLoadCalls} | Ticking-area requests: ${stats.tickingAreaRequests}`
                            );
                        debugLog(debugSessions, lines.join("\n"));
                    }
                    if (result && debugSessions.length) {
                        // Copy the raw message without mutating the normal command result.
                        const raw = typeof result === "string" ? { rawtext: [{ translate: result }] } : JSON.parse(JSON.stringify(result));
                        for (const observer of debugSessions) {
                            print({ rawtext: [{ text: `§8[Debug] §7Result of '${msg}' for '${player.name}': ` }, ...raw.rawtext] }, observer.player, false);
                        }
                    }
                    // Always preserve the ordinary command response, after all debug messages.
                    if (result) print(result, player, toActionBar);
                } catch (e) {
                    const errMsg = e.message ? RawText.text(`${e.name}: `).append("translate", e.message) : e;
                    contentLog.error(`Command '${msg}' failed for '${player.name}' with msg: ${errMsg}`);
                    Jobs.takeDebugStats(thread);
                    debugLog(getDebugSessions(), `Command '${msg}' failed for '${player.name}' after ${timer.end()}ms`);
                    printerr(errMsg, player, toActionBar);

                    if (e instanceof UnloadedChunksError) {
                        if (!sawOutsideWorldErr.includes(player)) {
                            sawOutsideWorldErr.push(player);
                            print("commands.generic.wedit:outsideWorld.detail", player, false);
                        }
                    } else if (e.stack) {
                        printerr(e.stack, player, false);
                    }
                }
            },
            msg,
            player
        );

        return thread;
    });
}

export function getCommandInfo(command: string) {
    return Server.command.getRegistration(command);
}
