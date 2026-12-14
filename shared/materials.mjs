// Kept free of DOM and Node imports so the live scene and demo share one palette.
function finish(color, accentColor, glyph) {
  return { color, accentColor, glyph }
}

export const materials = {
  root: finish('#E2EEFF', '#7DD3FC', 'core'),
  'agy-self': finish('#6366F1', '#A5B4FC', 'diamond'),
  'agy-research': finish('#14B8A6', '#5EEAD4', 'compass'),
  'agy-browser': finish('#0EA5E9', '#7DD3FC', 'globe'),
  'agy-image': finish('#C084FC', '#F472B6', 'aperture'),
  'agy-custom': finish('#8B5CF6', '#C4B5FD', 'hexagon'),
  'agy-workflow': finish('#A855F7', '#E879F9', 'workflow'),
  'agy-swarm': finish('#F59E0B', '#FDE047', 'swarm'),
  claude: finish('#D97757', '#FFB074', 'starburst'),
  dsh: finish('#4D6BFE', '#67E8F9', 'prism'),
  'external-mcp': finish('#94A3B8', '#CBD5E1', 'plug'),
}
