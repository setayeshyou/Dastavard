// Read the movie timebase from ISO BMFF mvhd (versions 0 and 1).
export function movieDuration(file: Buffer) {
  function scan(start: number, end: number, inside: boolean): number {
    for (let i = start; i + 8 <= end;) {
      const size = file.readUInt32BE(i),
        type = file.toString("ascii", i + 4, i + 8);
      const head = size === 1 ? 16 : 8;
      const len =
        size === 1 ? Number(file.readBigUInt64BE(i + 8)) : size || end - i;
      if (len < head || i + len > end) break;
      if (!inside && type === "moov") return scan(i + head, i + len, true);
      if (inside && type === "mvhd") {
        const v = file[i + head],
          offset = i + head + (v === 1 ? 20 : 12);
        if (v > 1 || offset + (v ? 12 : 8) > i + len) break;
        const scale = file.readUInt32BE(offset);
        const ticks = v
          ? Number(file.readBigUInt64BE(offset + 4))
          : file.readUInt32BE(offset + 4);
        if (ticks > 0 && scale > 0) return ticks / scale;
      }
      i += len;
    }
    throw Error("زمان ویدیو خوانده نشد.");
  }
  return scan(0, file.length, false);
}
