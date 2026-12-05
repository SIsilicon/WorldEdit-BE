import { Player, system } from "@minecraft/server";
import { Tool } from "./base_tool.js";
import { Tools } from "./tool_manager.js";
import { brushConstruct, brushTypes, Brush } from "../brushes/base_brush.js";
import { getDebugSessions, PlayerSession } from "../sessions.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";
import { PlayerUtil } from "@modules/player_util.js";
import { everyCall, Thread, Vector, VectorSet } from "@notbeer-api";
import { Jobs } from "@modules/jobs.js";

const outlines = new WeakMap<PlayerSession, { lastHit: Vector; lazyCall: (cb: () => any) => void }>();
const strokes = new WeakMap<PlayerSession, { lastUseTick: number; hits: VectorSet<Vector>; tempHits: Vector[] }>();

class BrushTool extends Tool {
    public brush: Brush;

    public range: number = null;
    public mask: Mask = null;
    public traceMask: Mask = null;

    permission = "worldedit.brush";
    noDelay = true;

    constructor(brush: Brush, mask?: Mask, traceMask?: Mask) {
        super();
        this.brush = brush;
        this.mask = mask;
        this.traceMask = traceMask;
    }

    use(player: Player, session: PlayerSession) {
        const hit = PlayerUtil.traceForBlock(player, this.range, { mask: this.traceMask });
        if (!hit) return;
        if (this.brush.usesStrokes && session.continuousStrokes) {
            if (!strokes.has(session)) strokes.set(session, { lastUseTick: 0, hits: new VectorSet(), tempHits: [] });
            strokes.get(session).lastUseTick = system.currentTick;
            const { hits, tempHits } = strokes.get(session);
            for (const hit of tempHits) hits.add(hit);
            hits.add(hit);
            tempHits.length = 0;
        } else {
            this.applyBrush(session, [hit]);
        }
    }

    stopHold(player: Player, session: PlayerSession) {
        strokes.delete(session);
    }

    *tick(player: Player, session: PlayerSession) {
        const hit = PlayerUtil.traceForBlock(player, this.range, { mask: this.traceMask });

        // Process brush stroke
        if (strokes.has(session)) {
            const { lastUseTick, hits, tempHits } = strokes.get(session);
            if (system.currentTick > lastUseTick + 5) {
                strokes.delete(session);
                this.applyBrush(session, Array.from(hits.values()));
            } else if (hit) {
                tempHits.push(hit);
            }
        }
        // Process brush outline
        if (session.drawOutlines && hit) {
            if (!outlines.has(session)) outlines.set(session, { lastHit: hit, lazyCall: everyCall(4) });

            const [shape, offset] = this.brush.getOutline();
            const { lastHit, lazyCall } = outlines.get(session);
            if (lastHit && !lastHit.equals(hit)) shape.draw(player, Vector.add(hit, offset));
            else lazyCall(() => shape.draw(player, Vector.add(hit, offset)));
            outlines.get(session).lastHit = hit;
        }

        yield;
    }

    set size(value: number) {
        if (!("radius" in this.brush)) throw "commands.generic.wedit:noSize";
        this.brush.radius = value;
    }

    set material(value: Pattern) {
        if (!("pattern" in this.brush)) throw "commands.generic.wedit:noMaterial";
        this.brush.pattern = value;
    }

    applyBrush(session: PlayerSession, locations: Vector[]) {
        const brush = this.brush;
        const stroke = brush.apply(locations, session, this.mask);
        new Thread().start(function* () {
            const started = Date.now();
            yield* Jobs.run(session, -1, stroke);
            for (const observer of getDebugSessions()) {
                const target = locations[locations.length - 1];
                observer.player.sendMessage(`§8[Debug] §7${session.player.name} used ${brush.id} at ${target} (${locations.length} stroke points, ${Date.now() - started} ms).`);
            }
        });
    }

    delete() {
        super.delete();
        this.brush.delete();
    }

    toJSON() {
        // persistent structure brush not supported
        if (this.brush.id === "structure_brush") return undefined;

        return {
            toolType: this.type,
            brush: this.brush,
            mask: this.mask,
            traceMask: this.traceMask,
        };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    static parseJSON(json: { [key: string]: any }) {
        const brushClass = brushTypes.get(json.brush.id);
        const brush = new brushClass(...(brushClass as brushConstruct & typeof Brush).parseJSON(json.brush));
        return [brush, json.mask ? new Mask(json.mask) : null, json.traceMask ? new Mask(json.traceMask) : null];
    }
}
Tools.register(BrushTool, "brush");
