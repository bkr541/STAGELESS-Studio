import Cocoa
import ApplicationServices

// rbax-discover: the STAGELESS Link comprehensive discovery reader, used only during a test recording.
//
// It reads everything Rekordbox exposes through the macOS Accessibility API (every element, role and attribute, parameterized
// attributes, action names, hit tests and notifications) and writes it straight to files in the session folder. It runs as its own
// process beside the production reader (rbax), so a long scan never delays the live deck values.
//
// READ ONLY. It never performs an action, never sets an attribute, never posts input events and never reads process memory.
// (AXUIElementSetMessagingTimeout only limits how long THIS process waits for a reply.)
//
//   rbax-discover --out <session dir> [--pid <n>] [--bundle <id>] [--once] [--prompt]
//       [--interval-ms 15000] [--min-gap-ms 3000] [--slice-ms 200] [--rest-ms 120] [--timeout-ms 1000]
//       [--max-elements 60000] [--max-depth 80] [--max-array 20000] [--grid-step 48] [--max-grid-points 1500]
//       [--max-bytes 3000000000] [--rotate-bytes 200000000]
//   stdin: "snapshot <reason>", "pause", "resume", "stop"; end of input stops it.
//   stdout: small JSON status lines only. The data goes to files.

let SCHEMA = "stageless.rekordbox-discovery/1"
let maxStringLength = 1_000_000

// MARK: configuration

struct Config {
    var out = ""
    var pid: pid_t? = nil
    var bundle = "com.pioneerdj.rekordboxdj"
    var once = false
    var prompt = false
    var intervalMs = 15000.0, minGapMs = 3000.0, sliceMs = 200.0, restMs = 120.0, timeoutMs = 1000.0
    var maxElements = 60000, maxDepth = 80, maxArray = 20000, gridStep = 48, maxGridPoints = 1500
    var maxBytes = 3_000_000_000, rotateBytes = 200_000_000
}

func parseConfig() -> Config {
    var c = Config()
    var args = Array(CommandLine.arguments.dropFirst())
    func take() -> String { args.isEmpty ? "" : args.removeFirst() }
    while !args.isEmpty {
        switch args.removeFirst() {
        case "--out": c.out = take()
        case "--pid": c.pid = pid_t(take())
        case "--bundle": c.bundle = take()
        case "--once": c.once = true
        case "--prompt": c.prompt = true
        case "--interval-ms": c.intervalMs = Double(take()) ?? c.intervalMs
        case "--min-gap-ms": c.minGapMs = Double(take()) ?? c.minGapMs
        case "--slice-ms": c.sliceMs = Double(take()) ?? c.sliceMs
        case "--rest-ms": c.restMs = Double(take()) ?? c.restMs
        case "--timeout-ms": c.timeoutMs = Double(take()) ?? c.timeoutMs
        case "--max-elements": c.maxElements = Int(take()) ?? c.maxElements
        case "--max-depth": c.maxDepth = Int(take()) ?? c.maxDepth
        case "--max-array": c.maxArray = Int(take()) ?? c.maxArray
        case "--grid-step": c.gridStep = max(8, Int(take()) ?? c.gridStep)
        case "--max-grid-points": c.maxGridPoints = Int(take()) ?? c.maxGridPoints
        case "--max-bytes": c.maxBytes = Int(take()) ?? c.maxBytes
        case "--rotate-bytes": c.rotateBytes = Int(take()) ?? c.rotateBytes
        default: break
        }
    }
    return c
}

let config = parseConfig()

/// With the screen locked macOS stops describing other applications' windows (each reports as the application itself), so every scan says
/// whether the screen was locked.
func screenLocked() -> Bool {
    let session = CGSessionCopyCurrentDictionary() as? [String: Any]
    return (session?["CGSSessionScreenIsLocked"] as? Bool) ?? false
}
func nowMs() -> Int { Int(Date().timeIntervalSince1970 * 1000) }
func say(_ object: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: object, options: [.sortedKeys]) else { return }
    var line = data; line.append(0x0A)
    FileHandle.standardOutput.write(line)
}

// MARK: files (incremental, rotated, bounded queue: a full queue slows the scan instead of dropping data)

final class Writer {
    private let queue = DispatchQueue(label: "writer")
    private let slots = DispatchSemaphore(value: 4000)
    private var handles: [String: FileHandle] = [:]
    private var sizes: [String: Int] = [:]
    private var parts: [String: Int] = [:]
    private var total = 0
    private(set) var capped = false
    let root: URL

    init(root: URL) {
        self.root = root
        for sub in ["accessibility", "diagnostics", "browser"] {
            try? FileManager.default.createDirectory(at: root.appendingPathComponent(sub), withIntermediateDirectories: true)
        }
    }

    private func url(_ name: String, _ part: Int) -> URL {
        root.appendingPathComponent(part == 1 ? "\(name).jsonl" : "\(name).\(String(format: "%03d", part)).jsonl")
    }

    private func handle(_ name: String) -> FileHandle? {
        if let h = handles[name], (sizes[name] ?? 0) < config.rotateBytes { return h }
        handles[name]?.closeFile()
        var part = parts[name] ?? 1
        if handles[name] != nil { part += 1 }
        // A restarted session appends after what is already there.
        while let size = (try? FileManager.default.attributesOfItem(atPath: url(name, part).path))?[.size] as? Int, size >= config.rotateBytes { part += 1 }
        let target = url(name, part)
        if !FileManager.default.fileExists(atPath: target.path) { FileManager.default.createFile(atPath: target.path, contents: nil) }
        guard let h = try? FileHandle(forWritingTo: target) else { return nil }
        h.seekToEndOfFile()
        handles[name] = h; parts[name] = part; sizes[name] = Int(h.offsetInFile)
        return h
    }

    /// `essential` records (errors, performance, session notes) are written even after the size cap.
    func write(_ name: String, _ object: [String: Any], essential: Bool = false) {
        guard JSONSerialization.isValidJSONObject(object), let data = try? JSONSerialization.data(withJSONObject: object, options: [.sortedKeys]) else {
            if name != "accessibility/accessibility-errors" { write("accessibility/accessibility-errors", ["t": nowMs(), "kind": "serialization", "stream": name, "keys": Array(object.keys)], essential: true) }
            return
        }
        var line = data; line.append(0x0A)
        slots.wait()
        queue.async {
            defer { self.slots.signal() }
            if self.total + line.count > config.maxBytes && !essential {
                if !self.capped {
                    self.capped = true
                    say(["type": "discovery", "event": "size-cap", "bytes": self.total])
                }
                return
            }
            guard let h = self.handle(name) else { return }
            h.write(line)
            self.sizes[name, default: 0] += line.count
            self.total += line.count
        }
    }

    func flush() { queue.sync { for h in handles.values { h.synchronizeFile() } } }
    var bytesWritten: Int { queue.sync { total } }
}

// MARK: Accessibility access

/// One lock around element reads and the element registry: the scan, the notification thread and the pointer sampler share them.
let axLock = NSRecursiveLock()
func locked<T>(_ body: () -> T) -> T { axLock.lock(); defer { axLock.unlock() }; return body() }

/// Stable ids for elements within one Rekordbox process: equal elements (CFEqual) get the same id.
final class Registry {
    private var ids: [AXUIElement: Int] = [:]
    private var next = 1
    func id(_ element: AXUIElement) -> Int {
        locked {
            if let known = ids[element] { return known }
            let id = next; next += 1; ids[element] = id
            return id
        }
    }
    func reset() { locked { ids.removeAll() } }
    var count: Int { locked { ids.count } }
}
let registry = Registry()

struct Errors {
    static var counts: [String: Int] = [:]
    /// Each distinct failure is written once with its first element; totals are written with every snapshot.
    static func note(_ writer: Writer, _ operation: String, _ role: String, _ attribute: String, _ code: Int, _ element: Int) {
        let key = "\(operation)|\(role)|\(attribute)|\(code)"
        locked {
            let seen = counts[key] ?? 0
            counts[key] = seen + 1
            if seen == 0 { writer.write("accessibility/accessibility-errors", ["t": nowMs(), "kind": "first", "operation": operation, "role": role, "attribute": attribute, "code": code, "element": element], essential: true) }
        }
    }
}

func cfString(_ v: AnyObject?) -> String? {
    guard let v = v, CFGetTypeID(v) == CFStringGetTypeID() else { return nil }
    return (v as! CFString) as String
}
func copyValue(_ e: AXUIElement, _ name: String) -> (AXError, AnyObject?) {
    var v: AnyObject?
    let error = AXUIElementCopyAttributeValue(e, name as CFString, &v)
    return (error, error == .success ? v : nil)
}
func value(_ e: AXUIElement, _ name: String) -> AnyObject? { copyValue(e, name).1 }
func string(_ e: AXUIElement, _ name: String) -> String? { cfString(value(e, name)) }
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
func frame(_ e: AXUIElement) -> CGRect? {
    guard let p = point(value(e, "AXPosition")), let s = size(value(e, "AXSize")) else { return nil }
    return CGRect(origin: p, size: s)
}
func rectArray(_ r: CGRect) -> [Double] { [Double(r.origin.x), Double(r.origin.y), Double(r.size.width), Double(r.size.height)] }

// MARK: typed serialization

func clipped(_ s: String) -> [String: Any] {
    if s.count <= maxStringLength { return ["ty": "string", "v": s] }
    return ["ty": "string", "v": String(s.prefix(maxStringLength)), "truncated": true, "originalLength": s.count]
}
func finite(_ d: Double) -> Any { d.isFinite ? d : String(d) }

/// Turns any Accessibility value into JSON that keeps its type. Element references become ids and are reported to `found`.
func encode(_ v: AnyObject, _ found: (AXUIElement) -> Void, _ depth: Int = 0) -> [String: Any] {
    if depth > 8 { return ["ty": "omitted", "reason": "nesting deeper than 8"] }
    let type = CFGetTypeID(v)
    if type == CFStringGetTypeID() { return clipped((v as! CFString) as String) }
    if type == CFBooleanGetTypeID() { return ["ty": "bool", "v": CFBooleanGetValue((v as! CFBoolean))] }
    if type == CFNumberGetTypeID() {
        let n = v as! NSNumber
        return CFNumberIsFloatType((v as! CFNumber)) ? ["ty": "float", "v": finite(n.doubleValue)] : ["ty": "int", "v": n.int64Value]
    }
    if type == AXUIElementGetTypeID() {
        let element = v as! AXUIElement
        found(element)
        return ["ty": "element", "id": registry.id(element)]
    }
    if type == AXValueGetTypeID() {
        let ax = v as! AXValue
        switch AXValueGetType(ax) {
        case .cgPoint: var p = CGPoint.zero; AXValueGetValue(ax, .cgPoint, &p); return ["ty": "point", "v": [finite(Double(p.x)), finite(Double(p.y))]]
        case .cgSize: var s = CGSize.zero; AXValueGetValue(ax, .cgSize, &s); return ["ty": "size", "v": [finite(Double(s.width)), finite(Double(s.height))]]
        case .cgRect: var r = CGRect.zero; AXValueGetValue(ax, .cgRect, &r); return ["ty": "rect", "v": rectArray(r).map(finite)]
        case .cfRange: var r = CFRange(location: 0, length: 0); AXValueGetValue(ax, .cfRange, &r); return ["ty": "range", "v": [r.location, r.length]]
        case .axError: var e = AXError.success; AXValueGetValue(ax, .axError, &e); return ["ty": "error", "code": Int(e.rawValue)]
        default: return ["ty": "unknown", "cfType": "AXValue(\(AXValueGetType(ax).rawValue))", "description": String(describing: ax)]
        }
    }
    if type == CFArrayGetTypeID() {
        let array = v as! [AnyObject]
        var out: [String: Any] = ["ty": "array", "count": array.count, "v": array.prefix(config.maxArray).map { encode($0, found, depth + 1) }]
        if array.count > config.maxArray { out["truncated"] = true }
        return out
    }
    if type == CFDictionaryGetTypeID() {
        var out: [String: Any] = [:]
        for (key, item) in v as! NSDictionary { out[String(describing: key)] = encode(item as AnyObject, found, depth + 1) }
        return ["ty": "dict", "v": out]
    }
    if type == CFURLGetTypeID() { return ["ty": "url", "v": (v as! URL).absoluteString] }
    if type == CFDateGetTypeID() { return ["ty": "date", "v": (v as! Date).timeIntervalSince1970] }
    if type == CFDataGetTypeID() {
        let data = v as! Data
        var out: [String: Any] = ["ty": "data", "length": data.count, "v": data.prefix(65536).base64EncodedString()]
        if data.count > 65536 { out["truncated"] = true }
        return out
    }
    if type == CFAttributedStringGetTypeID() {
        let text = v as! NSAttributedString
        var runs: [[String: Any]] = []
        text.enumerateAttributes(in: NSRange(location: 0, length: text.length)) { attributes, range, stop in
            var encoded: [String: Any] = [:]
            for (key, item) in attributes { encoded[key.rawValue] = encode(item as AnyObject, found, depth + 1) }
            runs.append(["range": [range.location, range.length], "attributes": encoded])
            if runs.count >= 500 { stop.pointee = true }
        }
        var out = clipped(text.string); out["ty"] = "attributedString"; out["runs"] = runs
        return out
    }
    if type == CGColor.typeID { return ["ty": "color", "v": ((v as! CGColor).components ?? []).map { finite(Double($0)) }] }
    return ["ty": "unknown", "cfType": (CFCopyTypeIDDescription(type) as String?) ?? "?", "description": String(describing: v)]
}

// MARK: reading one element

let relationAttributes: [String] = [
    "AXWindows", "AXChildren", "AXVisibleChildren", "AXContents", "AXRows", "AXVisibleRows", "AXSelectedRows", "AXColumns", "AXVisibleColumns",
    "AXSelectedColumns", "AXCells", "AXVisibleCells", "AXSelectedCells", "AXSelectedChildren", "AXDisclosedRows", "AXLinkedUIElements",
    "AXTabs", "AXRowHeaderUIElements", "AXColumnHeaderUIElements", "AXChildrenInNavigationOrder",
]
/// Asked for even when an element does not advertise them: some apps answer for attributes they do not list.
let probeAttributes: [String] = [
    "AXIdentifier", "AXLabel", "AXURL", "AXDocument", "AXFilename", "AXDOMIdentifier", "AXDOMClassList", "AXHelp", "AXDescription",
    "AXRows", "AXVisibleRows", "AXSelectedRows", "AXColumns", "AXContents", "AXHeader", "AXVisibleChildren", "AXValueDescription", "AXPlaceholderValue",
]

var settableCache: Set<String> = []
var actionDescriptions: [String: String] = [:]

struct ElementRecord {
    var json: [String: Any]
    var links: [(AXUIElement, String)]
}

/// Everything one element advertises, plus the structural attributes asked for regardless.
func readElement(_ e: AXUIElement, _ writer: Writer, evaluateParameterized: Bool) -> ElementRecord {
    locked {
        let id = registry.id(e)
        var links: [(AXUIElement, String)] = []
        var attributes: [String: Any] = [:]
        var truncated: [[String: Any]] = []
        let role = string(e, "AXRole") ?? ""
        let subrole = string(e, "AXSubrole")

        var namesRef: CFArray?
        let namesError = AXUIElementCopyAttributeNames(e, &namesRef)
        let names = (namesRef as? [String]) ?? []
        if namesError != .success { Errors.note(writer, "attributeNames", role, "", Int(namesError.rawValue), id) }

        let relations = names.filter { relationAttributes.contains($0) }
        let plain = names.filter { !relationAttributes.contains($0) }

        // Plain attributes in one round trip.
        if !plain.isEmpty {
            var values: CFArray?
            let error = AXUIElementCopyMultipleAttributeValues(e, plain as CFArray, AXCopyMultipleAttributeOptions(), &values)
            if error == .success, let list = values as? [AnyObject], list.count == plain.count {
                for (name, item) in zip(plain, list) {
                    let encoded = encode(item, { links.append(($0, name)) })
                    if (encoded["ty"] as? String) == "error" { Errors.note(writer, "value", role, name, (encoded["code"] as? Int) ?? 0, id) }
                    attributes[name] = encoded
                }
            } else {
                for name in plain {
                    let (one, item) = copyValue(e, name)
                    if let item = item { attributes[name] = encode(item, { links.append(($0, name)) }) }
                    else { attributes[name] = ["ty": "error", "code": Int(one.rawValue)]; Errors.note(writer, "value", role, name, Int(one.rawValue), id) }
                }
            }
        }

        // Element lists in counted chunks, so a long table is read completely or says how far it got.
        func readList(_ name: String, advertised: Bool) {
            var count: CFIndex = 0
            let countError = AXUIElementGetAttributeValueCount(e, name as CFString, &count)
            if countError != .success {
                if advertised {
                    // Not a countable list after all (or unreadable): read it as a plain value.
                    let (error, item) = copyValue(e, name)
                    if let item = item { attributes[name] = encode(item, { links.append(($0, name)) }) }
                    else { attributes[name] = ["ty": "error", "code": Int(error.rawValue)]; Errors.note(writer, "value", role, name, Int(error.rawValue), id) }
                }
                return
            }
            var items: [[String: Any]] = []
            var index = 0
            let limit = min(Int(count), config.maxArray)
            while index < limit {
                var chunk: CFArray?
                let error = AXUIElementCopyAttributeValues(e, name as CFString, index, min(500, limit - index), &chunk)
                guard error == .success, let list = chunk as? [AnyObject], !list.isEmpty else {
                    Errors.note(writer, "values", role, name, Int(error.rawValue), id)
                    truncated.append(["attribute": name, "reason": "read failed", "code": Int(error.rawValue), "read": index, "count": Int(count)])
                    break
                }
                for item in list { items.append(encode(item, { links.append(($0, name)) })) }
                index += list.count
            }
            if Int(count) > limit { truncated.append(["attribute": name, "reason": "max-array", "read": limit, "count": Int(count)]) }
            if advertised || count > 0 { attributes[name] = ["ty": "array", "count": Int(count), "v": items] }
        }
        for name in relations { readList(name, advertised: true) }

        var unadvertised: [String] = []
        for name in probeAttributes where !names.contains(name) {
            if relationAttributes.contains(name) {
                readList(name, advertised: false)
                if attributes[name] != nil { unadvertised.append(name) }
            } else if case (.success, let item?) = copyValue(e, name) {
                attributes[name] = encode(item, { links.append(($0, name)) })
                unadvertised.append(name)
            }
        }

        // Whether each attribute could be written, asked once per role. Information only; nothing is ever set.
        for name in names where settableCache.insert("\(role)|\(name)").inserted {
            var settable: DarwinBoolean = false
            let error = AXUIElementIsAttributeSettable(e, name as CFString, &settable)
            writer.write("accessibility/attribute-settable", ["role": role, "attribute": name, "settable": settable.boolValue, "code": Int(error.rawValue)])
        }

        var actionsRef: CFArray?
        var actions: [[String: Any]] = []
        if AXUIElementCopyActionNames(e, &actionsRef) == .success {
            for action in (actionsRef as? [String]) ?? [] {
                if actionDescriptions[action] == nil {
                    var description: CFString?
                    if AXUIElementCopyActionDescription(e, action as CFString, &description) == .success { actionDescriptions[action] = (description as String?) ?? "" }
                }
                actions.append(["name": action, "description": actionDescriptions[action] ?? ""])
            }
        }

        var parameterizedRef: CFArray?
        var parameterized: [String] = []
        if AXUIElementCopyParameterizedAttributeNames(e, &parameterizedRef) == .success { parameterized = (parameterizedRef as? [String]) ?? [] }
        if evaluateParameterized && !parameterized.isEmpty { evaluate(e, id, role, parameterized, attributes, writer, &links) }

        var json: [String: Any] = ["id": id, "role": role, "attributes": attributes]
        if let subrole = subrole { json["subrole"] = subrole }
        if !actions.isEmpty { json["actions"] = actions }
        if !parameterized.isEmpty { json["parameterized"] = parameterized }
        if !unadvertised.isEmpty { json["unadvertised"] = unadvertised }
        if !truncated.isEmpty { json["truncated"] = truncated }
        if namesError != .success { json["attributeNamesError"] = Int(namesError.rawValue) }
        return ElementRecord(json: json, links: links)
    }
}

// MARK: parameterized attributes (read-only queries with parameters known to be valid)

var parameterizedSamples: [String: Int] = [:]
/// Reading a table cell by cell is thousands of queries: done when a table is first seen, when its row count changes, and every 20th sighting.
var cellReads: [String: Int] = [:]

func evaluate(_ e: AXUIElement, _ id: Int, _ role: String, _ names: [String], _ attributes: [String: Any], _ writer: Writer, _ links: inout [(AXUIElement, String)]) {
    var characters: Int? = nil
    if case (.success, let n?) = copyValue(e, "AXNumberOfCharacters"), let number = n as? NSNumber { characters = number.intValue }

    func query(_ name: String, _ parameter: CFTypeRef, _ shown: Any) {
        var result: AnyObject?
        let error = AXUIElementCopyParameterizedAttributeValue(e, name as CFString, parameter, &result)
        var record: [String: Any] = ["t": nowMs(), "element": id, "role": role, "attribute": name, "parameter": shown, "code": Int(error.rawValue), "evaluated": true]
        if error == .success, let result = result { record["value"] = encode(result, { links.append(($0, name)) }) }
        writer.write("accessibility/parameterized", record)
    }
    func skip(_ name: String, _ reason: String) {
        writer.write("accessibility/parameterized", ["t": nowMs(), "element": id, "role": role, "attribute": name, "evaluated": false, "reason": reason])
    }

    for name in names {
        // Table cells are the point of the exercise: read them for every table, within bounds.
        if name == "AXCellForColumnAndRow" {
            var rows: CFIndex = 0, columns: CFIndex = 0
            _ = AXUIElementGetAttributeValueCount(e, "AXRows" as CFString, &rows)
            _ = AXUIElementGetAttributeValueCount(e, "AXColumns" as CFString, &columns)
            if rows == 0 || columns == 0 { skip(name, "the table reports no rows or columns"); continue }
            let seen = cellReads["\(id)|\(rows)|\(columns)", default: 0]
            cellReads["\(id)|\(rows)|\(columns)"] = seen + 1
            if seen % 20 != 0 { continue }
            let rowLimit = min(Int(rows), 200), columnLimit = min(Int(columns), 40)
            for row in 0..<rowLimit {
                for column in 0..<columnLimit {
                    query(name, [NSNumber(value: column), NSNumber(value: row)] as NSArray, ["column": column, "row": row])
                }
            }
            if Int(rows) > rowLimit || Int(columns) > columnLimit { skip(name, "bounded to \(rowLimit) of \(rows) rows and \(columnLimit) of \(columns) columns") }
            continue
        }
        let sample = "\(role)|\(name)"
        if (parameterizedSamples[sample] ?? 0) >= 5 { continue }
        parameterizedSamples[sample, default: 0] += 1
        switch name {
        case "AXStringForRange", "AXAttributedStringForRange", "AXBoundsForRange", "AXRTFForRange":
            guard let n = characters, n > 0 else { skip(name, "no AXNumberOfCharacters to bound a range"); continue }
            var range = CFRange(location: 0, length: min(n, 10000))
            guard let parameter = AXValueCreate(.cfRange, &range) else { continue }
            query(name, parameter, ["range": [0, range.length]])
        case "AXLineForIndex", "AXStyleRangeForIndex", "AXRangeForIndex":
            guard let n = characters, n > 0 else { skip(name, "no characters to index"); continue }
            query(name, 0 as CFNumber, ["index": 0])
        case "AXRangeForLine":
            query(name, 0 as CFNumber, ["line": 0])
        case "AXRangeForPosition":
            guard let r = frame(e) else { skip(name, "no frame"); continue }
            var centre = CGPoint(x: r.midX, y: r.midY)
            guard let parameter = AXValueCreate(.cgPoint, &centre) else { continue }
            query(name, parameter, ["point": [Double(centre.x), Double(centre.y)]])
        case "AXLayoutPointForScreenPoint", "AXScreenPointForLayoutPoint":
            guard let r = frame(e) else { skip(name, "no frame"); continue }
            var centre = CGPoint(x: r.midX, y: r.midY)
            guard let parameter = AXValueCreate(.cgPoint, &centre) else { continue }
            query(name, parameter, ["point": [Double(centre.x), Double(centre.y)]])
        default:
            skip(name, "parameter type unknown; not guessed")
        }
    }
}

// MARK: the scan

struct Target { let element: AXUIElement; let pid: pid_t; let app: NSRunningApplication? }

func findTarget() -> Target? {
    let app: NSRunningApplication?
    if let pid = config.pid {
        if kill(pid, 0) != 0 { return nil }
        app = NSRunningApplication(processIdentifier: pid)
        return Target(element: AXUIElementCreateApplication(pid), pid: pid, app: app)
    }
    app = NSRunningApplication.runningApplications(withBundleIdentifier: config.bundle).first
        ?? NSWorkspace.shared.runningApplications.first(where: { ($0.localizedName ?? "").lowercased() == "rekordbox" })
    guard let found = app, !found.isTerminated else { return nil }
    return Target(element: AXUIElementCreateApplication(found.processIdentifier), pid: found.processIdentifier, app: found)
}

func windowSummaries(_ target: Target) -> [[String: Any]] {
    locked {
        let windows = (value(target.element, "AXWindows") as? [AXUIElement]) ?? []
        return windows.map { w in
            var item: [String: Any] = ["id": registry.id(w), "role": string(w, "AXRole") ?? "", "subrole": string(w, "AXSubrole") ?? "", "title": string(w, "AXTitle") ?? ""]
            if let r = frame(w) { item["frame"] = rectArray(r) }
            for name in ["AXMain", "AXMinimized", "AXFullScreen", "AXModal", "AXFocused", "AXHidden"] {
                if let b = value(w, name) as? Bool { item[name] = b }
            }
            return item
        }
    }
}

final class Scanner {
    let writer: Writer
    private var previous: [Int: [String: String]] = [:]
    private var extraRoots: [AXUIElement] = []
    private var extraSeen: Set<AXUIElement> = []
    private(set) var snapshots = 0
    private var scannedMenuBar = false
    private(set) var tablesAndOutlines: [AXUIElement] = []

    init(writer: Writer) { self.writer = writer }

    func reset() { previous = [:]; extraRoots = []; extraSeen = []; scannedMenuBar = false; tablesAndOutlines = []; parameterizedSamples = [:]; cellReads = [:] }

    /// Elements a hit test found are traversed too: they may not be reachable from the hierarchy.
    func addRoot(_ e: AXUIElement) { locked { if extraSeen.insert(e).inserted && extraRoots.count < 2000 { extraRoots.append(e) } } }

    /// Breadth first over every element-bearing attribute, in slices with rests so Rekordbox keeps serving its own UI.
    func snapshot(_ target: Target, reason: String, shouldStop: () -> Bool) {
        snapshots += 1
        let number = snapshots
        let started = nowMs()
        let windows = windowSummaries(target)
        let screenWasLocked = screenLocked()
        writer.write("accessibility/full-snapshots", ["kind": "snapshot-start", "snapshot": number, "pid": Int(target.pid), "t": started, "reason": reason, "windows": windows, "screenLocked": screenWasLocked, "schema": SCHEMA])

        struct Item { let element: AXUIElement; let depth: Int; let window: Int?; let parent: Int?; let via: String }
        var queue: [Item] = []
        var queued: Set<AXUIElement> = []
        func push(_ element: AXUIElement, _ depth: Int, _ window: Int?, _ parent: Int?, _ via: String) {
            if queued.insert(element).inserted { queue.append(Item(element: element, depth: depth, window: window, parent: parent, via: via)) }
        }
        // Windows first, so every element is attributed to the window it was reached through.
        locked {
            for w in (value(target.element, "AXWindows") as? [AXUIElement]) ?? [] { push(w, 1, registry.id(w), registry.id(target.element), "AXWindows") }
        }
        push(target.element, 0, nil, nil, "application")
        if !scannedMenuBar, let bar = value(target.element, "AXMenuBar") { push(bar as! AXUIElement, 1, nil, registry.id(target.element), "AXMenuBar") }
        locked { for e in extraRoots { push(e, 1, nil, nil, "hit-test") } }

        var index = 0, slices = 0, depthSkipped = 0, busyMs = 0
        var current: [Int: [String: String]] = [:]
        var collections: [AXUIElement] = []
        var truncatedLists = 0
        var capped = false, cancelled = false
        // The menu bar is read once per process: it is large and its structure does not change with the music.
        let menuBar = value(target.element, "AXMenuBar").map { $0 as! AXUIElement }

        while index < queue.count {
            let sliceStart = nowMs()
            slices += 1
            while index < queue.count && Double(nowMs() - sliceStart) < config.sliceMs {
                if shouldStop() { cancelled = true; break }
                if index >= config.maxElements { capped = true; break }
                let item = queue[index]; index += 1
                let record = readElement(item.element, writer, evaluateParameterized: true)
                var json = record.json
                json["kind"] = "element"; json["snapshot"] = number; json["t"] = nowMs(); json["depth"] = item.depth; json["via"] = item.via
                if let w = item.window { json["window"] = w }
                if let p = item.parent { json["parent"] = p }
                writer.write("accessibility/full-snapshots", json)
                let id = (json["id"] as? Int) ?? 0
                var flat: [String: String] = [:]
                for (name, v) in (json["attributes"] as? [String: Any]) ?? [:] {
                    if let data = try? JSONSerialization.data(withJSONObject: v, options: [.sortedKeys, .fragmentsAllowed]) { flat[name] = String(decoding: data, as: UTF8.self) }
                }
                flat["#role"] = (json["role"] as? String) ?? ""
                current[id] = flat
                if let t = json["truncated"] as? [[String: Any]] { truncatedLists += t.count }
                let role = (json["role"] as? String) ?? ""
                if ["AXTable", "AXOutline", "AXList", "AXBrowser", "AXTextField", "AXSearchField"].contains(role) { collections.append(item.element) }
                for (child, via) in record.links {
                    if let bar = menuBar, scannedMenuBar, CFEqual(child, bar) { continue }
                    if item.depth + 1 > config.maxDepth { depthSkipped += 1; continue }
                    let isWindow = via == "AXWindows"
                    push(child, item.depth + 1, isWindow ? registry.id(child) : item.window, id, via)
                }
            }
            busyMs += nowMs() - sliceStart
            if cancelled || capped { break }
            if index < queue.count { usleep(useconds_t(config.restMs * 1000)) }
        }
        scannedMenuBar = true
        tablesAndOutlines = collections
        let complete = !cancelled && !capped && depthSkipped == 0 && truncatedLists == 0
        if !cancelled && !capped { writeChanges(number, current) ; previous = current }
        let ended = nowMs()
        var end: [String: Any] = [
            "kind": "snapshot-end", "snapshot": number, "t": ended, "startedAt": started, "durationMs": ended - started, "busyMs": busyMs, "slices": slices,
            "elements": index, "complete": complete, "reason": reason, "queuedUnread": queue.count - index, "depthSkipped": depthSkipped,
            "truncatedLists": truncatedLists, "cappedByMaxElements": capped, "cancelled": cancelled, "screenLocked": screenWasLocked || screenLocked(),
        ]
        writer.write("accessibility/full-snapshots", end)
        end["errorTotals"] = locked { Errors.counts }
        end["bytesWritten"] = writer.bytesWritten
        writer.write("diagnostics/capture-performance", end, essential: true)
        writer.flush()
        say(["type": "discovery", "event": "snapshot", "snapshot": number, "elements": index, "durationMs": ended - started, "complete": complete, "reason": reason])
    }

    private func writeChanges(_ number: Int, _ current: [Int: [String: String]]) {
        if previous.isEmpty { return }
        let t = nowMs()
        for (id, attributes) in current {
            guard let before = previous[id] else {
                writer.write("accessibility/element-changes", ["t": t, "snapshot": number, "element": id, "change": "appeared", "role": attributes["#role"] ?? ""])
                continue
            }
            for name in Set(before.keys).union(attributes.keys) where before[name] != attributes[name] {
                writer.write("accessibility/element-changes", ["t": t, "snapshot": number, "element": id, "change": "attribute", "role": attributes["#role"] ?? "", "attribute": name, "from": before[name] ?? NSNull(), "to": attributes[name] ?? NSNull()])
            }
        }
        for (id, attributes) in previous where current[id] == nil {
            writer.write("accessibility/element-changes", ["t": t, "snapshot": number, "element": id, "change": "disappeared", "role": attributes["#role"] ?? ""])
        }
    }
}

// MARK: hit testing

/// A short description of an element and its ancestors.
func describeBriefly(_ e: AXUIElement) -> [String: Any] {
    var item: [String: Any] = ["id": registry.id(e)]
    for (key, name) in [("role", "AXRole"), ("subrole", "AXSubrole"), ("title", "AXTitle"), ("description", "AXDescription"), ("identifier", "AXIdentifier"), ("help", "AXHelp")] {
        if let s = string(e, name), !s.isEmpty { item[key] = s }
    }
    if let v = value(e, "AXValue") { item["value"] = encode(v, { _ in }) }
    if let r = frame(e) { item["frame"] = rectArray(r) }
    return item
}
func ancestors(_ e: AXUIElement) -> [[String: Any]] {
    var chain: [[String: Any]] = []
    var current = e
    while chain.count < 20, let parent = value(current, "AXParent") {
        current = parent as! AXUIElement
        var item: [String: Any] = ["id": registry.id(current), "role": string(current, "AXRole") ?? ""]
        if let t = string(current, "AXTitle"), !t.isEmpty { item["title"] = t }
        chain.append(item)
    }
    return chain
}

/// What is at one screen point, asked of the target application only, so nothing of any other application is returned.
func hitTest(_ target: Target, _ p: CGPoint, kind: String, writer: Writer, scanner: Scanner, detail: Bool) {
    locked {
        var found: AXUIElement?
        let error = AXUIElementCopyElementAtPosition(target.element, Float(p.x), Float(p.y), &found)
        var record: [String: Any] = ["t": nowMs(), "kind": kind, "point": [Double(p.x), Double(p.y)], "code": Int(error.rawValue)]
        if error == .success, let element = found {
            var pid: pid_t = 0
            AXUIElementGetPid(element, &pid)
            if pid != target.pid { record["result"] = "other-process-ignored" }
            else {
                let brief = describeBriefly(element)
                let role = (brief["role"] as? String) ?? ""
                let generic = ["AXWindow", "AXGroup", "AXApplication", "AXUnknown", "AXLayoutArea"].contains(role) && brief["title"] == nil && brief["value"] == nil
                record["result"] = generic ? "generic-container" : "element"
                record["element"] = brief
                if detail {
                    record["ancestors"] = ancestors(element)
                    record["full"] = readElement(element, writer, evaluateParameterized: true).json
                }
                scanner.addRoot(element)
            }
        } else { record["result"] = error == .noValue ? "no-element" : "error" }
        writer.write("accessibility/hit-test-results", record)
    }
}

/// A bounded grid over every window of the target.
func gridHitTest(_ target: Target, writer: Writer, scanner: Scanner, shouldStop: () -> Bool) {
    let rects: [CGRect] = locked { ((value(target.element, "AXWindows") as? [AXUIElement]) ?? []).compactMap { frame($0) } }
    let area = rects.reduce(0.0) { $0 + Double($1.width * $1.height) }
    let step = max(Double(config.gridStep), (area / Double(max(1, config.maxGridPoints))).squareRoot())
    var points = 0
    let started = nowMs()
    for r in rects {
        var y = Double(r.minY) + step / 2
        while y < Double(r.maxY) {
            var x = Double(r.minX) + step / 2
            while x < Double(r.maxX) {
                if shouldStop() || points >= config.maxGridPoints {
                    writer.write("accessibility/hit-test-results", ["t": nowMs(), "kind": "grid-incomplete", "points": points, "reason": points >= config.maxGridPoints ? "max-grid-points" : "stopped"])
                    return
                }
                hitTest(target, CGPoint(x: x, y: y), kind: "grid", writer: writer, scanner: scanner, detail: false)
                points += 1
                if points % 50 == 0 { usleep(useconds_t(config.restMs * 1000)) }
                x += step
            }
            y += step
        }
    }
    writer.write("accessibility/hit-test-results", ["t": nowMs(), "kind": "grid-complete", "points": points, "step": step, "durationMs": nowMs() - started])
}

// MARK: notifications

let notificationNames: [String] = [
    "AXMainWindowChanged", "AXFocusedWindowChanged", "AXFocusedUIElementChanged", "AXApplicationActivated", "AXApplicationDeactivated",
    "AXApplicationHidden", "AXApplicationShown", "AXWindowCreated", "AXWindowMoved", "AXWindowResized", "AXWindowMiniaturized",
    "AXWindowDeminiaturized", "AXDrawerCreated", "AXSheetCreated", "AXHelpTagCreated", "AXValueChanged", "AXUIElementDestroyed",
    "AXElementBusyChanged", "AXSelectedChildrenChanged", "AXSelectedChildrenMoved", "AXSelectedRowsChanged", "AXSelectedColumnsChanged",
    "AXSelectedCellsChanged", "AXSelectedTextChanged", "AXRowCountChanged", "AXRowExpanded", "AXRowCollapsed", "AXTitleChanged",
    "AXResized", "AXMoved", "AXCreated", "AXLayoutChanged", "AXMenuOpened", "AXMenuClosed", "AXMenuItemSelected", "AXUnitsChanged",
    "AXAnnouncementRequested",
]
/// Notifications that suggest the browser or a deck changed, so a fresh snapshot is worth taking.
let snapshotTriggers: Set<String> = ["AXSelectedRowsChanged", "AXSelectedChildrenChanged", "AXRowCountChanged", "AXRowExpanded", "AXRowCollapsed", "AXWindowCreated", "AXSheetCreated", "AXTitleChanged", "AXLayoutChanged", "AXMenuOpened"]

final class Observer {
    let writer: Writer
    let requestSnapshot: (String) -> Void
    private var observer: AXObserver?
    private var runLoop: CFRunLoop?
    private var registered: [(AXUIElement, String)] = []
    private var watched: Set<AXUIElement> = []
    private var recent: [String: (second: Int, count: Int)] = [:]
    private(set) var suppressed: [String: Int] = [:]
    private(set) var received = 0

    init(writer: Writer, requestSnapshot: @escaping (String) -> Void) { self.writer = writer; self.requestSnapshot = requestSnapshot }

    func start(_ target: Target) {
        stop()
        var created: AXObserver?
        let callback: AXObserverCallback = { _, element, notification, refcon in
            guard let refcon = refcon else { return }
            Unmanaged<Observer>.fromOpaque(refcon).takeUnretainedValue().receive(element, notification as String)
        }
        let error = AXObserverCreate(target.pid, callback, &created)
        guard error == .success, let observer = created else {
            writer.write("accessibility/notifications", ["t": nowMs(), "kind": "observer-failed", "code": Int(error.rawValue)], essential: true)
            return
        }
        self.observer = observer
        let ready = DispatchSemaphore(value: 0)
        Thread {
            self.runLoop = CFRunLoopGetCurrent()
            CFRunLoopAddSource(CFRunLoopGetCurrent(), AXObserverGetRunLoopSource(observer), .defaultMode)
            ready.signal()
            CFRunLoopRun()
        }.start()
        ready.wait()
        register(target.element, "application", record: true)
        for w in (value(target.element, "AXWindows") as? [AXUIElement]) ?? [] { register(w, "window", record: true) }
    }

    private func register(_ element: AXUIElement, _ scope: String, record: Bool) {
        guard let observer = observer, watched.insert(element).inserted else { return }
        let refcon = Unmanaged.passUnretained(self).toOpaque()
        for name in notificationNames {
            let error = AXObserverAddNotification(observer, element, name as CFString, refcon)
            if error == .success { registered.append((element, name)) }
            if record { writer.write("accessibility/notifications", ["t": nowMs(), "kind": "registration", "name": name, "scope": scope, "element": registry.id(element), "ok": error == .success, "code": Int(error.rawValue)], essential: true) }
        }
    }

    /// Tables, outlines and fields found by a scan: some notifications are only delivered when asked of the element itself.
    func watch(_ elements: [AXUIElement]) {
        for element in elements.prefix(200) where watched.count < 400 { register(element, "collection", record: true) }
    }

    private func receive(_ element: AXUIElement, _ name: String) {
        received += 1
        let id = registry.id(element)
        // A value that changes many times a second (a running clock) is recorded twice a second and the rest are counted.
        let key = "\(id)|\(name)", second = nowMs() / 1000
        var entry = recent[key] ?? (second, 0)
        if entry.second != second { entry = (second, 0) }
        entry.count += 1; recent[key] = entry
        if entry.count > 2 { suppressed[name, default: 0] += 1; return }
        locked {
            var record = describeBriefly(element)
            record["t"] = nowMs(); record["kind"] = "notification"; record["name"] = name; record["element"] = id
            record["ancestors"] = ancestors(element)
            if let w = value(element, "AXWindow") { record["window"] = registry.id(w as! AXUIElement) }
            writer.write("accessibility/notifications", record)
        }
        if snapshotTriggers.contains(name) { requestSnapshot("notification:\(name)") }
    }

    func stop() {
        if let observer = observer {
            for (element, name) in registered { AXObserverRemoveNotification(observer, element, name as CFString) }
        }
        if !suppressed.isEmpty || received > 0 { writer.write("accessibility/notifications", ["t": nowMs(), "kind": "totals", "received": received, "rateLimited": suppressed], essential: true) }
        if let runLoop = runLoop { CFRunLoopStop(runLoop) }
        observer = nil; runLoop = nil; registered = []; watched = []; recent = [:]; suppressed = [:]; received = 0
    }
}

// MARK: control

final class Control {
    private let lock = NSLock()
    private var _stop = false, _paused = false
    private var _requests: [String] = []
    let wake = DispatchSemaphore(value: 0)
    var stop: Bool { get { lock.lock(); defer { lock.unlock() }; return _stop } set { lock.lock(); _stop = newValue; lock.unlock(); wake.signal() } }
    var paused: Bool { get { lock.lock(); defer { lock.unlock() }; return _paused } set { lock.lock(); _paused = newValue; lock.unlock(); wake.signal() } }
    func request(_ reason: String) { lock.lock(); if _requests.count < 50 { _requests.append(reason) }; lock.unlock(); wake.signal() }
    func takeRequests() -> [String] { lock.lock(); defer { _requests = []; lock.unlock() }; return _requests }
    var hasRequests: Bool { lock.lock(); defer { lock.unlock() }; return !_requests.isEmpty }
}

// MARK: main

if config.out.isEmpty { FileHandle.standardError.write("rbax-discover needs --out <session dir>\n".data(using: .utf8)!); exit(64) }
let writer = Writer(root: URL(fileURLWithPath: config.out))
let control = Control()

signal(SIGTERM, SIG_IGN); signal(SIGINT, SIG_IGN); signal(SIGHUP, SIG_IGN)
let signalSources: [DispatchSourceSignal] = [SIGTERM, SIGINT, SIGHUP].map { number in
    let source = DispatchSource.makeSignalSource(signal: number, queue: DispatchQueue.global())
    source.setEventHandler { control.stop = true; DispatchQueue.global().asyncAfter(deadline: .now() + 4) { writer.flush(); exit(0) } }
    source.resume()
    return source
}
signal(SIGPIPE, SIG_IGN)

if !config.once {
    DispatchQueue.global().async {
        while let line = readLine(strippingNewline: true) {
            let parts = line.split(separator: " ", maxSplits: 1).map(String.init)
            switch parts.first ?? "" {
            case "snapshot": control.request(parts.count > 1 ? parts[1] : "requested")
            case "pause": control.paused = true
            case "resume": control.paused = false; control.request("resumed")
            case "stop": control.stop = true
            default: break
            }
        }
        control.stop = true // the parent is gone
    }
}

var trusted = AXIsProcessTrusted()
if !trusted && config.prompt { trusted = AXIsProcessTrustedWithOptions([kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary) }
if !trusted {
    say(["type": "discovery", "event": "permission-missing"])
    writer.write("diagnostics/capture-performance", ["kind": "permission-missing", "t": nowMs()], essential: true)
    if config.once { writer.flush(); exit(2) }
    while !AXIsProcessTrusted() && !control.stop { usleep(1_000_000) }
}
AXUIElementSetMessagingTimeout(AXUIElementCreateSystemWide(), Float(config.timeoutMs / 1000))

let scanner = Scanner(writer: writer)
let observer = Observer(writer: writer) { reason in control.request(reason) }

func sessionNote(_ target: Target) {
    var note: [String: Any] = [
        "kind": "target", "t": nowMs(), "schema": SCHEMA, "pid": Int(target.pid),
        "name": target.app?.localizedName ?? "", "bundle": target.app?.bundleIdentifier ?? "",
        "macos": ProcessInfo.processInfo.operatingSystemVersionString,
        "screens": NSScreen.screens.map { rectArray($0.frame) },
        "volumes": ((try? FileManager.default.contentsOfDirectory(atPath: "/Volumes")) ?? []),
        "limits": ["maxElements": config.maxElements, "maxDepth": config.maxDepth, "maxArray": config.maxArray, "sliceMs": config.sliceMs, "restMs": config.restMs, "intervalMs": config.intervalMs, "minGapMs": config.minGapMs, "timeoutMs": config.timeoutMs, "gridStep": config.gridStep, "maxGridPoints": config.maxGridPoints, "maxBytes": config.maxBytes],
    ]
    if let url = target.app?.bundleURL, let info = Bundle(url: url)?.infoDictionary {
        note["version"] = (info["CFBundleShortVersionString"] as? String) ?? ""
        note["build"] = (info["CFBundleVersion"] as? String) ?? ""
    }
    writer.write("diagnostics/capture-performance", note, essential: true)
}

/// Pointer sampler: hold the pointer still over anything in Rekordbox for a second and what is there is recorded in full.
func pointerLoop(_ target: Target) {
    var last = CGPoint(x: -1, y: -1), since = nowMs(), recorded = CGPoint(x: -1, y: -1)
    while !control.stop && kill(target.pid, 0) == 0 {
        usleep(250_000)
        if control.paused { continue }
        guard let p = CGEvent(source: nil)?.location else { continue }
        if abs(p.x - last.x) > 2 || abs(p.y - last.y) > 2 { last = p; since = nowMs(); continue }
        if nowMs() - since < 1000 || (abs(p.x - recorded.x) <= 2 && abs(p.y - recorded.y) <= 2) { continue }
        let inside = locked { ((value(target.element, "AXWindows") as? [AXUIElement]) ?? []).contains { frame($0)?.contains(p) ?? false } }
        if inside { recorded = p; hitTest(target, p, kind: "pointer", writer: writer, scanner: scanner, detail: true) }
    }
}

var currentPid: pid_t = 0
var lastSnapshotEnd = 0, lastGrid = 0
var waiting = false

while !control.stop {
    guard let target = findTarget() else {
        if !waiting { waiting = true; say(["type": "discovery", "event": "not-running"]); observer.stop(); currentPid = 0 }
        if config.once { break }
        usleep(1_000_000)
        continue
    }
    waiting = false
    if target.pid != currentPid {
        currentPid = target.pid
        registry.reset(); scanner.reset()
        sessionNote(target)
        observer.start(target)
        say(["type": "discovery", "event": "target", "pid": Int(target.pid)])
        lastSnapshotEnd = 0; lastGrid = 0
        if !config.once { Thread { pointerLoop(target) }.start() }
    }
    if control.paused { _ = control.wake.wait(timeout: .now() + .milliseconds(500)); continue }

    let requests = control.takeRequests()
    let since = nowMs() - lastSnapshotEnd
    let due = lastSnapshotEnd == 0 || Double(since) >= config.intervalMs || (!requests.isEmpty && Double(since) >= config.minGapMs)
    if !due {
        for r in requests { control.request(r) } // too soon: keep them for the next allowed scan
        usleep(250_000)
        continue
    }
    let reason = lastSnapshotEnd == 0 ? "initial" : requests.isEmpty ? "periodic" : requests.joined(separator: ",")
    // The grid runs on the first pass and when a deck or the browser changed, at most every 30 s; what it finds is scanned too.
    if lastGrid == 0 || (!requests.isEmpty && nowMs() - lastGrid > 30000) {
        gridHitTest(target, writer: writer, scanner: scanner, shouldStop: { control.stop })
        lastGrid = nowMs()
    }
    scanner.snapshot(target, reason: reason, shouldStop: { control.stop || control.paused })
    observer.watch(scanner.tablesAndOutlines)
    lastSnapshotEnd = nowMs()
    if config.once { break }
}

// --once also listens briefly, so notifications that follow the scan are recorded.
if config.once && currentPid != 0 { usleep(useconds_t(Double(config.intervalMs) * 1000)) }
observer.stop()
writer.write("diagnostics/capture-performance", ["kind": "stopped", "t": nowMs(), "snapshots": scanner.snapshots, "elementsRegistered": registry.count, "errorTotals": locked { Errors.counts }, "sizeCapReached": writer.capped], essential: true)
writer.flush()
say(["type": "discovery", "event": "stopped", "snapshots": scanner.snapshots])
exit(0)
