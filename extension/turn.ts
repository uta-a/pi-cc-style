/**
 * The turn summary (`lM` of 2.1.330): `✻ Cooked for 1m 5s`, glyph and text faint, after every
 * turn that completes. The verb is picked by hashing the message id (`Wy`).
 */
import { wrapTextWithAnsi } from "@earendil-works/pi-tui";
import { clampLines, formatDuration, TEARDROP, turnVerb } from "./format.ts";
import type { Palette } from "./palette.ts";
import { MODE_INFO, type PermissionMode } from "./permissions.ts";

export const TURN_ENTRY = "cc-style-turn";

export interface TurnEntryData {
	id: string;
	durationMs: number;
	/** When the turn ended (ms since the epoch); older entries have none. */
	endedAt?: number;
}

/** The locale of LC_ALL / LC_TIME / LANG (`ja_JP.UTF-8` → `ja-JP`), as Claude Code reads it. */
function timeLocale(env: NodeJS.ProcessEnv = process.env): string | undefined {
	const raw = env.LC_ALL || env.LC_TIME || env.LANG;
	const tag = raw?.split(".")[0]?.replace(/_/g, "-");
	if (!tag || tag === "C" || tag === "POSIX") return undefined;
	try {
		return Intl.DateTimeFormat.supportedLocalesOf([tag]).length > 0 ? tag : undefined;
	} catch {
		return undefined;
	}
}

/** The `done` time: the time of day today, with the weekday within a week, else with the date. */
export function formatDoneTime(at: number, now = Date.now(), locale = timeLocale()): string {
	const when = new Date(at);
	const today = new Date(now);
	const sameDay = when.toDateString() === today.toDateString();
	const time: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
	const options: Intl.DateTimeFormatOptions = sameDay
		? time
		: now - at < 7 * 24 * 60 * 60 * 1000
			? { weekday: "short", ...time }
			: { month: "short", day: "numeric", ...time };
	return new Intl.DateTimeFormat(locale, options).format(when);
}

/** The summary row (`lM` inside `ki`): `✻ Cooked for 1m 5s · done 3:04 PM`, wrapped under the 2-column gutter. */
export function renderTurnSummary(p: Palette, data: TurnEntryData, now = Date.now(), width = Infinity): string[] {
	const done = data.endedAt !== undefined ? ` · done ${formatDoneTime(data.endedAt, now)}` : "";
	const text = `${turnVerb(data.id)} for ${formatDuration(data.durationMs)}${done}`;
	if (!Number.isFinite(width)) return [`${p.dim(TEARDROP)} ${p.dim(text)}`];
	const wrapped = wrapTextWithAnsi(text, Math.max(1, width - 2));
	return clampLines(
		wrapped.map((line, i) => `${i === 0 ? `${p.dim(TEARDROP)} ` : "  "}${p.dim(line)}`),
		width,
	);
}

/**
 * The row under the prompt (`ylt` with `yD`): the mode in its colour as `⏵⏵ accept edits on`
 * followed by a faint `(shift+tab to cycle)`, then "esc to interrupt" while working; with the
 * otherwise nothing (the row disappears). Items are joined by a faint " · ".
 * Returns an empty string when there is nothing to show.
 */
export function renderPromptFooter(p: Palette, mode: PermissionMode, busy: boolean, width = Infinity, cycle = true): string {
	const items: string[] = [];
	// Without the cycle the mode is fixed: bypass is pi's own behaviour and needs no indicator.
	if (mode !== "default" && (cycle || mode !== "bypassPermissions")) {
		const info = MODE_INFO[mode];
		items.push(`${p.fg(info.color, `${info.symbol} ${info.indicator} on`)}${cycle ? p.dim(" (shift+tab to cycle)") : ""}`);
	}
	if (busy) items.push(p.dim("esc to interrupt"));
	if (items.length === 0) return "";
	const line = `  ${items.join(p.dim(" · "))}`;
	return Number.isFinite(width) ? clampLines([line], width)[0]! : line;
}

export { MODE_INFO };
