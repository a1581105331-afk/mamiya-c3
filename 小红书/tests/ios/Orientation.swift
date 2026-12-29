// A four-corner colour chart with a rotate-right EXIF orientation. Synthetic
// and used only in WKWebView checks, never included in the submitted ZIP.
import CoreGraphics
import ImageIO
import Foundation
let w=1280, h=960
let ctx=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:CGColorSpace(name:CGColorSpace.sRGB)!,bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
for (i,colour) in [[0.1,0.12,0.85],[0.8,0.8,0.1],[0.9,0.1,0.1],[0.12,0.8,0.1]].enumerated(){
    ctx.setFillColor(red:colour[0],green:colour[1],blue:colour[2],alpha:1)
    ctx.fill(CGRect(x:(i%2)*640,y:(i/2)*480,width:640,height:480))
}
let image=ctx.makeImage()!
for kind in ["public.heic","public.jpeg"]{
 let url=URL(fileURLWithPath:CommandLine.arguments[1]).appendingPathComponent("chart."+kind.dropFirst(7))
 let target=CGImageDestinationCreateWithURL(url as CFURL,kind as CFString,1,nil)!
 CGImageDestinationAddImage(target,image,[kCGImagePropertyOrientation:6, kCGImagePropertyTIFFDictionary:[kCGImagePropertyTIFFOrientation:6,kCGImagePropertyTIFFSoftware:"Internal WKWebView Chart"], kCGImagePropertyExifDictionary:[kCGImagePropertyExifPixelXDimension:w,kCGImagePropertyExifPixelYDimension:h], kCGImageDestinationLossyCompressionQuality:0.93] as CFDictionary)
 if !CGImageDestinationFinalize(target){fatalError(kind+" unsupported")}
}
