import { Database, KeyRound, Link2 } from 'lucide-react';
import { ER_RELATIONS, ER_TABLES } from '../../lib/docsManualData';

const TABLE_BY_NAME = Object.freeze(
  Object.fromEntries(ER_TABLES.map((table) => [table.name, table]))
);

/**
 * Fixed canvas geometry (880 x 704) with a dedicated 160px center routing gutter
 * (x = 360..520) so SVG relationship tracks and 1/N cardinality badges never
 * cross each other or intersect table card text across browser font metrics.
 */
const CANVAS_WIDTH = 880;
const CANVAS_HEIGHT = 704;

const CARD_LAYOUT = Object.freeze({
  junction_configs: Object.freeze({ left: 16, top: 16, width: 344 }),
  cycle_logs: Object.freeze({ left: 520, top: 16, width: 344 }),
  users: Object.freeze({ left: 16, top: 416, width: 344 }),
  override_logs: Object.freeze({ left: 520, top: 364, width: 344 }),
});

// Exact row pin Y-coordinates based on fixed header (44px) + top padding (8px) + row height (26px)
const PIN_Y = Object.freeze({
  configJunctionId: 16 + 44 + 8 + 26 + 13, // 107
  cycleJunctionId: 16 + 44 + 8 + 26 + 13, // 107
  overrideJunctionId: 364 + 44 + 8 + 26 + 13, // 455
  overrideUserId: 364 + 44 + 8 + 52 + 13, // 481
  usersId: 416 + 44 + 8 + 13, // 481
});

const BADGE_TONE = Object.freeze({
  PK: 'border-accent/45 bg-accent/15 text-accent',
  FK: 'border-signal-amber/45 bg-signal-amber/15 text-signal-amber-text',
  JSONB: 'border-info/45 bg-info/15 text-info',
  UQ: 'border-line/35 bg-hw-keycap text-primary',
  CHK: 'border-line/30 bg-hw-keycap text-secondary',
  IDX: 'border-line/20 bg-hw-oled text-muted',
  NN: 'border-line/20 bg-hw-oled text-muted',
  NULL: 'border-line/20 bg-hw-oled text-muted',
});

function ErTableCard({ table, position }) {
  return (
    <div
      style={{
        left: `${position.left}px`,
        top: `${position.top}px`,
        width: `${position.width}px`,
      }}
      className="hw-matte-panel absolute overflow-hidden rounded-xl border border-line/30"
    >
      {/* Fixed 44px header bar */}
      <div className="flex h-[44px] items-center justify-between gap-2 border-b border-line/20 bg-hw-chassis-elevated/70 px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <Database className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
          <span className="truncate font-mono text-xs font-semibold text-primary">
            {table.name}
          </span>
        </div>
        <span className="shrink-0 rounded border border-line/25 bg-hw-oled px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-secondary">
          {table.tag}
        </span>
      </div>

      {/* Fixed 26px column rows */}
      <div className="divide-y divide-line/10 px-3 py-2">
        {table.columns.map((col) => (
          <div
            key={col.name}
            className="flex h-[26px] items-center justify-between gap-2"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-mono text-[11px] font-medium text-primary">
                {col.name}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                {col.badges.map((badge) => (
                  <span
                    key={badge}
                    className={`rounded border px-1 py-px font-mono text-[9px] font-semibold uppercase tracking-wide ${
                      BADGE_TONE[badge] || BADGE_TONE.NN
                    }`}
                  >
                    {badge}
                  </span>
                ))}
              </div>
            </div>
            <span className="shrink-0 font-mono text-[10px] text-muted">
              {col.type}
            </span>
          </div>
        ))}
      </div>

      {/* Constraints footer */}
      {table.constraints.length > 0 && (
        <div className="border-t border-line/15 bg-hw-oled/75 px-3 py-2">
          {table.constraints.map((line) => (
            <p
              key={line}
              className="truncate font-mono text-[10px] leading-snug text-secondary"
              title={line}
            >
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function CardinalityBadge({ cx, cy, label, tone = 'accent' }) {
  const strokeColor =
    tone === 'accent'
      ? 'rgb(var(--accent) / 0.65)'
      : 'rgb(var(--info) / 0.6)';
  const textColor =
    tone === 'accent' ? 'rgb(var(--accent))' : 'rgb(var(--info))';

  return (
    <g>
      <rect
        x={cx - 10}
        y={cy - 9}
        width={20}
        height={18}
        rx={4}
        fill="rgb(var(--hw-oled))"
        stroke={strokeColor}
        strokeWidth={1}
      />
      <text
        x={cx}
        y={cy + 3.5}
        textAnchor="middle"
        fill={textColor}
        fontSize="10"
        fontWeight="700"
        fontFamily='"JetBrains Mono", ui-monospace, monospace'
      >
        {label}
      </text>
    </g>
  );
}

export default function DocsErDiagram() {
  return (
    <div className="space-y-5">
      {/* Legend strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/20 bg-hw-oled/75 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-secondary">
          <span className="inline-flex items-center gap-2 font-mono">
            <span
              aria-hidden="true"
              className="inline-block h-[2px] w-6 bg-accent"
            />
            SQL Foreign Key (ON DELETE RESTRICT)
          </span>
          <span className="inline-flex items-center gap-2 font-mono">
            <span
              aria-hidden="true"
              className="inline-block h-0 w-6 border-t-2 border-dashed border-info"
            />
            Logical junction_id Reference
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <span className={`rounded border px-1.5 py-0.5 ${BADGE_TONE.PK}`}>PK</span>
          <span className={`rounded border px-1.5 py-0.5 ${BADGE_TONE.FK}`}>FK</span>
          <span className={`rounded border px-1.5 py-0.5 ${BADGE_TONE.JSONB}`}>JSONB</span>
          <span className={`rounded border px-1.5 py-0.5 ${BADGE_TONE.UQ}`}>UQ</span>
          <span className={`rounded border px-1.5 py-0.5 ${BADGE_TONE.CHK}`}>CHK</span>
        </div>
      </div>

      {/* Scrollable matte OLED ER canvas */}
      <div className="hw-matte-oled ops-scroll overflow-x-auto rounded-xl border border-line/25 p-3 sm:p-4">
        <div
          style={{ width: `${CANVAS_WIDTH}px`, height: `${CANVAS_HEIGHT}px` }}
          className="relative mx-auto"
          role="img"
          aria-label="Entity relationship diagram of PostgreSQL tables: users, override_logs, junction_configs, and cycle_logs"
        >
          {/* Dedicated center-gutter SVG bus layer */}
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="pointer-events-none absolute inset-0"
          >
            {/* Subtle gutter guide rails framing the 160px routing channel */}
            <line
              x1={360}
              y1={12}
              x2={360}
              y2={CANVAS_HEIGHT - 12}
              stroke="rgb(var(--border-color) / 0.08)"
              strokeDasharray="3 6"
              strokeWidth={1}
            />
            <line
              x1={520}
              y1={12}
              x2={520}
              y2={CANVAS_HEIGHT - 12}
              stroke="rgb(var(--border-color) / 0.08)"
              strokeDasharray="3 6"
              strokeWidth={1}
            />

            {/* 1) Logical link: junction_configs.junction_id -> cycle_logs.junction_id */}
            <path
              d={`M 360 ${PIN_Y.configJunctionId} L 520 ${PIN_Y.cycleJunctionId}`}
              fill="none"
              stroke="rgb(var(--info) / 0.8)"
              strokeWidth={1.75}
              strokeDasharray="5 4"
            />
            <circle
              cx={360}
              cy={PIN_Y.configJunctionId}
              r={3.5}
              fill="rgb(var(--info))"
            />
            <circle
              cx={520}
              cy={PIN_Y.cycleJunctionId}
              r={3.5}
              fill="rgb(var(--info))"
            />

            {/* 2) Logical link: junction_configs.junction_id -> override_logs.junction_id */}
            <path
              d={`M 440 ${PIN_Y.configJunctionId} L 440 ${PIN_Y.overrideJunctionId} L 520 ${PIN_Y.overrideJunctionId}`}
              fill="none"
              stroke="rgb(var(--info) / 0.8)"
              strokeWidth={1.75}
              strokeDasharray="5 4"
            />
            <circle
              cx={440}
              cy={PIN_Y.configJunctionId}
              r={4}
              fill="rgb(var(--hw-oled))"
              stroke="rgb(var(--info))"
              strokeWidth={1.75}
            />
            <circle
              cx={520}
              cy={PIN_Y.overrideJunctionId}
              r={3.5}
              fill="rgb(var(--info))"
            />

            {/* 3) Hard SQL FK: users.id -> override_logs.user_id */}
            <path
              d={`M 360 ${PIN_Y.usersId} L 520 ${PIN_Y.overrideUserId}`}
              fill="none"
              stroke="rgb(var(--accent))"
              strokeWidth={2}
            />
            <circle
              cx={360}
              cy={PIN_Y.usersId}
              r={4}
              fill="rgb(var(--accent))"
            />
            <circle
              cx={520}
              cy={PIN_Y.overrideUserId}
              r={4}
              fill="rgb(var(--accent))"
            />

            {/* Gutter label pills (strictly inside x = 360..520) */}
            <g>
              <rect
                x={392}
                y={PIN_Y.configJunctionId - 34}
                width={96}
                height={20}
                rx={4}
                fill="rgb(var(--hw-keycap))"
                stroke="rgb(var(--info) / 0.4)"
                strokeWidth={1}
              />
              <text
                x={440}
                y={PIN_Y.configJunctionId - 20.5}
                textAnchor="middle"
                fill="rgb(var(--info))"
                fontSize="9.5"
                fontWeight="600"
                fontFamily='"JetBrains Mono", ui-monospace, monospace'
              >
                junction_id
              </text>
            </g>

            <g>
              <rect
                x={386}
                y={268}
                width={108}
                height={20}
                rx={4}
                fill="rgb(var(--hw-keycap))"
                stroke="rgb(var(--info) / 0.4)"
                strokeWidth={1}
              />
              <text
                x={440}
                y={281.5}
                textAnchor="middle"
                fill="rgb(var(--info))"
                fontSize="9.5"
                fontWeight="600"
                fontFamily='"JetBrains Mono", ui-monospace, monospace'
              >
                LOGICAL 1 : N
              </text>
            </g>

            <g>
              <rect
                x={382}
                y={PIN_Y.usersId + 16}
                width={116}
                height={20}
                rx={4}
                fill="rgb(var(--hw-keycap))"
                stroke="rgb(var(--accent) / 0.5)"
                strokeWidth={1}
              />
              <text
                x={440}
                y={PIN_Y.usersId + 29.5}
                textAnchor="middle"
                fill="rgb(var(--accent))"
                fontSize="9.5"
                fontWeight="600"
                fontFamily='"JetBrains Mono", ui-monospace, monospace'
              >
                FK · RESTRICT
              </text>
            </g>

            {/* Cardinality badges positioned strictly in open gutter margins */}
            <CardinalityBadge
              cx={379}
              cy={PIN_Y.configJunctionId}
              label="1"
              tone="info"
            />
            <CardinalityBadge
              cx={501}
              cy={PIN_Y.cycleJunctionId}
              label="N"
              tone="info"
            />
            <CardinalityBadge
              cx={501}
              cy={PIN_Y.overrideJunctionId}
              label="N"
              tone="info"
            />
            <CardinalityBadge
              cx={379}
              cy={PIN_Y.usersId}
              label="1"
              tone="accent"
            />
            <CardinalityBadge
              cx={501}
              cy={PIN_Y.overrideUserId}
              label="N"
              tone="accent"
            />
          </svg>

          {/* Positioned Table Cards */}
          {Object.entries(CARD_LAYOUT).map(([tableName, position]) => {
            const table = TABLE_BY_NAME[tableName];
            if (!table) return null;
            return (
              <ErTableCard
                key={table.name}
                table={table}
                position={position}
              />
            );
          })}
        </div>
      </div>

      {/* Explicit relation summary pills */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
        {ER_RELATIONS.map((rel) => (
          <div
            key={rel.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-line/20 bg-hw-oled/70 px-3 py-2"
          >
            <div className="flex min-w-0 items-center gap-2">
              {rel.kind === 'fk' ? (
                <KeyRound
                  className="h-3.5 w-3.5 shrink-0 text-accent"
                  aria-hidden="true"
                />
              ) : (
                <Link2
                  className="h-3.5 w-3.5 shrink-0 text-info"
                  aria-hidden="true"
                />
              )}
              <span className="truncate font-mono text-[11px] text-primary">
                {rel.fromTable}.{rel.fromColumn} -&gt; {rel.toTable}.{rel.toColumn}
              </span>
            </div>
            <span className="shrink-0 rounded border border-line/25 bg-hw-keycap px-1.5 py-0.5 font-mono text-[10px] text-secondary">
              {rel.cardinalityFrom}:{rel.cardinalityTo}
            </span>
          </div>
        ))}
      </div>

      {/* Plain-English purpose of each table */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ER_TABLES.map((table) => (
          <div
            key={table.name}
            className="rounded-xl border border-line/20 bg-hw-keycap/55 px-4 py-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-primary">
                {table.name}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                {table.tag}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-secondary">
              {table.purpose}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
