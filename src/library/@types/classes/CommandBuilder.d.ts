/* eslint-disable @typescript-eslint/no-explicit-any */
import { Thread } from "@notbeer-api";
import { Player } from "@minecraft/server";
import type { CommandPosition } from "../../classes/commandBuilder.js";

export type range = [number | null, number | null];

export interface customArgType {
    new (...args: any[]): unknown;
    parseArgs(args: Array<string>, argIndex: number): argParseResult<unknown>;
}

export interface commandArg {
    name: string;
    type: string | customArgType;
    variadic?: true;
    default?: any;
}
export interface commandNum extends commandArg {
    type: "int" | "float";
    range?: range;
}
export interface commandEnum extends commandArg {
    type: "enum";
    values: Array<string>;
}
export interface commandFlag {
    flag: string;
    name?: string;
    type?: string | customArgType;
}
export interface commandSubDef {
    subName: string;
    aliases?: Array<string>;
    permission?: string;
    description?: string;
    args?: commandArgList;
}

export type commandArgList = readonly (commandNum | commandEnum | commandArg | commandFlag | commandSubDef)[];

export interface commandTypeMap {
    int: number;
    float: number;
    string: string;
    xyz: CommandPosition;
    xz: CommandPosition;
    CommandName: string;
}

type commandArgValue<T> = T extends `${infer Base}...`
    ? commandArgValue<Base>[]
    : T extends customArgType
      ? T extends { parseArgs(args: Array<string>, argIndex: number): argParseResult<infer Result> }
          ? Result
          : unknown
      : T extends keyof commandTypeMap
        ? commandTypeMap[T]
        : unknown;

type commandArgKeys<T> = T extends { subName: infer Name extends string }
    ? Name | (T extends { args: infer Args extends commandArgList } ? commandArgKeys<Args[number]> : never)
    : T extends { flag: infer Flag extends string }
      ? Flag
      : T extends { name: infer Name extends string }
        ? Name
        : never;

type commandArgValueForKey<T, Key> = T extends { subName: infer Name extends string }
    ? Key extends Name
        ? true
        : T extends { args: infer Args extends commandArgList }
          ? commandArgValueForKey<Args[number], Key>
          : never
    : T extends { flag: infer Flag extends string; type: infer Type }
      ? Key extends Flag
          ? commandArgValue<Type>
          : never
      : T extends { flag: infer Flag extends string }
        ? Key extends Flag
            ? true
            : never
        : T extends { name: infer Name extends string; type: infer Type }
          ? Key extends Name
              ? T extends { variadic: true }
                  ? commandArgValue<Type>[]
                  : commandArgValue<Type>
              : never
          : never;

type requiredCommandArgKeys<T> = T extends { name: infer Name extends string; type: unknown }
    ? T extends { flag: string }
        ? never
        : T extends { default: undefined }
          ? Name
          : T extends { default: unknown }
            ? never
            : Name
    : never;

type positionalCommandArgKeys<T> = T extends { name: infer Name extends string; type: unknown } ? (T extends { flag: string } ? never : Name) : never;

type commandArgObject<T extends commandArgList | undefined, RequiredKeys> = {
    [Key in Extract<commandArgKeys<T extends commandArgList ? T[number] : never>, RequiredKeys>]: commandArgValueForKey<T extends commandArgList ? T[number] : never, Key>;
} & {
    [Key in Exclude<commandArgKeys<T extends commandArgList ? T[number] : never>, RequiredKeys>]?: commandArgValueForKey<T extends commandArgList ? T[number] : never, Key>;
};

export type commandArguments<T extends commandArgList | undefined = commandArgList> = commandArgObject<T, positionalCommandArgKeys<T extends commandArgList ? T[number] : never>>;

export type commandInput<T extends commandArgList | undefined = commandArgList> = commandArgObject<T, requiredCommandArgKeys<T extends commandArgList ? T[number] : never>>;

export interface argParseResult<T> {
    result: T;
    argIndex: number;
}

export interface commandSyntaxError {
    isSyntaxError: true;
    idx: number;
    start?: number;
    end?: number;
    stack: string;
}

export interface registerInformation<TUsage extends commandArgList = commandArgList> {
    name: string;
    permission?: string;
    description: string;
    usage?: TUsage;
    aliases?: Array<string>;
}
export interface commandOutputOptions {
    toActionBar?: boolean;
}

export interface storedRegisterInformation extends registerInformation {
    callback: (player: Player, msg: string, args: Record<string, unknown>, options?: commandOutputOptions) => Thread;
}
