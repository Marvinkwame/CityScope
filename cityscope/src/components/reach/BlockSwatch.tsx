/** A flat-topped hexagon, the shape of a block on the map. */
const HEXAGON = '4,0.5 12,0.5 15.5,7 12,13.5 4,13.5 0.5,7';

/** A key's block. Its faint edge lets even the darkest class show its shape. */
function BlockSwatch({ colour, opacity = 1 }: { colour: string; opacity?: number }) {
  return (
    <svg width={16} height={14} viewBox="0 0 16 14" aria-hidden focusable="false">
      <polygon points={HEXAGON} fill={colour} fillOpacity={opacity} stroke="rgba(255,255,255,0.14)" />
    </svg>
  );
}

export default BlockSwatch;
