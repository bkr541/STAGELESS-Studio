import Cocoa
import ApplicationServices

// rbax: the STAGELESS Link reader. It reads what Rekordbox shows in its own window through the macOS Accessibility API.
// It reads no audio and no screen pixels, and it changes nothing in Rekordbox.
//   rbax check            -> {"accessibility":bool,"rekordbox":bool}
//   rbax stream [--prompt] -> one JSON object per line on stdout:
//       {"type":"status","status":"permission-missing"|"not-running"|"running"}   when that changes (it waits, and carries on, while permission is missing)
//       {"type":"snapshot","t":ms,"readMs":n,"window":{x,y,w,h},"elements":[{r,v,t,h,x,y,w,hh,e}]}   about 4 times a second while
//       Rekordbox's window shows something new, and once a second otherwise.
//   `--prompt` asks macOS to show its Accessibility permission prompt when the permission is missing.
// Exits when stdin closes, so it never outlives STAGELESS.

let interestingRoles: Set<String> = ["AXStaticText", "AXButton", "AXRadioButton", "AXSlider", "AXPopUpButton", "AXCheckBox"]

func attr(_ e: AXUIElement, _ name: String) -> AnyObject? {
    var v: AnyObject?
    return AXUIElementCopyAttributeValue(e, name as CFString, &v) == .success ? v : nil
}
func text(_ v: AnyObject?) -> String? {
    guard let v = v else { return nil }
    if CFGetTypeID(v) != CFStringGetTypeID() && CFGetTypeID(v) != CFNumberGetTypeID() { return nil }
    let s = "\(v)"
    return s.isEmpty ? nil : s
}
func point(_ v: AnyObject?) -> CGPoint? {
    guard let v = v, CFGetTypeID(v) == AXValueGetTypeID() else { return nil }
    var p = CGPoint.zero
    return AXValueGetValue(v as! AXValue, .cgPoint, &p) ? p : nil
}
func size(_ v: AnyObject?) -> CGSize? {
    guard let v = v, CFGetTypeID(v) == AXValueGetTypeID() else { return nil }
    var s = CGSize.zero
    return AXValueGetValue(v as! AXValue, .cgSize, &s) ? s : nil
}
func nowMs() -> Double { Date().timeIntervalSince1970 * 1000 }
func rekordbox() -> NSRunningApplication? {
    NSRunningApplication.runningApplications(withBundleIdentifier: "com.pioneerdj.rekordboxdj").first
        ?? NSWorkspace.shared.runningApplications.first(where: { ($0.localizedName ?? "").lowercased() == "rekordbox" })
}
func emit(_ object: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: object, options: []) else { return }
    var line = data
    line.append(0x0A)
    FileHandle.standardOutput.write(line)
}
// With the screen locked the walk under Rekordbox's window never reached a bottom: the reader recursed 37,000 levels deep until it
// crashed (crash report of 2026-12-08), probably because an element listed one it was inside. So never follow an element back into one
// it is inside, and cap the depth and the number read (a recorded normal read was about 370 elements).
let maxDepth = 80
let maxElements = 20_000
func walk<E>(_ root: E, children: (E) -> [E], same: (E, E) -> Bool, _ visit: (E) -> Void) {
    var inside: [E] = []
    var count = 0
    func step(_ e: E) {
        if count >= maxElements || inside.count >= maxDepth || inside.contains(where: { same($0, e) }) { return }
        count += 1
        visit(e)
        inside.append(e)
        for child in children(e) { step(child) }
        inside.removeLast()
    }
    step(root)
}

let args = CommandLine.arguments
let mode = args.count > 1 ? args[1] : "check"

if mode == "check" {
    emit(["accessibility": AXIsProcessTrusted(), "rekordbox": rekordbox() != nil])
    exit(0)
}

// Stop with our parent: a closed stdin means STAGELESS is gone.
DispatchQueue.global().async {
    while FileHandle.standardInput.availableData.count > 0 {}
    exit(0)
}

let prompt = args.contains("--prompt")
var lastStatus = ""
func status(_ value: String) {
    if value != lastStatus { lastStatus = value; emit(["type": "status", "status": value]) }
}

var trusted = AXIsProcessTrusted()
if !trusted && prompt {
    trusted = AXIsProcessTrustedWithOptions([kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary)
}
// Without Accessibility permission, say so and keep checking once a second: the reader connects by itself as soon as it is granted.
if !trusted {
    status("permission-missing")
    while !AXIsProcessTrusted() { usleep(1_000_000) }
}

var previousKey = ""
var lastEmit = 0.0
while true {
    let started = nowMs()
    guard let app = rekordbox() else {
        status("not-running"); previousKey = ""; usleep(1_000_000); continue
    }
    status("running")
    let root = AXUIElementCreateApplication(app.processIdentifier)
    let windows = (attr(root, kAXWindowsAttribute) as? [AXUIElement]) ?? []
    // Rekordbox's main window is the largest one. The first listed window is not it while a tooltip or menu is showing (a tooltip is its
    // own small window), which blanked both decks every time the pointer rested on a control.
    func area(_ w: AXUIElement) -> CGFloat { let s = size(attr(w, "AXSize")) ?? .zero; return s.width * s.height }
    if let window = windows.max(by: { area($0) < area($1) }) {
        let origin = point(attr(window, "AXPosition")) ?? .zero
        let extent = size(attr(window, "AXSize")) ?? .zero
        var elements: [[String: Any]] = []
        walk(window, children: { (attr($0, kAXChildrenAttribute) as? [AXUIElement]) ?? [] }, same: { CFEqual($0, $1) }) { e in
            let role = (attr(e, "AXRole") as? String) ?? ""
            guard interestingRoles.contains(role) else { return }
            let value = text(attr(e, "AXValue")), title = text(attr(e, "AXTitle")), help = text(attr(e, "AXHelp"))
            guard value != nil || title != nil || help != nil else { return }
            var item: [String: Any] = ["r": role]
            if let value = value { item["v"] = value }
            if let title = title { item["t"] = title }
            // The help text names what an element is; its first 70 characters are enough to tell them apart.
            if let help = help { item["h"] = String(help.prefix(70)) }
            if let p = point(attr(e, "AXPosition")), let s = size(attr(e, "AXSize")) {
                item["x"] = Int(p.x); item["y"] = Int(p.y); item["w"] = Int(s.width); item["hh"] = Int(s.height)
            }
            elements.append(item)
        }
        let key = (try? JSONSerialization.data(withJSONObject: elements, options: [.sortedKeys])).map { String(decoding: $0, as: UTF8.self) } ?? ""
        if key != previousKey || nowMs() - lastEmit > 1000 {
            previousKey = key; lastEmit = nowMs()
            emit(["type": "snapshot", "t": Int(started), "readMs": Int(nowMs() - started),
                  "window": ["x": Int(origin.x), "y": Int(origin.y), "w": Int(extent.width), "h": Int(extent.height)],
                  "elements": elements])
        }
    }
    let wait = 250 - (nowMs() - started)
    if wait > 0 { usleep(useconds_t(wait * 1000)) }
}
