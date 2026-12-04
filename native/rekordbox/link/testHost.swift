import Cocoa

// Test fixture only (compiled by rekordboxDiscovery.test.cjs, never shipped): a small app with a browser-like tree and table, long text,
// a second window and changes while it runs, so the discovery reader is exercised against real macOS Accessibility.

final class Node { let name: String; var children: [Node]; init(_ name: String, _ children: [Node] = []) { self.name = name; self.children = children } }

final class Fixture: NSObject, NSApplicationDelegate, NSTableViewDataSource, NSTableViewDelegate, NSOutlineViewDataSource, NSOutlineViewDelegate {
    var windows: [NSWindow] = []
    var rows: [[String]] = (1...40).map { ["\($0)", "Fixture Track \($0).wav", "126.00"] }
    let table = NSTableView(), outline = NSOutlineView(), status = NSTextField(labelWithString: "deck: none")
    let tree = Node("Devices", [Node("FIXTURE-USB", [Node("Playlists", [Node("Open Decks"), Node("NonBass")])])])
    static let longText = String(repeating: "Long help text that must not be cut. ", count: 20) + "END-OF-LONG-TEXT"

    func numberOfRows(in tableView: NSTableView) -> Int { rows.count }
    func tableView(_ tableView: NSTableView, viewFor column: NSTableColumn?, row: Int) -> NSView? {
        let index = tableView.tableColumns.firstIndex(of: column!)!
        return NSTextField(labelWithString: rows[row][index])
    }
    func outlineView(_ o: NSOutlineView, numberOfChildrenOfItem item: Any?) -> Int { item == nil ? 1 : (item as! Node).children.count }
    func outlineView(_ o: NSOutlineView, child index: Int, ofItem item: Any?) -> Any { item == nil ? tree : (item as! Node).children[index] }
    func outlineView(_ o: NSOutlineView, isItemExpandable item: Any) -> Bool { !(item as! Node).children.isEmpty }
    func outlineView(_ o: NSOutlineView, viewFor column: NSTableColumn?, item: Any) -> NSView? { NSTextField(labelWithString: (item as! Node).name) }

    func scroll(_ view: NSView, _ frame: NSRect) -> NSScrollView {
        let s = NSScrollView(frame: frame); s.documentView = view; s.hasVerticalScroller = true; return s
    }

    func applicationDidFinishLaunching(_ note: Notification) {
        let main = NSWindow(contentRect: NSRect(x: 40, y: 80, width: 640, height: 420), styleMask: [.titled], backing: .buffered, defer: false)
        main.title = "Fixture Browser"
        let content = main.contentView!
        let outlineColumn = NSTableColumn(identifier: NSUserInterfaceItemIdentifier("tree")); outlineColumn.title = "Source"; outlineColumn.width = 180
        outline.addTableColumn(outlineColumn); outline.outlineTableColumn = outlineColumn; outline.dataSource = self; outline.delegate = self
        content.addSubview(scroll(outline, NSRect(x: 0, y: 60, width: 200, height: 300)))
        for (id, title, width) in [("n", "#", 40.0), ("file", "File Name", 240.0), ("bpm", "BPM", 70.0)] {
            let c = NSTableColumn(identifier: NSUserInterfaceItemIdentifier(id)); c.title = title; c.width = width; table.addTableColumn(c)
        }
        table.dataSource = self; table.delegate = self
        content.addSubview(scroll(table, NSRect(x: 210, y: 60, width: 420, height: 300)))
        status.frame = NSRect(x: 10, y: 380, width: 300, height: 20); status.toolTip = Fixture.longText; content.addSubview(status)
        let search = NSSearchField(frame: NSRect(x: 320, y: 376, width: 200, height: 24)); search.placeholderString = "Search tracks"; content.addSubview(search)
        let image = NSImageView(frame: NSRect(x: 540, y: 372, width: 32, height: 32)); image.image = NSImage(named: NSImage.computerName); content.addSubview(image)
        let slider = NSSlider(value: 80, minValue: 0, maxValue: 100, target: nil, action: nil); slider.frame = NSRect(x: 10, y: 20, width: 200, height: 24); content.addSubview(slider)
        let second = NSWindow(contentRect: NSRect(x: 700, y: 80, width: 220, height: 90), styleMask: [.titled], backing: .buffered, defer: false)
        second.title = "Fixture Second"; second.contentView!.addSubview(NSTextField(labelWithString: "second window text"))
        windows = [main, second]
        windows.forEach { $0.isReleasedWhenClosed = false; $0.orderFrontRegardless() }
        outline.expandItem(tree, expandChildren: true)
        table.selectRowIndexes(IndexSet(integer: 2), byExtendingSelection: false)
        print("ready"); fflush(stdout)
        // An element that is destroyed and made again in the same place, so a kept reference to it goes stale.
        var volatile = NSTextField(labelWithString: "volatile label")
        volatile.frame = NSRect(x: 220, y: 20, width: 200, height: 24); content.addSubview(volatile)
        Timer.scheduledTimer(withTimeInterval: 2.0, repeats: true) { _ in
            let next = NSTextField(labelWithString: "volatile label")
            next.frame = volatile.frame; volatile.removeFromSuperview(); content.addSubview(next); volatile = next
        }
        // Changes while being observed: a selection, a label and the row count.
        Timer.scheduledTimer(withTimeInterval: 2.5, repeats: true) { _ in
            let next = (self.table.selectedRow + 1) % 10
            self.table.selectRowIndexes(IndexSet(integer: next), byExtendingSelection: false)
            self.status.stringValue = "deck: loaded row \(next)"
            NSAccessibility.post(element: self.status, notification: .valueChanged)
            self.rows.append(["\(self.rows.count + 1)", "Added Track.wav", "100.00"]); self.table.reloadData()
            self.table.selectRowIndexes(IndexSet(integer: next), byExtendingSelection: false)
        }
        DispatchQueue.global().async { while readLine() != nil {}; exit(0) }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let delegate = Fixture()
app.delegate = delegate
app.run()
