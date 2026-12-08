import { InvalidScreenshotError } from "./invalid-screenshot.error.ts";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export class Screenshot {
  private readonly _bytes: Uint8Array;

  private constructor(bytes: Uint8Array) {
    this._bytes = bytes;
  }

  static png(bytes: Uint8Array): Screenshot {
    if (!hasPngSignature(bytes)) {
      throw new InvalidScreenshotError();
    }

    return new Screenshot(bytes.slice());
  }

  get bytes(): Uint8Array {
    return this._bytes.slice();
  }
}

function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.byteLength < PNG_SIGNATURE.length) {
    return false;
  }

  return PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);
}
