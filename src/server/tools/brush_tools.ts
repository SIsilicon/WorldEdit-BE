import { Player, system } from "@minecraft/server";
import { Tool } from "./base_tool.js";
import { Tools } from "./tool_manager.js";
import { brushConstruct, brushTypes, Brush } from "../brushes/base_brush.js";
import type { SphereBrush } from "../brushes/sphere_brush.js";
import { PlayerSession } from "../sessions.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";
import { PlayerUtil } from "@modules/player_util.js";
import { everyCall, Thread, Vector, VectorSet } from "@notbeer-api";
import { Jobs } from "@modules/jobs.js";

const outlines = new WeakMap<PlayerSession, { lastHit: Vector; lazyCall: (cb: () => any) => void }>();
const strokes = new WeakMap<PlayerSession, { lastUseTick: number; hits: VectorSet<Vector>; tempHits: Vector[] }>();

/** Draw the three diameters of the sphere preview, using its block-centered geometry. */
function drawSphereBrushMarkers(player: Player, origin: Vector, radius: number) {
    const outlineRadius = radius + 0.5;
    if (!Number.isFinite(outlineRadius) || outlineRadius <= 0) return;

    const center = origin.offset(0.5, 0.5, 0.5);
    const spawn = (particle: string, point: Vector) => {
        try {
            player.spawnParticle(particle, point);
        } catch {
            // A preview point may be outside the loaded chunks.
        }
    };

    spawn("wedit:debug_red", center);

    // Space diameter particles two blocks apart, increasing the spacing for
    // very large brushes. The outline and red marker cover the endpoints and center.
    const spacing = Math.max(2, outlineRadius / 32);
    for (let i = 1; i < 32; i++) {
        const distance = i * spacing;
        if (distance >= outlineRadius) break;
        for (const sign of [-1, 1]) {
            const d = distance * sign;
            spawn("wedit:debug_yellow", center.offset(d, 0, 0));
            spawn("wedit:debug_yellow", center.offset(0, d, 0));
            spawn("wedit:debug_yellow", center.offset(0, 0, d));
        }
    }
}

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
            shape.outlineParticle = session.selectionInfo ? (this.brush.id === "structure_brush" ? "wedit:debug_purple" : "wedit:debug_cyan") : "wedit:selection_draw";
            const { lastHit, lazyCall } = outlines.get(session);
            const draw = () => {
                const origin = Vector.add(hit, offset);
                shape.draw(player, origin, session.drawOutlines === "local");
                if (session.selectionInfo && this.brush.id === "sphere_brush") {
                    drawSphereBrushMarkers(player, origin, (this.brush as SphereBrush).radius);
                }
            };
            if (lastHit && !lastHit.equals(hit)) draw();
            else lazyCall(draw);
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
        new Thread().start(Jobs.run.bind(Jobs), session, -1, this.brush.apply(locations, session, this.mask));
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
