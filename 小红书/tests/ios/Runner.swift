import UIKit
import WebKit

// This project-only iOS test target hosts the exact unzipped release.
// Fixtures, output and native stubs are outside the production web root.
@main
final class PhoneCheck: UIResponder, UIApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    var window: UIWindow?
    var frame: WKWebView!
    let results = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    func application(_ application: UIApplication, didFinishLaunchingWithOptions opts: [UIApplication.LaunchOptionsKey:Any]? = nil) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        self.window = window
        let root = UIViewController()
        root.view.backgroundColor = .black
        let config=WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = WKWebsiteDataStore.nonPersistent()
        config.userContentController.add(self, name:"probe")
        window.rootViewController=root
        window.makeKeyAndVisible()
        root.view.layoutIfNeeded()
        let insets=window.safeAreaInsets
        let bounds=window.bounds
        let shim = """
        const testWidth=\(bounds.width), testHeight=\(bounds.height), testTop=\(insets.top), testBottom=\(insets.bottom);
        const testReply=(kind,data)=>window.webkit.messageHandlers.probe.postMessage({kind,data});
        window.addEventListener('error',event=>testReply('error',String(event.message)));
        window.addEventListener('unhandledrejection',event=>testReply('error',String(event.reason)));
        // Exercise real bundled audio decoding without sounding a test roll
        // through the host speakers. This shim only exists in the test runner.
        window.testAudio={requests:[],played:[],failed:[]};
        const play=HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play=function(...args){
            if(this.tagName!=='AUDIO')return play.apply(this,args);
            this.muted=true;
            const name=this.src.split('/').pop().split('.')[0];
            testAudio.requests.push(name);
            const p=play.apply(this,args);
            p.then(()=>testAudio.played.push(name)).catch(e=>{
                if(e.name!=='AbortError')testAudio.failed.push(name+' '+e.name);
            });
            return p;
        };
        window.stalls=[];
        if(window.WebGL2RenderingContext){
            const obj=WebGL2RenderingContext.prototype;
            for(const key of ['linkProgram','getProgramInfoLog','getProgramParameter','drawElements','drawArrays','bufferData','getUniformLocation','clientWaitSync']){
                const original=obj[key];
                if(!original)continue;
                const fn=function(...args){
                    const start=performance.now(),v=original.apply(this,args),d=performance.now()-start;
                    if(d>=20&&stalls.length<140)stalls.push([key,Math.round(start),Math.round(d)]);
                    return v;
                };
                obj[key]=fn;
            }
        }
        window.testRequests=0;
        Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async opts=>{
            window.testRequests++;
            if(opts.audio!==false)throw Error('Audio requested');
            throw new DOMException('Denied by fixture','NotAllowedError')
        }}});
        window.testStages=[];
        window.addEventListener('DOMContentLoaded',()=>{
            const id=s=>document.getElementById(s);
            const state=id('visualPort');
            const sample=()=>{
                const key=state.dataset.state==='loading'?id('loadCount').textContent:state.dataset.state;
                if(window.testStages.length&&testStages[testStages.length-1][0]===key)return;
                const active=!id('modelAction').disabled||!!document.querySelector('#parts button:enabled');
                testStages.push([key,Math.round(performance.now()),active,!id('return').disabled,!id('hero').hidden]);
            };
            new MutationObserver(sample).observe(id('visual'),{childList:true,subtree:true,attributes:true});
            sample();
        });
        window.xhs={launchOptions:{miniToolEnv:{buildVersion:9560001}},miniTool:{
            getWindowInfo:async()=>({windowWidth:testWidth,windowHeight:testHeight,safeArea:{top:testTop,bottom:testHeight-testBottom,left:0,right:testWidth},menuButtons:{capsule:{top:testTop+4,left:testWidth-103,right:testWidth-9,bottom:testTop+38,width:94,height:34}}}),
            saveImageToPhotosAlbum:async params=>{testReply('saveFixture',params.filePath.slice(0,23));return {errMsg:'saveImageToPhotosAlbum:ok'}}
        }};
        """
        config.userContentController.addUserScript(WKUserScript(source:shim, injectionTime:.atDocumentStart,forMainFrameOnly:true))
        frame=WKWebView(frame:root.view.bounds,configuration:config)
        frame.autoresizingMask=[.flexibleWidth,.flexibleHeight]
        frame.scrollView.contentInsetAdjustmentBehavior = .never
        frame.navigationDelegate=self
        frame.isOpaque=false
        root.view.addSubview(frame)
        let url=Bundle.main.resourceURL!.appendingPathComponent("release/index.html")
        frame.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())
        return true
    }
    func record(_ name:String,_ data:Any){
        if let bytes=try? JSONSerialization.data(withJSONObject:["value":data],options:[.prettyPrinted,.sortedKeys]) {
            try? bytes.write(to:results.appendingPathComponent(name+".json"),options:.atomic)
        }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView){record("error","Web process exited")}
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        let tests=try! String(contentsOf:Bundle.main.url(forResource:"flow",withExtension:"js")!,encoding:.utf8)
        webView.evaluateJavaScript(tests){_,error in
            if let error=error {self.record("error",error.localizedDescription)}
        }
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage){
        guard let body=message.body as? [String:Any], let name=body["kind"] as? String, name.range(of:"^[a-zA-Z0-9-]+$",options:.regularExpression) != nil else {return}
        if name.hasPrefix("snap"){
            let config=WKSnapshotConfiguration()
            config.snapshotWidth=NSNumber(value:Double(frame.bounds.width))
            frame.takeSnapshot(with:config){ image,error in
                if let image=image{
                    let format=UIGraphicsImageRendererFormat()
                    format.scale=1
                    let scaled=UIGraphicsImageRenderer(size:self.frame.bounds.size,format:format).image{_ in
                        image.draw(in:self.frame.bounds)
                    }
                    if let png=scaled.pngData(){try? png.write(to:self.results.appendingPathComponent(name+".png"))}
                }
                self.frame.evaluateJavaScript("window.snapDone && window.snapDone()",completionHandler:nil)
            }
        }else{record(name,body["data"] ?? "")}
    }
}
