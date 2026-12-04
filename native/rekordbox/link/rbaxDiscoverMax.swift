import Cocoa
import ApplicationServices

// The exhaustive parts of rbax-discover: explicit attribute queries, parameterized attributes, recovery of destroyed elements,
// accessibility activation, system-wide comparison, the fine hit-test grid, system configuration and the guided test commands.

// MARK: attributes asked for whether or not an element advertises them

/// The structural and identity attributes asked for in every discovery run.
let standardExplicitAttributes: [String] = [
    "AXIdentifier", "AXLabel", "AXURL", "AXDocument", "AXFilename", "AXDOMIdentifier", "AXDOMClassList", "AXHelp", "AXDescription",
    "AXRows", "AXVisibleRows", "AXSelectedRows", "AXColumns", "AXContents", "AXHeader", "AXVisibleChildren", "AXValueDescription", "AXPlaceholderValue",
]
/// Maximum discovery asks every element for all of these.
let maximumExplicitAttributes: [String] = [
    // browser structure
    "AXRows", "AXVisibleRows", "AXSelectedRows", "AXColumns", "AXVisibleColumns", "AXSelectedColumns", "AXCells", "AXVisibleCells",
    "AXSelectedCells", "AXContents", "AXChildren", "AXVisibleChildren", "AXSelectedChildren", "AXChildrenInNavigationOrder", "AXLinkedUIElements",
    // table and hierarchy metadata
    "AXRowCount", "AXColumnCount", "AXHeader", "AXRowHeaderUIElements", "AXColumnHeaderUIElements", "AXDisclosedRows", "AXDisclosedByRow",
    "AXDisclosureLevel", "AXDisclosing", "AXIndex", "AXRowIndexRange", "AXColumnIndexRange", "AXTabs", "AXSections", "AXSortDirection",
    // identity and description
    "AXRole", "AXSubrole", "AXRoleDescription", "AXIdentifier", "AXTitle", "AXDescription", "AXHelp", "AXValue", "AXValueDescription",
    "AXPlaceholderValue", "AXLabel", "AXSelected", "AXSelectedText", "AXSelectedTextRange", "AXVisibleCharacterRange", "AXNumberOfCharacters",
    "AXInsertionPointLineNumber", "AXURL", "AXDocument", "AXFilename", "AXDOMIdentifier", "AXDOMClassList",
    // state, geometry, relationships
    "AXPosition", "AXSize", "AXFrame", "AXHidden", "AXEnabled", "AXFocused", "AXExpanded", "AXMinValue", "AXMaxValue", "AXValueIncrement",
    "AXAllowedValues", "AXOrientation", "AXParent", "AXWindow", "AXTopLevelUIElement", "AXTitleUIElement", "AXServesAsTitleForUIElements",
    "AXWindows", "AXMainWindow", "AXFocusedWindow", "AXFocusedUIElement", "AXMenuBar", "AXMain", "AXMinimized", "AXModal", "AXFrontmost", "AXFullScreen",
    // activation (read here; written only by Activation)
    "AXEnhancedUserInterface", "AXManualAccessibility",
]
/// Not among Apple's published attribute constants: framework-specific or exploratory, and reported as such.
let exploratoryAttributes: [String] = ["AXCells", "AXVisibleCells", "AXChildrenInNavigationOrder", "AXFrame", "AXLabel", "AXDOMIdentifier", "AXDOMClassList", "AXFullScreen", "AXSections", "AXEnhancedUserInterface", "AXManualAccessibility"]
let explicitAttributes: [String] = config.maximum ? maximumExplicitAttributes : standardExplicitAttributes

func outcome(_ code: Int) -> String {
    switch code {
    case -25205, -25208, -25207: return "unsupported"
    case -25212: return "noValue"
    case -25202: return "invalid"
    case -25204: return "timeout" // cannot complete: the application did not answer in time
    default: return "failed"
    }
}

/// Asks for attributes an element does not advertise, in one round trip, and says what happened to each one.
func queryExplicit(_ e: AXUIElement, _ names: [String], _ attributes: inout [String: Any], _ links: inout [(AXUIElement, String)]) -> (report: [String: Any], answered: [String]) {
    if names.isEmpty { return ([:], []) }
    var grouped: [String: [String]] = [:]
    var codes: [String: Int] = [:]
    var answered: [String] = []
    func take(_ name: String, _ encoded: [String: Any]) {
        if (encoded["ty"] as? String) == "error" {
            let code = (encoded["code"] as? Int) ?? 0
            let kind = outcome(code)
            grouped[kind, default: []].append(name)
            if kind == "failed" { codes[name] = code }
        } else {
            attributes[name] = encoded
            grouped["value", default: []].append(name)
            answered.append(name)
        }
    }
    var values: CFArray?
    let error = AXUIElementCopyMultipleAttributeValues(e, names as CFArray, AXCopyMultipleAttributeOptions(), &values)
    if error == .success, let list = values as? [AnyObject], list.count == names.count {
        for (name, item) in zip(names, list) { take(name, encode(item, { links.append(($0, name)) })) }
    } else {
        for name in names {
            let (one, item) = copyValue(e, name)
            if let item = item { take(name, encode(item, { links.append(($0, name)) })) }
            else { take(name, ["ty": "error", "code": Int(one.rawValue)]) }
        }
    }
    var report: [String: Any] = grouped
    if !codes.isEmpty { report["codes"] = codes }
    return (report, answered)
}

// MARK: parameterized attributes (read-only queries with parameters derived from the element itself)

/// Queries that change content are never run.
let modifyingParameterized: Set<String> = ["AXReplaceRangeWithText"]

final class ParameterizedEngine {
    /// What each element looked like when its queries last ran. A change of element or of test context runs them again.
    private var done: [Int: String] = [:]

    /// Reading a table cell by cell is thousands of queries: once per element and context, again only if its size changed 20 s later.
    private var cells: [Int: (epoch: Int, size: String, t: Int)] = [:]

    func reset() { locked { done = [:]; cells = [:] } }
    func forget(_ id: Int) { locked { done[id] = nil } }

    /// Runs every advertised query, or says the element is unchanged since they last ran. Every advertised name gets at least one record
    /// per element and context: a result, an error, or the reason it was not asked.
    func evaluate(_ e: AXUIElement, _ id: Int, _ role: String, _ names: [String], _ attributes: [String: Any], _ writer: Writer, _ links: inout [(AXUIElement, String)]) -> String? {
        func shown(_ name: String) -> String {
            guard let v = attributes[name], let data = try? JSONSerialization.data(withJSONObject: v, options: [.sortedKeys, .fragmentsAllowed]) else { return "" }
            return String(decoding: data, as: UTF8.self)
        }
        let rows = count(e, "AXRows", "AXRowCount"), columns = count(e, "AXColumns", "AXColumnCount")
        let advertised = names.sorted().joined(separator: ",")
        if advertised.isEmpty && !(rows > 0 && columns > 0) { return nil }
        let signature = [String(context.epoch), role, advertised, shown("AXFrame"), shown("AXPosition"), shown("AXSize"), shown("AXValue"), shown("AXTitle"), shown("AXNumberOfCharacters"), shown("AXSelectedTextRange"), shown("AXFocused"), shown("AXChildren"), "\(rows)x\(columns)"].joined(separator: "|")
        if done[id] == signature { return "unchanged" }
        done[id] = signature

        var asked: Set<String> = []
        var chainedRanges: [(CFRange, String)] = []
        var chainedLines: [(Int, String)] = []
        var chainedIndexes: [(Int, String)] = []

        func record(_ fields: [String: Any]) {
            var r = fields
            r["t"] = nowMs(); r["element"] = id; r["role"] = role
            writer.write("accessibility/parameterized", r)
        }
        func skip(_ name: String, _ reason: String) {
            asked.insert(name)
            record(["attribute": name, "evaluated": false, "reason": reason])
        }
        @discardableResult
        func query(_ name: String, _ parameter: CFTypeRef, _ type: String, _ shownParameter: Any, _ derivation: String) -> AnyObject? {
            asked.insert(name)
            var result: AnyObject?
            let error = AXUIElementCopyParameterizedAttributeValue(e, name as CFString, parameter, &result)
            var fields: [String: Any] = ["attribute": name, "evaluated": true, "parameterType": type, "parameter": shownParameter, "derivation": derivation, "code": Int(error.rawValue)]
            if error != .success { fields["outcome"] = outcome(Int(error.rawValue)) }
            if error == .success, let result = result { fields["value"] = encode(result, { links.append(($0, name)) }) }
            record(fields)
            return error == .success ? result : nil
        }
        func range(_ v: AnyObject?) -> CFRange? {
            guard let v = v, CFGetTypeID(v) == AXValueGetTypeID() else { return nil }
            var r = CFRange(location: 0, length: 0)
            return AXValueGetValue(v as! AXValue, .cfRange, &r) ? r : nil
        }
        func number(_ v: AnyObject?) -> Int? { (v as? NSNumber)?.intValue }

        // How much text there is, from the most to the least direct source.
        var characters = 0
        var charactersFrom = ""
        if let n = number(value(e, "AXNumberOfCharacters")), n > 0 { characters = n; charactersFrom = "AXNumberOfCharacters" }
        else if let s = string(e, "AXValue"), !s.isEmpty { characters = s.utf16.count; charactersFrom = "length of AXValue" }
        else if let s = string(e, "AXTitle"), !s.isEmpty { characters = s.utf16.count; charactersFrom = "length of AXTitle" }

        // Position queries first: their answers give ranges for the rest.
        if names.contains("AXRangeForPosition") {
            if let r = frame(e) {
                for (label, p) in [("centre", CGPoint(x: r.midX, y: r.midY)), ("left", CGPoint(x: r.minX + 2, y: r.midY)), ("right", CGPoint(x: r.maxX - 2, y: r.midY))] {
                    var at = p
                    guard let parameter = AXValueCreate(.cgPoint, &at) else { continue }
                    if let found = range(query("AXRangeForPosition", parameter, "point", [Double(p.x), Double(p.y)], "\(label) of the element's frame")), found.length > 0 { chainedRanges.append((found, "result of AXRangeForPosition")) }
                }
            } else { skip("AXRangeForPosition", "no frame to take a point from") }
        }
        if names.contains("AXRangeForLine") {
            var lines: [(Int, String)] = [(0, "first line")]
            if let n = number(value(e, "AXInsertionPointLineNumber")), n > 0 { lines.append((n, "AXInsertionPointLineNumber")) }
            for (line, why) in lines {
                if let found = range(query("AXRangeForLine", line as CFNumber, "line", line, why)), found.length > 0 { chainedRanges.append((found, "result of AXRangeForLine")) }
            }
        }
        // Index queries.
        var indexes: [(Int, String)] = []
        if characters > 0 { indexes = [(0, "first character; count from \(charactersFrom)")]; if characters > 1 { indexes.append((characters - 1, "last character; count from \(charactersFrom)")) } }
        for (r, why) in chainedRanges { chainedIndexes.append((r.location, why)) }
        indexes += chainedIndexes
        for name in ["AXLineForIndex", "AXRangeForIndex", "AXStyleRangeForIndex"] where names.contains(name) {
            if indexes.isEmpty { skip(name, "no character count, text or earlier range to take an index from"); continue }
            for (index, why) in indexes.prefix(3) {
                let result = query(name, index as CFNumber, "index", index, why)
                if name == "AXLineForIndex", let line = number(result) { chainedLines.append((line, "result of AXLineForIndex")) }
                else if let found = range(result), found.length > 0 { chainedRanges.append((found, "result of \(name)")) }
            }
        }
        if names.contains("AXRangeForLine") {
            for (line, why) in chainedLines where line > 0 {
                if let found = range(query("AXRangeForLine", line as CFNumber, "line", line, why)), found.length > 0 { chainedRanges.append((found, "result of AXRangeForLine")) }
            }
        }
        // Range queries over every range learned.
        var ranges: [(CFRange, String)] = []
        if characters > 0 { ranges.append((CFRange(location: 0, length: min(characters, 100_000)), "whole text; count from \(charactersFrom)")) }
        for name in ["AXVisibleCharacterRange", "AXSelectedTextRange"] { if let r = range(value(e, name)), r.length > 0 { ranges.append((r, name)) } }
        ranges += chainedRanges
        var seenRanges: Set<String> = []
        ranges = ranges.filter { seenRanges.insert("\($0.0.location):\($0.0.length)").inserted }
        for name in ["AXStringForRange", "AXAttributedStringForRange", "AXRTFForRange", "AXBoundsForRange"] where names.contains(name) {
            if ranges.isEmpty { skip(name, "no character count, text or earlier result gives a valid range"); continue }
            for (r, why) in ranges.prefix(5) {
                var copy = r
                guard let parameter = AXValueCreate(.cfRange, &copy) else { continue }
                query(name, parameter, "range", [r.location, r.length], why)
            }
        }
        // Table cells, advertised or implied by row and column counts.
        if names.contains("AXCellForColumnAndRow") || (rows > 0 && columns > 0) {
            let size = "\(rows)x\(columns)"
            let earlier = cells[id]
            if rows == 0 || columns == 0 { skip("AXCellForColumnAndRow", "no rows or columns are reported") }
            else if let e = earlier, e.epoch == context.epoch, e.size == size || nowMs() - e.t < 20000 {
                asked.insert("AXCellForColumnAndRow") // read earlier in this context
            } else {
                cells[id] = (context.epoch, size, nowMs())
                let rowLimit = min(rows, 200), columnLimit = min(columns, 40)
                let why = names.contains("AXCellForColumnAndRow") ? "reported row and column counts" : "exploratory: not advertised, counts reported"
                for row in 0..<rowLimit {
                    for column in 0..<columnLimit {
                        query("AXCellForColumnAndRow", [NSNumber(value: column), NSNumber(value: row)] as NSArray, "column and row", ["column": column, "row": row], why)
                    }
                }
                if rows > rowLimit || columns > columnLimit { skip("AXCellForColumnAndRow", "bounded to \(rowLimit) of \(rows) rows and \(columnLimit) of \(columns) columns") }
            }
        }
        // Coordinate conversions.
        for name in ["AXLayoutPointForScreenPoint", "AXScreenPointForLayoutPoint"] where names.contains(name) {
            guard let r = frame(e) else { skip(name, "no frame"); continue }
            var centre = CGPoint(x: r.midX, y: r.midY)
            if let parameter = AXValueCreate(.cgPoint, &centre) { query(name, parameter, "point", [Double(centre.x), Double(centre.y)], "centre of the element's frame") }
        }
        for name in ["AXLayoutSizeForScreenSize", "AXScreenSizeForLayoutSize"] where names.contains(name) {
            guard let r = frame(e) else { skip(name, "no frame"); continue }
            var s = r.size
            if let parameter = AXValueCreate(.cgSize, &s) { query(name, parameter, "size", [Double(s.width), Double(s.height)], "the element's size") }
        }
        for name in names where !asked.contains(name) {
            skip(name, modifyingParameterized.contains(name) ? "changes content; never run" : "parameter type unknown; not guessed")
        }
        return "evaluated"
    }

    private func count(_ e: AXUIElement, _ list: String, _ scalar: String) -> Int {
        var n: CFIndex = 0
        if AXUIElementGetAttributeValueCount(e, list as CFString, &n) == .success && n > 0 { return Int(n) }
        return (value(e, scalar) as? NSNumber)?.intValue ?? 0
    }
}
let parameterizedEngine = ParameterizedEngine()

// MARK: recovering destroyed elements

final class Recovery {
    private struct Known { let parent: AXUIElement?; let role: String; let frame: CGRect? }
    private var known: [Int: Known] = [:]
    private var tried: [Int: AXUIElement?] = [:]

    /// Full recovery attempts allowed in one scan, so a list being rebuilt cannot stall it.
    private var budget = 100

    func reset() { locked { known = [:]; tried = [:] } }
    func beginScan() { locked { budget = 100 } }
    func remember(_ id: Int, _ element: AXUIElement, parent: AXUIElement?, role: String, frame: CGRect?) { locked { known[id] = Known(parent: parent, role: role, frame: frame) } }

    /// Tries, once per element, to reach what a destroyed reference pointed at: again, through its parent, the focused element and the
    /// point where it was. Every attempt is recorded.
    func recover(_ element: AXUIElement, id: Int, target: Target, writer: Writer) -> AXUIElement? {
        locked {
            if let earlier = tried[id] { return earlier }
            let was = known[id]
            func note(_ method: String, _ result: String, _ replacement: AXUIElement? = nil) {
                var record: [String: Any] = ["t": nowMs(), "kind": "attempt", "element": id, "method": method, "result": result]
                if let was = was { record["role"] = was.role; if let f = was.frame { record["lastFrame"] = rectArray(f) } }
                if let r = replacement { record["replacement"] = registry.id(r) }
                writer.write("accessibility/element-recovery", record)
            }
            func finish(_ outcome: String, _ replacement: AXUIElement?) -> AXUIElement? {
                if !outcome.hasPrefix("not-attempted") { tried[id] = replacement }
                var record: [String: Any] = ["t": nowMs(), "kind": "outcome", "element": id, "outcome": outcome, "everInspected": was != nil]
                if let r = replacement { record["replacement"] = registry.id(r) }
                writer.write("accessibility/element-recovery", record)
                return replacement
            }
            func same(_ candidate: AXUIElement) -> Bool {
                guard let was = was, let f = was.frame, !CFEqual(candidate, element) else { return false }
                return string(candidate, "AXRole") == was.role && frame(candidate) == f
            }
            // Never inspected, so there is nothing to find it by: it vanished between being listed and being read. Its parent's next
            // read lists whatever replaced it.
            if was == nil {
                if copyValue(element, "AXRole").0 == .success { note("retry", "answered"); return finish("answered-again", nil) }
                note("retry", "still invalid")
                return finish("gone-before-first-inspection", nil)
            }
            if budget <= 0 { return finish("not-attempted: recovery budget for this scan used", nil) }
            budget -= 1
            for attempt in 1...2 {
                usleep(30_000)
                if copyValue(element, "AXRole").0 == .success { note("retry \(attempt)", "answered"); return finish("answered-again", nil) }
                note("retry \(attempt)", "still invalid")
            }
            if let parent = was?.parent {
                if let match = elements(parent, "AXChildren").first(where: same) { note("parent children", "found", match); return finish("replaced", match) }
                note("parent children", "not found")
            }
            if let focused = elementValue(target.element, "AXFocusedUIElement"), same(focused) { note("focused element", "found", focused); return finish("replaced", focused) }
            note("focused element", "not found")
            if let f = was?.frame {
                var found: AXUIElement?
                if AXUIElementCopyElementAtPosition(target.element, Float(f.midX), Float(f.midY), &found) == .success, let hit = found, pid(of: hit) == target.pid, same(hit) {
                    note("hit test at last position", "found", hit); return finish("replaced", hit)
                }
                note("hit test at last position", "not found")
            }
            return finish("permanently-invalid", nil)
        }
    }
}
let recovery = Recovery()

// MARK: which elements get their own notification registrations

func observePriority(_ role: String, children: Int, frame: CGRect?) -> Int? {
    if ["AXApplication", "AXWindow", "AXMenu", "AXMenuBar", "AXMenuItem", "AXMenuBarItem"].contains(role) { return nil }
    if children >= 3 { return 0 } // browser, tree and list containers
    if ["AXTable", "AXOutline", "AXList", "AXBrowser", "AXScrollArea", "AXTextArea", "AXTextField", "AXSearchField", "AXComboBox", "AXRow"].contains(role) { return 1 }
    if ["AXButton", "AXCheckBox", "AXRadioButton", "AXPopUpButton", "AXSlider"].contains(role) { return 3 } // deck and selection controls
    if role == "AXGroup", let f = frame, f.width >= 200, f.height >= 15, f.height <= 60 { return 2 } // row-shaped groups
    return role == "AXStaticText" ? 4 : 5
}

// MARK: accessibility activation (the only writes this program can make)

let activationAttributes = ["AXEnhancedUserInterface", "AXManualAccessibility"]

final class Activation {
    private let writer: Writer
    private let pending: URL
    private let lock = NSRecursiveLock()
    private var target: Target?
    /// Attribute name to the value it had before this process changed it.
    private var originals: [String: Bool] = [:]
    private var closed = false

    init(writer: Writer, pending: URL) { self.writer = writer; self.pending = pending }

    private func log(_ fields: [String: Any]) {
        var r = fields; r["t"] = nowMs()
        writer.write("accessibility/activation", r, essential: true)
    }

    /// Whether an attribute exists, what it is and whether it may be written. Only reading.
    func state(_ app: AXUIElement, _ name: String) -> (record: [String: Any], value: Bool?, applicable: Bool) {
        var namesRef: CFArray?
        _ = AXUIElementCopyAttributeNames(app, &namesRef)
        let advertised = ((namesRef as? [String]) ?? []).contains(name)
        let (readError, current) = copyValue(app, name)
        var settable: DarwinBoolean = false
        let settableError = AXUIElementIsAttributeSettable(app, name as CFString, &settable)
        let bool = current.flatMap { CFGetTypeID($0) == CFBooleanGetTypeID() ? CFBooleanGetValue(($0 as! CFBoolean)) : nil }
        let applicable = readError == .success && bool != nil && settableError == .success && settable.boolValue
        var record: [String: Any] = ["attribute": name, "advertised": advertised, "readCode": Int(readError.rawValue), "settableCode": Int(settableError.rawValue), "settable": settable.boolValue, "applicable": applicable]
        if let b = bool { record["value"] = b }
        if readError != .success { record["classification"] = outcome(Int(readError.rawValue)) }
        return (record, bool, applicable)
    }

    func attach(_ target: Target) {
        lock.lock(); defer { lock.unlock() }
        self.target = target
        originals = [:]
        restoreLeftOver(target)
        for name in activationAttributes {
            var record = state(target.element, name).record
            record["kind"] = "state"; record["when"] = "attached"
            log(record)
        }
    }
    /// Called when Rekordbox is no longer found. A process that has really ended took its attribute values with it; one that is still alive
    /// keeps its note so the value can be put back.
    func forget() {
        lock.lock(); defer { lock.unlock() }
        if let t = target, kill(t.pid, 0) == 0 { restore(reason: "target-lost", final: false); return }
        target = nil; originals = [:]; try? FileManager.default.removeItem(at: pending)
    }

    /// A reader that was killed while an attribute was on left a note; the same Rekordbox process gets its value back.
    private func restoreLeftOver(_ target: Target) {
        guard let data = try? Data(contentsOf: pending), let note = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        if (note["pid"] as? Int) == Int(target.pid), let values = note["originals"] as? [String: Bool] {
            guard config.allowActivation else { log(["kind": "left-over-not-restored", "reason": "activation is not allowed for this run", "originals": values]); return }
            var restored = true
            for (name, original) in values where activationAttributes.contains(name) {
                let code = write(target.element, name, original)
                let verified = state(target.element, name).value == original
                if !verified { restored = false }
                log(["kind": "restore", "attribute": name, "requested": original, "code": Int(code.rawValue), "reason": "left over from an earlier reader", "verified": verified])
            }
            if !restored { return }
        }
        try? FileManager.default.removeItem(at: pending)
    }

    private func write(_ app: AXUIElement, _ name: String, _ on: Bool) -> AXError {
        guard config.allowActivation, activationAttributes.contains(name) else { return .notImplemented }
        return AXUIElementSetAttributeValue(app, name as CFString, on ? kCFBooleanTrue : kCFBooleanFalse)
    }

    /// Turns one attribute on, reading it back. Returns whether it is now on. A success code alone proves nothing about new content.
    @discardableResult
    func enable(_ name: String) -> Bool {
        lock.lock(); defer { lock.unlock() }
        guard !closed, let target = target else { return false }
        if !config.allowActivation { log(["kind": "refused", "attribute": name, "reason": "activation was not allowed for this run"]); return false }
        let before = state(target.element, name)
        var record = before.record; record["kind"] = "state"; record["when"] = "before-enable"
        log(record)
        guard before.applicable, let original = before.value else {
            log(["kind": "not-applicable", "attribute": name, "readCode": before.record["readCode"] ?? 0, "settable": before.record["settable"] ?? false])
            return false
        }
        if originals[name] == nil {
            originals[name] = original
            if let data = try? JSONSerialization.data(withJSONObject: ["pid": Int(target.pid), "originals": originals]) { try? data.write(to: pending) }
        }
        let windowsBefore = windowSummaries(target)
        let code = write(target.element, name, true)
        let after = state(target.element, name)
        log(["kind": "enable", "attribute": name, "code": Int(code.rawValue), "readBack": after.value.map { $0 as Any } ?? NSNull(), "verified": after.value == true, "windowsBefore": windowsBefore, "windowsAfter": windowSummaries(target)])
        return after.value == true
    }

    /// Puts every changed attribute back and checks it. Safe to call more than once and from any thread.
    func restore(reason: String, final: Bool? = nil) {
        lock.lock(); defer { lock.unlock() }
        if final ?? ["stopping", "stop", "input-closed", "exit"].contains(reason) { closed = true }
        guard let target = target, !originals.isEmpty else { return }
        var failed = false
        for (name, original) in originals {
            let code = write(target.element, name, original)
            let verified = state(target.element, name).value == original
            if !verified { failed = true }
            log(["kind": "restore", "attribute": name, "requested": original, "code": Int(code.rawValue), "verified": verified, "reason": reason])
        }
        if !failed { originals = [:]; try? FileManager.default.removeItem(at: pending) }
        writer.flush()
    }
    var changed: [String] { lock.lock(); defer { lock.unlock() }; return Array(originals.keys).sorted() }
}

// MARK: system-wide scope, restricted to the target process

/// The system-wide element's answer at a point. Anything belonging to another application is dropped without being read.
func systemHit(_ target: Target, _ p: CGPoint, same: AXUIElement?, writer: Writer, scanner: Scanner) -> [String: Any] {
    var found: AXUIElement?
    let error = AXUIElementCopyElementAtPosition(AXUIElementCreateSystemWide(), Float(p.x), Float(p.y), &found)
    guard error == .success, let element = found else { return ["result": "error", "code": Int(error.rawValue)] }
    if pid(of: element) != target.pid { return ["result": "other-process-ignored"] }
    if let other = same, CFEqual(other, element) { return ["result": "same", "id": registry.id(element)] }
    scanner.addRoot(element)
    return ["result": "different", "element": describeBriefly(element)]
}

/// Focused element and window by both scopes.
func focusSample(_ target: Target) -> (record: [String: Any], elements: [AXUIElement], key: String) {
    locked {
        var record: [String: Any] = [:]
        var seen: [AXUIElement] = []
        var key = ""
        func take(_ label: String, _ source: AXUIElement, _ name: String) {
            let (error, v) = copyValue(source, name)
            guard error == .success, let value = v, CFGetTypeID(value) == AXUIElementGetTypeID() else {
                record[label] = ["result": "error", "code": Int(error.rawValue)]; key += "\(label):\(error.rawValue);"; return
            }
            let element = value as! AXUIElement
            if pid(of: element) != target.pid { record[label] = ["result": "other-process-ignored"]; key += "\(label):other;"; return }
            record[label] = describeBriefly(element); seen.append(element); key += "\(label):\(registry.id(element));"
        }
        let system = AXUIElementCreateSystemWide()
        take("applicationFocusedElement", target.element, "AXFocusedUIElement")
        take("applicationFocusedWindow", target.element, "AXFocusedWindow")
        take("systemFocusedApplication", system, "AXFocusedApplication")
        take("systemFocusedElement", system, "AXFocusedUIElement")
        return (record, seen, key)
    }
}

/// Whether the front-most window under a point is the target's, so another application's window covering it is not mistaken for it.
func topWindowBelongs(to target: pid_t, at p: CGPoint) -> Bool {
    guard let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else { return true }
    for window in list {
        let owner = (window[kCGWindowOwnerName as String] as? String) ?? ""
        let layer = (window[kCGWindowLayer as String] as? Int) ?? 0
        if owner == "Dock" || owner == "Window Server" || layer > 101 { continue }
        if (window[kCGWindowAlpha as String] as? Double ?? 1) < 0.05 { continue }
        guard let bounds = window[kCGWindowBounds as String] as? NSDictionary, let rect = CGRect(dictionaryRepresentation: bounds), rect.contains(p) else { continue }
        return (window[kCGWindowOwnerPID as String] as? Int32) == target
    }
    return false
}

// MARK: the fine grid

/// Points over the dense containers (browser, tree, lists), closer than a row is tall, asked by both scopes.
func fineGrid(_ target: Target, writer: Writer, scanner: Scanner, shouldStop: () -> Bool) {
    let windows: [CGRect] = locked { elements(target.element, "AXWindows").compactMap { frame($0) } }
    var areas = scanner.denseAreas
    var source = "containers with 20 or more children"
    if areas.isEmpty { areas = windows; source = "whole windows: no dense container was found" }
    let step = Double(config.fineStep)
    var points: [CGPoint] = []
    var used: Set<String> = []
    var clippedByLimit = false
    for r in areas {
        var y = Double(r.minY) + step / 2
        while y < Double(r.maxY) {
            var x = Double(r.minX) + step / 2
            while x < Double(r.maxX) {
                let p = CGPoint(x: x, y: y)
                if windows.contains(where: { $0.contains(p) }) && used.insert("\(Int(x / step)):\(Int(y / step))").inserted {
                    if points.count < config.maxFinePoints { points.append(p) } else { clippedByLimit = true }
                }
                x += step
            }
            y += step
        }
    }
    let started = nowMs()
    var described: Set<Int> = []
    var done = 0
    var elementsHit: Set<Int> = []
    for p in points {
        if shouldStop() { break }
        locked {
            var found: AXUIElement?
            let error = AXUIElementCopyElementAtPosition(target.element, Float(p.x), Float(p.y), &found)
            var record: [String: Any] = ["t": nowMs(), "kind": "fine", "point": [Double(p.x), Double(p.y)], "code": Int(error.rawValue)]
            var mine: AXUIElement? = nil
            if error == .success, let element = found, pid(of: element) == target.pid {
                mine = element
                let id = registry.id(element)
                record["id"] = id; elementsHit.insert(id)
                if described.insert(id).inserted { record["element"] = describeBriefly(element); scanner.addRoot(element) }
            }
            record["systemWide"] = systemHit(target, p, same: mine, writer: writer, scanner: scanner)
            writer.write("accessibility/hit-test-results", record)
        }
        done += 1
        if done % 200 == 0 { usleep(useconds_t(config.restMs * 1000)) }
    }
    writer.write("accessibility/hit-test-results", ["t": nowMs(), "kind": done == points.count && !clippedByLimit ? "fine-complete" : "fine-incomplete", "points": done, "planned": points.count, "limitReached": clippedByLimit, "step": step, "areas": areas.map(rectArray), "areaSource": source, "distinctElements": elementsHit.count, "durationMs": nowMs() - started])
}

// MARK: system configuration, identity and resources

func preference(_ key: String, _ domain: String) -> Any {
    CFPreferencesAppSynchronize(domain as CFString)
    if let v = CFPreferencesCopyAppValue(key as CFString, domain as CFString) as? NSNumber { return v.boolValue }
    return NSNull()
}
func running(_ bundle: String) -> Bool { !NSRunningApplication.runningApplications(withBundleIdentifier: bundle).isEmpty }

func systemState() -> [String: Any] {
    [
        "voiceOverRunning": running("com.apple.VoiceOver"),
        "voiceOverEnabledAPI": NSWorkspace.shared.isVoiceOverEnabled,
        "voiceOverPreference": preference("voiceOverOnOffKey", "com.apple.universalaccess"),
        "fullKeyboardAccess": preference("FullKeyboardAccessEnabled", "com.apple.Accessibility"),
        "accessibilityInspectorRunning": running("com.apple.AccessibilityInspector"),
        "screenLocked": screenLocked(),
    ]
}

func displays() -> [[String: Any]] {
    var count: UInt32 = 0
    var ids = [CGDirectDisplayID](repeating: 0, count: 16)
    guard CGGetActiveDisplayList(16, &ids, &count) == .success else { return [] }
    return ids.prefix(Int(count)).map { id in
        let bounds = CGDisplayBounds(id) // global points, top-left origin: the same convention Accessibility uses
        var item: [String: Any] = ["bounds": rectArray(bounds), "main": CGDisplayIsMain(id) != 0]
        if let mode = CGDisplayCopyDisplayMode(id) { item["scale"] = Double(mode.pixelWidth) / Double(max(1, mode.width)) }
        return item
    }
}

func processLine(_ pid: pid_t) -> (parent: pid_t, command: String)? {
    let ps = Process(), pipe = Pipe()
    ps.executableURL = URL(fileURLWithPath: "/bin/ps")
    ps.arguments = ["-o", "ppid=,comm=", "-p", String(pid)]
    ps.standardOutput = pipe
    guard (try? ps.run()) != nil else { return nil }
    let text = String(decoding: pipe.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
    ps.waitUntilExit()
    let parts = text.split(separator: " ", maxSplits: 1).map(String.init)
    guard parts.count == 2, let parent = pid_t(parts[0]) else { return nil }
    return (parent, parts[1].trimmingCharacters(in: .whitespaces))
}

/// Who is asking, and whether macOS trusts it. The permission database itself is never read or changed.
func processIdentity() -> [String: Any] {
    var chain: [[String: Any]] = []
    var current = getppid()
    while current > 1 && chain.count < 8, let line = processLine(current) {
        chain.append(["pid": Int(current), "executable": line.command])
        current = line.parent
    }
    let path = Bundle.main.executablePath ?? CommandLine.arguments[0]
    return [
        "process": "rbax-discover", "pid": Int(getpid()), "executable": path, "bundleIdentifier": Bundle.main.bundleIdentifier ?? NSNull(),
        "accessibilityTrusted": AXIsProcessTrusted(), "packagedBuild": path.contains("app.asar.unpacked"), "parents": chain,
    ]
}

func resourceUsage() -> [String: Any] {
    var usage = rusage()
    getrusage(RUSAGE_SELF, &usage)
    let cpu = Double(usage.ru_utime.tv_sec + usage.ru_stime.tv_sec) + Double(usage.ru_utime.tv_usec + usage.ru_stime.tv_usec) / 1e6
    return ["cpuSeconds": cpu, "maxResidentBytes": Int(usage.ru_maxrss)]
}

func sessionNote(_ target: Target, _ writer: Writer) {
    var note: [String: Any] = [
        "kind": "target", "t": nowMs(), "schema": SCHEMA, "pid": Int(target.pid), "maximum": config.maximum, "activationAllowed": config.allowActivation,
        "name": target.app?.localizedName ?? "", "bundle": target.app?.bundleIdentifier ?? "",
        "macos": ProcessInfo.processInfo.operatingSystemVersionString,
        "screens": NSScreen.screens.map { rectArray($0.frame) }, "displays": displays(),
        "volumes": ((try? FileManager.default.contentsOfDirectory(atPath: "/Volumes")) ?? []),
        "explicitAttributes": explicitAttributes, "exploratoryAttributes": exploratoryAttributes.filter { explicitAttributes.contains($0) },
        "limits": ["maxElements": config.maxElements, "maxDepth": config.maxDepth, "maxArray": config.maxArray, "sliceMs": config.sliceMs, "restMs": config.restMs, "intervalMs": config.intervalMs, "minGapMs": config.minGapMs, "timeoutMs": config.timeoutMs, "gridStep": config.gridStep, "maxGridPoints": config.maxGridPoints, "fineStep": config.fineStep, "maxFinePoints": config.maxFinePoints, "maxObserved": config.maxObserved, "maxBytes": config.maxBytes, "minFreeBytes": config.minFreeBytes],
    ]
    if let url = target.app?.bundleURL, let info = Bundle(url: url)?.infoDictionary {
        note["version"] = (info["CFBundleShortVersionString"] as? String) ?? ""
        note["build"] = (info["CFBundleVersion"] as? String) ?? ""
    }
    writer.write("diagnostics/capture-performance", note, essential: true)
}

// MARK: the session: sampling, deep captures, the activation experiment and guided commands

final class Session {
    let writer: Writer
    let scanner: Scanner
    let observer: Observer
    let control: Control
    let activation: Activation
    var target: Target?
    /// Attributes to turn on as soon as a new Rekordbox process is found, before its first scan.
    private(set) var armed: [String] = []
    private var commandOffset = 0
    private var samplerPid: pid_t = 0
    private var captures = 0

    init(writer: Writer, scanner: Scanner, observer: Observer, control: Control, activation: Activation) {
        self.writer = writer; self.scanner = scanner; self.observer = observer; self.control = control; self.activation = activation
        // Commands left from an earlier run of this session are not run again.
        commandOffset = (try? Data(contentsOf: commandFile))?.count ?? 0
    }

    private var commandFile: URL { writer.root.appendingPathComponent("control/commands.jsonl") }

    func status(_ fields: [String: Any]) {
        guard config.maximum else { return }
        var r = fields; r["t"] = nowMs()
        writer.write("control/status", r, essential: true)
        writer.flush()
    }

    func configurationRecord(_ when: String) -> [String: Any] {
        var record: [String: Any] = ["t": nowMs(), "kind": "state", "when": when, "system": systemState(), "activated": activation.changed]
        if let t = target { record["attributes"] = activationAttributes.map { activation.state(t.element, $0).record } }
        writer.write("diagnostics/configuration", record, essential: true)
        return record
    }

    /// Holding the pointer still records what is under it in full; focus is compared between both scopes as it changes.
    func startSampler(_ first: Target) {
        samplerPid = first.pid
        Thread {
            var last = CGPoint(x: -1, y: -1), since = nowMs(), recorded = CGPoint(x: -1, y: -1), focusKey = "", lastFocus = 0, step = ""
            while !self.control.stop && kill(first.pid, 0) == 0 && self.samplerPid == first.pid {
                usleep(250_000)
                if self.control.paused { continue }
                if context.label.step != step { step = context.label.step; recorded = CGPoint(x: -1, y: -1); focusKey = "" }
                if config.maximum && nowMs() - lastFocus >= 1000 {
                    lastFocus = nowMs()
                    let sample = focusSample(first)
                    if sample.key != focusKey {
                        focusKey = sample.key
                        if let focused = sample.elements.first { self.observer.watchFocused(focused) }
                        var record = sample.record
                        record["t"] = nowMs(); record["kind"] = "focus"
                        locked {
                            if let focused = sample.elements.first {
                                let full = readElement(focused, self.writer, evaluateParameterized: true)
                                if !full.invalid { record["full"] = full.json; self.scanner.addRoot(focused) }
                            }
                        }
                        self.writer.write("accessibility/focus", record)
                    }
                }
                guard let p = CGEvent(source: nil)?.location else { continue }
                if abs(p.x - last.x) > 2 || abs(p.y - last.y) > 2 { last = p; since = nowMs(); continue }
                if nowMs() - since < 1000 || (abs(p.x - recorded.x) <= 2 && abs(p.y - recorded.y) <= 2) { continue }
                let inside = locked { elements(first.element, "AXWindows").contains { frame($0)?.contains(p) ?? false } }
                if inside && (!config.maximum || topWindowBelongs(to: first.pid, at: p)) {
                    recorded = p
                    let hit = hitTest(first, p, kind: "pointer", writer: self.writer, scanner: self.scanner, detail: true)
                    var fields: [String: Any] = ["event": "pointer", "point": [Double(p.x), Double(p.y)], "forStep": context.label.step]
                    if let element = hit { fields["element"] = describeBriefly(element) }
                    self.status(fields)
                }
            }
        }.start()
    }

    /// Everything, now: a fresh application reference, a full scan, both hit-test grids, then a second scan of what those found.
    func deepCapture(_ reason: String, reregister: Bool = false) {
        guard let old = target, !control.stop else { return }
        let fresh = Target(element: AXUIElementCreateApplication(old.pid), pid: old.pid, app: old.app)
        target = fresh
        captures += 1
        _ = configurationRecord("before-capture:\(reason)")
        // After an activation change every observer is registered again on the reacquired elements; otherwise only new windows are added.
        if reregister { observer.start(fresh) } else { observer.registerWindows() }
        let stop = { self.control.stop }
        scanner.snapshot(fresh, reason: reason, shouldStop: stop)
        observer.watch(scanner.candidates)
        gridHitTest(fresh, writer: writer, scanner: scanner, shouldStop: stop)
        fineGrid(fresh, writer: writer, scanner: scanner, shouldStop: stop)
        scanner.snapshot(fresh, reason: "\(reason):after-hit-tests", shouldStop: stop)
        observer.watch(scanner.candidates)
        var sample = focusSample(fresh).record
        sample["t"] = nowMs(); sample["kind"] = "capture-focus"
        writer.write("accessibility/focus", sample)
        _ = configurationRecord("after-capture:\(reason)")
        writer.flush()
    }

    private func wait(_ milliseconds: Double) {
        let end = nowMs() + Int(milliseconds)
        while nowMs() < end && !control.stop { usleep(100_000); RunLoop.current.run(until: Date()) }
    }

    /// Baseline, each activation attribute alone, both together, then restored. Only attributes Rekordbox reports as readable and
    /// settable are turned on; the others are recorded as not applicable.
    func experiment() {
        guard config.maximum else { return }
        let before = context.label
        defer { context.set(config: before.config, step: before.step) }
        guard target != nil else { status(["event": "experiment-skipped", "reason": "Rekordbox is not running"]); return }
        activation.restore(reason: "before-experiment", final: false)
        context.set(config: "activation-baseline", step: "experiment")
        status(["event": "experiment", "phase": "baseline"])
        deepCapture("activation-baseline", reregister: true)
        let applicable = activationAttributes.filter { name in target.map { activation.state($0.element, name).applicable } ?? false }
        var phases: [(String, [String])] = applicable.map { ($0 == "AXEnhancedUserInterface" ? "enhanced-only" : "manual-only", [$0]) }
        if applicable.count == 2 { phases.append(("combined-activation", applicable)) }
        writer.write("accessibility/activation", ["t": nowMs(), "kind": "plan", "applicable": applicable, "notApplicable": activationAttributes.filter { !applicable.contains($0) }, "phases": phases.map { $0.0 }], essential: true)
        for (label, names) in phases {
            if control.stop || !config.allowActivation { break }
            context.set(config: label, step: "experiment")
            status(["event": "experiment", "phase": label])
            let on = names.filter { activation.enable($0) }
            writer.write("accessibility/activation", ["t": nowMs(), "kind": "phase", "phase": label, "requested": names, "active": on], essential: true)
            if on.count == names.count {
                wait(config.stabilizeMs)
                deepCapture(label, reregister: true)
            }
            activation.restore(reason: "end-of-\(label)", final: false)
            wait(config.stabilizeMs)
        }
        context.set(config: "activation-restored", step: "experiment")
        status(["event": "experiment", "phase": "restored"])
        deepCapture("activation-restored", reregister: true)
        status(["event": "experiment-finished", "applicable": applicable])
    }

    /// Commands the test guide appends to control/commands.jsonl.
    func runCommands() {
        guard config.maximum, let data = try? Data(contentsOf: commandFile), data.count > commandOffset else { return }
        let fresh = data.subdata(in: commandOffset..<data.count)
        guard let lastNewline = fresh.lastIndex(of: 0x0A) else { return }
        let complete = fresh.subdata(in: fresh.startIndex..<(lastNewline + 1))
        commandOffset += complete.count
        for line in complete.split(separator: 0x0A) {
            if control.stop { return }
            guard let command = (try? JSONSerialization.jsonObject(with: Data(line))) as? [String: Any], let name = command["cmd"] as? String else { continue }
            run(name, command)
        }
    }

    private func run(_ name: String, _ command: [String: Any]) {
        let id = (command["id"] as? String) ?? ""
        writer.write("diagnostics/configuration", ["t": nowMs(), "kind": "command", "command": command.filter { JSONSerialization.isValidJSONObject([$0.value]) }], essential: true)
        func done(_ extra: [String: Any] = [:]) {
            var fields: [String: Any] = ["event": "done", "id": id, "cmd": name, "capped": writer.capped]
            for (k, v) in extra { fields[k] = v }
            status(fields)
        }
        let label = command["config"] as? String
        let step = command["step"] as? String
        switch name {
        case "context": // label what follows, e.g. while the pointer is used
            context.set(config: label, step: step)
            done(["state": configurationRecord("context")])
        case "capture":
            context.set(config: label, step: step)
            guard target != nil else { done(["error": "Rekordbox is not running"]); return }
            wait(((command["delay"] as? Double) ?? 0) * 1000)
            deepCapture(step ?? "capture")
            done(["state": configurationRecord("captured")])
        case "experiment":
            experiment()
            done()
        case "arm": // enable before the first scan of the next Rekordbox process
            let attribute = (command["attribute"] as? String) ?? ""
            if activationAttributes.contains(attribute) && !armed.contains(attribute) { armed.append(attribute) }
            context.set(config: label, step: step)
            done(["armed": armed])
        case "enable": // hold an activation attribute on across later steps (restored by "restore" or when the reader stops)
            context.set(config: label, step: step)
            let attribute = (command["attribute"] as? String) ?? ""
            let on = activationAttributes.contains(attribute) && activation.enable(attribute)
            context.newEpoch()
            done(["attribute": attribute, "active": on])
        case "restore":
            armed = []
            context.set(config: label, step: step)
            activation.restore(reason: "requested", final: false)
            context.newEpoch()
            done(["stillChanged": activation.changed])
        case "note": // something seen or heard by the person testing (VoiceOver, Accessibility Inspector)
            writer.write("diagnostics/manual-findings", ["t": nowMs(), "kind": (command["kind"] as? String) ?? "note", "config": label ?? context.label.config, "step": step ?? context.label.step, "text": (command["text"] as? String) ?? ""], essential: true)
            done()
        default:
            done(["error": "unknown command"])
        }
    }
}
