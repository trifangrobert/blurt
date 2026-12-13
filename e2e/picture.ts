import { crc32, deflateSync } from 'node:zlib';

const chunk = (type: string, data: Buffer) => {
  const size = Buffer.alloc(4), check = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]);
  size.writeUInt32BE(data.length); check.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, check]);
};
/** A PNG. `at` gives the red, green, blue and alpha of a point. */
export function picture(width: number, height: number, at: (x: number, y: number) => number[] = () => [200, 40, 40, 255]): Buffer {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 6, 0, 0, 0], 8);
  const rows = Array.from({ length: height }, (_, y) => [0, ...Array.from({ length: width }, (_, x) => at(x, y)).flat()]).flat();
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.from(rows))), chunk('IEND', Buffer.alloc(0))]);
}
