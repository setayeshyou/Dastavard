import { auth } from "../../../../auth";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const folder = path.resolve(".local", "uploads");
const types = {
  webp: "image/webp",
  jpg: "image/jpeg",
  png: "image/png",
  mp4: "video/mp4",
};
export async function POST(req: Request) {
  if (!(await auth()) || req.headers.get("sec-fetch-site") !== "same-origin")
    return new Response(null, { status: 403 });
  if (Number(req.headers.get("content-length") || Infinity) > 32000000)
    return new Response(null, { status: 413 });
  let bytes = Buffer.from(await req.arrayBuffer()),
    ext =
      bytes.subarray(4, 8).toString() === "ftyp" &&
      bytes.subarray(8, 12).toString() !== "avif"
        ? "mp4"
        : bytes[0] === 255 && bytes[1] === 216
          ? "jpg"
          : bytes.subarray(1, 4).toString() === "PNG"
            ? "png"
            : bytes.subarray(8, 12).toString() === "WEBP"
              ? "webp"
              : "";
  if (!ext || types[ext] !== req.headers.get("content-type"))
    return new Response(null, { status: 422 });
  let name = randomUUID() + "." + ext;
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, name), bytes);
  return Response.json({ url: "/api/file/" + name });
}
export async function GET(
  req: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  let { name } = await params;
  if (!/^[a-f0-9-]+\.(jpg|webp|png|mp4)$/.test(name))
    return new Response(null, { status: 404 });
  try {
    return new Response(
      new Uint8Array(await readFile(path.join(folder, name))),
      {
        headers: {
          "Content-Type": types[name.split(".")[1]],
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch {
    return new Response(null, { status: 404 });
  }
}
