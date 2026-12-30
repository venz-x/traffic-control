const CONNECTOR_GEOMETRY = Object.freeze({
  'center-to-left': { xStart: 50, xEnd: 34, direction: 'left' },
  'left-to-right': { xStart: 34, xEnd: 66, direction: 'right' },
  'right-to-left': { xStart: 66, xEnd: 34, direction: 'left' },
  'right-to-center': { xStart: 66, xEnd: 50, direction: 'left' },
});

const CONCENTRIC_LAYERS = Object.freeze([
  {
    key: 'rim',
    width: 20,
    radius: 26,
    inset: 0,
    color: 'rgb(var(--border-color) / 0.36)',
  },
  {
    key: 'backing',
    width: 18,
    radius: 25,
    inset: 1,
    color: 'rgb(var(--hw-oled) / 0.92)',
  },
  {
    key: 'fluid',
    width: 14,
    radius: 23,
    inset: 3,
    color: 'rgb(var(--accent) / 0.44)',
  },
  {
    key: 'specular',
    width: 2,
    radius: 21,
    inset: 5,
    color: 'rgb(var(--hw-pulse-mint) / 0.32)',
  },
]);

const HORIZONTAL_BUBBLES = Object.freeze([
  { id: 'hb1', top: '38%', size: 'h-[4px] w-[4px]', delay: '-0.3s', duration: '3.1s', staticLeft: '24%' },
  { id: 'hb2', top: '62%', size: 'h-[3px] w-[3px]', delay: '-1.5s', duration: '2.7s', staticLeft: '52%' },
  { id: 'hb3', top: '46%', size: 'h-[5px] w-[5px]', delay: '-2.3s', duration: '3.5s', staticLeft: '78%' },
]);

const VERTICAL_LEG_BUBBLES = Object.freeze([
  { id: 'vb1', left: '28%', size: 'h-[4px] w-[4px]', delay: '-0.4s', duration: '2.4s', staticTop: '28%' },
  { id: 'vb2', left: '58%', size: 'h-[3px] w-[3px]', delay: '-1.4s', duration: '2.9s', staticTop: '66%' },
]);

const MOBILE_VERTICAL_BUBBLES = Object.freeze([
  { id: 'mv1', left: '26%', size: 'h-[4px] w-[4px]', delay: '-0.2s', duration: '2.6s', staticTop: '22%' },
  { id: 'mv2', left: '56%', size: 'h-[3px] w-[3px]', delay: '-1.1s', duration: '2.3s', staticTop: '50%' },
  { id: 'mv3', left: '38%', size: 'h-[5px] w-[5px]', delay: '-1.9s', duration: '3.0s', staticTop: '76%' },
]);

function buildElbowLayerStyle(corner, layer) {
  const { width, radius, inset, color } = layer;
  const base = {
    position: 'absolute',
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderWidth: 0,
    borderColor: color,
    boxSizing: 'border-box',
    pointerEvents: 'none',
  };

  if (corner === 'bottom-left') {
    return {
      ...base,
      top: 0,
      right: 0,
      bottom: inset,
      left: inset,
      borderLeftWidth: width,
      borderBottomWidth: width,
      borderBottomLeftRadius: radius,
    };
  }

  if (corner === 'top-right') {
    return {
      ...base,
      top: inset,
      right: inset,
      bottom: 0,
      left: 0,
      borderTopWidth: width,
      borderRightWidth: width,
      borderTopRightRadius: radius,
    };
  }

  if (corner === 'bottom-right') {
    return {
      ...base,
      top: 0,
      right: inset,
      bottom: inset,
      left: 0,
      borderRightWidth: width,
      borderBottomWidth: width,
      borderBottomRightRadius: radius,
    };
  }

  // corner === 'top-left'
  return {
    ...base,
    top: inset,
    right: 0,
    bottom: 0,
    left: inset,
    borderTopWidth: width,
    borderLeftWidth: width,
    borderTopLeftRadius: radius,
  };
}

function ConcentricElbow({ corner, boxStyle }) {
  return (
    <div style={boxStyle} className="pointer-events-none absolute">
      {CONCENTRIC_LAYERS.map((layer) => (
        <span
          key={layer.key}
          style={buildElbowLayerStyle(corner, layer)}
        />
      ))}
    </div>
  );
}

function VerticalFluidLeg({ xPercent, topPx, heightPx, isLive }) {
  return (
    <div
      style={{
        left: `calc(${xPercent}% - 6px)`,
        top: `${topPx}px`,
        width: '12px',
        height: `${heightPx}px`,
        '--fluid-span-y': `${heightPx + 8}px`,
      }}
      className="pointer-events-none absolute overflow-hidden"
    >
      {isLive && (
        <span
          style={{ left: '42%', width: '2px', height: '14px', animationDelay: '-0.8s' }}
          className="hw-fluid-streak hw-fluid-streak-v absolute top-0"
        />
      )}
      {VERTICAL_LEG_BUBBLES.map((bubble) =>
        isLive ? (
          <span
            key={bubble.id}
            style={{
              left: bubble.left,
              animationDelay: bubble.delay,
              animationDuration: bubble.duration,
            }}
            className={`hw-fluid-bubble hw-fluid-bubble-down absolute top-0 ${bubble.size}`}
          />
        ) : (
          <span
            key={bubble.id}
            style={{ left: bubble.left, top: bubble.staticTop }}
            className={`hw-fluid-bubble absolute opacity-55 ${bubble.size}`}
          />
        )
      )}
    </div>
  );
}

export default function FluidPipeConnector({
  variant = 'center-to-left',
  fromPort = 'OUT-01',
  toPort = 'IN-01',
  flowMode = 'live',
}) {
  const geo = CONNECTOR_GEOMETRY[variant] || CONNECTOR_GEOMETRY['center-to-left'];
  const { xStart, xEnd, direction } = geo;
  const isRightward = direction === 'right';
  const midX = (xStart + xEnd) / 2;
  const minX = Math.min(xStart, xEnd);
  const maxX = Math.max(xStart, xEnd);
  const isLive = flowMode === 'live';

  // Top half spans y = 0..62 (horizontal leg at y = 42..62)
  // Bottom half spans y = 42..104 (horizontal leg at y = 42..62)
  // Meeting flush end-to-end at midX with zero vertical step and zero double-alpha overlap.
  const topElbowStyle = isRightward
    ? {
        left: `calc(${xStart}% - 10px)`,
        width: `calc(${midX - xStart}% + 10px)`,
        top: '0px',
        height: '62px',
      }
    : {
        left: `${midX}%`,
        width: `calc(${xStart - midX}% + 10px)`,
        top: '0px',
        height: '62px',
      };

  const bottomElbowStyle = isRightward
    ? {
        left: `${midX}%`,
        width: `calc(${xEnd - midX}% + 10px)`,
        top: '42px',
        height: '62px',
      }
    : {
        left: `calc(${xEnd}% - 10px)`,
        width: `calc(${midX - xEnd}% + 10px)`,
        top: '42px',
        height: '62px',
      };

  const horizontalTrackStyle = {
    left: `calc(${minX}% + 16px)`,
    width: `calc(${maxX - minX}% - 32px)`,
    top: '46px',
    height: '12px',
  };

  return (
    <div
      aria-hidden="true"
      data-connector={variant}
      data-from-port={fromPort}
      data-to-port={toPort}
      className="pointer-events-none relative w-full select-none"
    >
      {/* Desktop S-curve transparent-interior concentric fluid conduit */}
      <div className="relative hidden h-[104px] w-full lg:block">
        <ConcentricElbow
          corner={isRightward ? 'bottom-left' : 'bottom-right'}
          boxStyle={topElbowStyle}
        />
        <ConcentricElbow
          corner={isRightward ? 'top-right' : 'top-left'}
          boxStyle={bottomElbowStyle}
        />

        {/* Subtle fluid current & suspended micro-bubbles */}
        <VerticalFluidLeg xPercent={xStart} topPx={6} heightPx={34} isLive={isLive} />

        <div
          style={horizontalTrackStyle}
          className="hw-fluid-track-h pointer-events-none absolute overflow-hidden"
        >
          {isLive && (
            <span
              style={{ top: '50%', width: '28px', height: '2px', animationDelay: '-1.1s' }}
              className={`hw-fluid-streak absolute left-0 ${
                isRightward ? 'hw-fluid-streak-right' : 'hw-fluid-streak-left'
              }`}
            />
          )}
          {HORIZONTAL_BUBBLES.map((bubble) =>
            isLive ? (
              <span
                key={bubble.id}
                style={{
                  top: bubble.top,
                  animationDelay: bubble.delay,
                  animationDuration: bubble.duration,
                }}
                className={`hw-fluid-bubble absolute left-0 ${
                  isRightward ? 'hw-fluid-bubble-right' : 'hw-fluid-bubble-left'
                } ${bubble.size}`}
              />
            ) : (
              <span
                key={bubble.id}
                style={{
                  top: bubble.top,
                  left: bubble.staticLeft,
                  transform: 'translateY(-50%)',
                }}
                className={`hw-fluid-bubble absolute opacity-55 ${bubble.size}`}
              />
            )
          )}
        </div>

        <VerticalFluidLeg xPercent={xEnd} topPx={64} heightPx={34} isLive={isLive} />

        {/* Machined metallic flanged end-cap collars */}
        <span
          style={{ left: `${xStart}%` }}
          className="hw-fluid-collar absolute top-0 z-10 h-[10px] w-7 -translate-x-1/2 rounded-b-[4px]"
        />
        <span
          style={{ left: `${xEnd}%` }}
          className="hw-fluid-collar absolute bottom-0 z-10 h-[10px] w-7 -translate-x-1/2 rounded-t-[4px]"
        />
      </div>

      {/* Mobile / Tablet centered vertical fluid conduit */}
      <div className="relative flex h-[68px] w-full flex-col items-center justify-center lg:hidden">
        <span className="hw-fluid-collar absolute top-0 z-10 h-[10px] w-7 rounded-b-[4px]" />
        <div
          style={{ '--fluid-span-y': '64px' }}
          className="hw-fluid-pipe-v relative h-full w-[20px] overflow-hidden"
        >
          <span className="hw-fluid-glass-specular-v absolute inset-y-0 left-[4px] w-[2px]" />
          {isLive && (
            <span
              style={{ left: '52%', width: '2px', height: '16px', animationDelay: '-0.9s' }}
              className="hw-fluid-streak hw-fluid-streak-v absolute top-0"
            />
          )}
          {MOBILE_VERTICAL_BUBBLES.map((bubble) =>
            isLive ? (
              <span
                key={bubble.id}
                style={{
                  left: bubble.left,
                  animationDelay: bubble.delay,
                  animationDuration: bubble.duration,
                }}
                className={`hw-fluid-bubble hw-fluid-bubble-down absolute top-0 ${bubble.size}`}
              />
            ) : (
              <span
                key={bubble.id}
                style={{ left: bubble.left, top: bubble.staticTop }}
                className={`hw-fluid-bubble absolute opacity-55 ${bubble.size}`}
              />
            )
          )}
        </div>
        <span className="hw-fluid-collar absolute bottom-0 z-10 h-[10px] w-7 rounded-t-[4px]" />
      </div>
    </div>
  );
}
