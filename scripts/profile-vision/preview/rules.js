// Neither personal checks nor a first pick enter this calculation.
// The user's declared goal changes priority locally, after the blind reads.
const criteria = {
  smile: ["smile", "light", "pose", "background", "crop"],
  recognizable: ["light", "pose", "crop", "background"],
  framing: ["crop", "background", "light", "pose"],
  everyday: ["light", "background", "crop"],
};
const positive = { light: "even", pose: "front", background: "plain", smile: "teeth", crop: "room" };
export function assess([a,b], scene, preference) {
  if ([a,b].some(x=>x.portrait!=="yes")) return {decision:"insufficient", differences:[]};
  const measurable = a.pose===b.pose && a.pose==="front" && [a.span,b.span].every(Number.isFinite);
  const separate = measurable && Math.abs(a.span-b.span) >= 0.10;
  [a,b]=[a,b].map(x=>({...x, crop:separate ? x.span===Math.min(a.span,b.span) ? "room" : "tight" : "unknown"}));
  const fallback=scene==="work" ? "framing" : scene==="social" ? "recognizable" : "everyday";
  const priorities=criteria[Object.hasOwn(criteria,preference)?preference:fallback];
  const differences=Object.keys(positive).filter(k=>a[k] && b[k] && a[k]!=="unknown" && b[k]!=="unknown" && a[k]!==b[k]);
  const reason=priorities.find(k=>differences.includes(k));
  if (!reason) return {decision:"tie", differences};
  return {decision:a[reason]===positive[reason] ? "A":"B", reason, differences};
}
export function combine(readings, local) {
  const info={};
  for (const k of ["portrait","smile","pose","background","light"])
    info[k]=readings.every(r=>r[k]===readings[0][k])?readings[0][k]:"unknown";
  // The detector gives us horizontal cheek span in this frame. Never use
  // a model guess about hair or a geometry/beauty score to decide framing.
  info.span = local;
  return info;
}
