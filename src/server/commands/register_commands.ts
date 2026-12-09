import { CommandInfo, Server, Thread, Timer, RawText, contentLog } from "@notbeer-api";
import { getSession, hasSession, PlayerSession } from "../sessions.js";
import { print, printerr } from "../util.js";
import { Player, system } from "@minecraft/server";
import { UnloadedChunksError } from "@modules/assert.js";
import type { commandArguments, commandArgList } from "library/@types/classes/CommandBuilder.js";

export type commandFunc<TUsage extends commandArgList = commandArgList> = (s: PlayerSession, args: commandArguments<TUsage>) => Generator<unknown, RawText | string> | RawText | string;

const sawOutsideWorldErr: Player[] = [];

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
                const timer = new Timer();
                try {
                    timer.start();
                    contentLog.log(`Processing command '${msg}' for '${player.name}'`);
                    let result: string | RawText;
                    if (callback.constructor.name == "GeneratorFunction") {
                        result = yield* callback(getSession(player), commandArgs) as Generator<void, RawText | string>;
                    } else {
                        result = callback(getSession(player), commandArgs) as string | RawText;
                    }
                    const time = timer.end();
                    contentLog.log(`Time taken to execute: ${time}ms (${time / 1000.0} secs)`);
                    if (result) print(result, player, toActionBar);
                } catch (e) {
                    const errMsg = e.message ? RawText.text(`${e.name}: `).append("translate", e.message) : e;
                    contentLog.error(`Command '${msg}' failed for '${player.name}' with msg: ${errMsg}`);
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

system.afterEvents.scriptEventReceive.subscribe((event) => {
    if (event.id !== "wedit:command") {
        return;
    }

    const player = event.sourceEntity;

    if (!(player instanceof Player)) {
        return;
    }

    let message = event.message.trim();

    if (!message) {
        return;
    }

    const prefix = Server.command.prefix;

    if (message.startsWith(prefix)) {
        message = message.slice(prefix.length);
    }

    message = message.trimStart();

    if (!message) {
        return;
    }

    const separator = message.search(/\s/);

    const command = separator === -1 ? message : message.slice(0, separator);

    const args = separator === -1 ? "" : message.slice(separator + 1);

    try {
        Server.command.callCommand(player, command.toLowerCase(), args);
    } catch (e) {
        const errMsg = e.message ? RawText.text(`${e.name}: `).append("translate", e.message) : e;

        printerr(errMsg, player, false);
    }
});
