import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
let dir = URL(fileURLWithPath: args[1])
let outDir = URL(fileURLWithPath: args[2])
let width = 1440
let height = 900
let padX = 30.0
let padY = 20.0

func load(_ url: URL) -> CGImage {
    let src = CGImageSourceCreateWithURL(url as CFURL, nil)!
    return CGImageSourceCreateImageAtIndex(src, 0, nil)!
}

let bg = load(dir.appendingPathComponent("bg.jpg"))
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

let files = try FileManager.default.contentsOfDirectory(atPath: dir.path)
    .filter { $0.hasSuffix(".png") }
    .sorted()

for file in files {
    let shot = load(dir.appendingPathComponent(file))
    let ctx = CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    ctx.interpolationQuality = .high

    let W = Double(width), H = Double(height)
    let bgScale = max(W / Double(bg.width), H / Double(bg.height))
    let bw = Double(bg.width) * bgScale, bh = Double(bg.height) * bgScale
    ctx.draw(bg, in: CGRect(x: (W - bw) / 2, y: (H - bh) / 2, width: bw, height: bh))

    let scale = min((W - 2 * padX) / Double(shot.width), (H - 2 * padY) / Double(shot.height))
    let sw = Double(shot.width) * scale, sh = Double(shot.height) * scale
    ctx.draw(shot, in: CGRect(x: (W - sw) / 2, y: (H - sh) / 2, width: sw, height: sh))

    let out = outDir.appendingPathComponent(file)
    let dest = CGImageDestinationCreateWithURL(out as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(dest, ctx.makeImage()!, nil)
    CGImageDestinationFinalize(dest)
    print(out.lastPathComponent)
}
