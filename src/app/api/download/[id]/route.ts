import { auth } from "../../../../auth";
import { db } from "../../../../db";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import path from "node:path";
const folder = (u: string) =>
  path.resolve(
    ".local",
    "digital",
    createHash("sha256").update(u).digest("hex"),
  );
export async function POST(req: Request) {
  let u = (await auth())?.user?.name;
  if (!u || req.headers.get("sec-fetch-site") !== "same-origin")
    return new Response(null, { status: 403 });
  if (Number(req.headers.get("content-length") || Infinity) > 32000000)
    return new Response(null, { status: 413 });
  let bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.subarray(1, 4).toString() !== "PNG")
    return new Response(null, { status: 422 });
  let name = randomUUID();
  await mkdir(folder(u), { recursive: true });
  await writeFile(path.join(folder(u), name), bytes);
  return Response.json({ name });
}
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let u = (await auth())?.user?.name,
    id = Number((await params).id);
  let row = await db.market.findUnique({ where: { id: 1 } });
  if (!row || !u) return new Response(null, { status: 401 });
  let s = JSON.parse(row.data),
    item = s.items.find((x) => x.id === id);
  if (!item?.digital || !s.users[u]?.downloads.includes(id))
    return new Response(null, { status: 403 });
  let key = s.assets?.[id];
  try {
    let png = key
      ? await readFile(path.join(folder(s.shops[item.shop].owner), key))
      : null;
    let svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1600" viewBox="-200 -200 400 400"><rect x="-200" y="-200" width="400" height="400" fill="#102e41"/>' +
      Array.from({ length: 3 }, (_, k) =>
        Array.from(
          { length: 12 },
          (_, i) =>
            '<path transform="rotate(' +
            (i * 30 + k * 15) +
            ") scale(" +
            [1, 0.64, 0.34][k] +
            ')" d="M0 -187 Q-63 -118 0 -41 Q63 -118 0 -187Z" fill="' +
            ["#00665f", "#f5bf91", "#fff9ed"][k] +
            '" stroke="#f8f7ef"/>',
        ).join(""),
      ).join("") +
      '<circle r="13" fill="#f5bf91"/></svg>';
    return new Response(png ? new Uint8Array(png) : svg, {
      headers: {
        "Content-Type": png ? "image/png" : "image/svg+xml",
        "Content-Disposition":
          'attachment; filename="dastavard-' +
          id +
          (png ? ".png" : ".svg") +
          '"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
