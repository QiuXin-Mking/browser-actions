const assert = require("node:assert/strict");
const photoId = (x) => Number(x?.mobi_photo_id || 0);
const sourceAt = (r, three, board) =>
  three
    ? r.boards[board].photos.filter((x) => x.region === "front_upper")
    : r.config[board].five_line[0].classfication.filter(photoId);
// 五线添加新水尺会改变数组下标，按逻辑位置比较，包含洗前、洗后和水上图。
function photoSlots(r, lines) {
  assert.ok([3, 5].includes(lines));
  const three = lines === 3;
  const rows = [];
  function keep(key, x) {
    if (photoId(x)) rows.push([...key, photoId(x)]);
  }
  if (three) {
    for (const [k, b] of Object.entries(r.boards)) {
      for (const x of b.pairs || []) {
        keep([k, x.region, "before", x.source_slot_id], x.before);
        keep([k, x.region, "after", x.pair_id], x.after);
      }
      for (const [region, g] of Object.entries(b.group_settings || {}))
        for (const [i, x] of (g.above_water_pairs || []).entries())
          for (const phase of ["before", "after"])
            keep([k, region, phase, "water", i], x[phase]);
    }
  } else {
    for (const [k, b] of Object.entries(r.config))
      for (const [i, line] of (b.five_line || []).entries()) {
        for (const [j, m] of (line.merge || []).entries())
          for (const x of m.data || [])
            for (const phase of ["before", "after"])
              keep(
                [k, i, phase, j, Number(x[phase]?.water_line || 0)],
                x[phase]
              );
        for (const phase of ["before", "after"])
          for (const [j, x] of (
            line[phase + "_above_water_photo"] || []
          ).entries())
            keep([k, i, phase, "water", j], x);
      }
  }
  return rows.sort();
}

function assertPhotoSlots(report, lines, expected) {
  assert.deepEqual(photoSlots(report, lines), [...expected].sort(), '清洗照片或位置发生非预期变化');
}

module.exports = { photoSlots, assertPhotoSlots, sourceAt, photoId };
