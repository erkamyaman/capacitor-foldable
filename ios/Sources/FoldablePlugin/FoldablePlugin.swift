import Foundation
import UIKit
import Capacitor

/**
 * Please read the Capacitor iOS Plugin Development Guide
 * here: https://capacitorjs.com/docs/plugins/ios
 */
@objc(FoldablePlugin)
public class FoldablePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FoldablePlugin"
    public let jsName = "Foldable"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isDeviceFoldable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getFoldState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getReservedRegions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setVerticalBarBehavior", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getHingeAngle", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getSizeClass", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getDisplayModes", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getBarPlacement", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startRearDisplay", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopRearDisplay", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startDualScreen", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopDualScreen", returnType: CAPPluginReturnPromise)
    ]
    private let implementation = Foldable()
    private var lastSizeClass: [String: String]?
    private var lastFoldState: [String: Any]?
    private var lastBarPlacement: [String: Any]?
    private var lastLayout: [String: Any]?
    private var lastHingeAngle: Double?
    private var isFolding = false
    private var foldingWorkItem: DispatchWorkItem?
    private var barPlacementWorkItems: [DispatchWorkItem] = []
    private var barPlacementNeedsResend = false
    private var layoutWorkItems: [DispatchWorkItem] = []
    private var orientationObserver: NSObjectProtocol?
    private var isObserving = false

    @objc override public func load() {
        DispatchQueue.main.async { [weak self] in
            self?.observeChanges()
        }
    }

    deinit {
        foldingWorkItem?.cancel()
        barPlacementWorkItems.forEach { $0.cancel() }
        layoutWorkItems.forEach { $0.cancel() }
        if let orientationObserver = orientationObserver {
            NotificationCenter.default.removeObserver(orientationObserver)
            UIDevice.current.endGeneratingDeviceOrientationNotifications()
        }
    }

    @objc func isDeviceFoldable(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.observeChanges()
            call.resolve([
                "foldable": self.implementation.isDeviceFoldable(),
                "supportsTabletop": self.implementation.supportsTabletop()
            ])
        }
    }

    @objc func getFoldState(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.observeChanges()
            call.resolve(self.currentFoldState())
        }
    }

    @objc func setVerticalBarBehavior(_ call: CAPPluginCall) {
        let behavior = call.getString("behavior") ?? "automatic"
        guard behavior == "automatic" || behavior == "disabled" else {
            call.reject("behavior must be 'automatic' or 'disabled'")
            return
        }

        DispatchQueue.main.async {
            let applied = FoldableBridgeViewController.apply(disabled: behavior == "disabled")
            call.resolve(["applied": applied])
        }
    }

    @objc func getReservedRegions(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.observeChanges()
            call.resolve(self.implementation.getReservedRegions(in: self.bridge?.viewController?.view))
        }
    }

    @objc func getHingeAngle(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.observeChanges()
            call.resolve(self.implementation.getHingeAngle())
        }
    }

    @objc func getSizeClass(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.observeChanges()
            call.resolve(self.currentSizeClass())
        }
    }

    @objc func getDisplayModes(_ call: CAPPluginCall) {
        call.resolve(["rearDisplay": "unsupported", "dualScreen": "unsupported"])
    }

    @objc func getBarPlacement(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.observeChanges()
            let placement = self.currentBarPlacement()
            if let last = self.lastBarPlacement, !(last as NSDictionary).isEqual(to: placement) {
                self.barPlacementNeedsResend = true
                self.notifyBarPlacementAfterSettling()
                self.notifyLayoutAfterSettling()
            }
            call.resolve(placement)
        }
    }

    @objc func startRearDisplay(_ call: CAPPluginCall) {
        call.unavailable("Rear display mode is only available on Android.")
    }

    @objc func stopRearDisplay(_ call: CAPPluginCall) {
        call.resolve()
    }

    @objc func startDualScreen(_ call: CAPPluginCall) {
        call.unavailable("Dual-screen mode is only available on Android.")
    }

    @objc func stopDualScreen(_ call: CAPPluginCall) {
        call.resolve()
    }

    private func currentFoldState() -> [String: Any] {
        return implementation.getFoldState(in: bridge?.webView)
    }

    private func currentBarPlacement() -> [String: Any] {
        return implementation.barPlacement(
            in: bridge?.viewController?.traitCollection ?? UITraitCollection.current,
            view: bridge?.webView
        )
    }

    private func currentLayout() -> [String: Any] {
        var layout = implementation.getReservedRegions(in: bridge?.viewController?.view)
        layout["placement"] = currentBarPlacement()
        return layout
    }

    private func currentSizeClass() -> [String: String] {
        let traits = bridge?.viewController?.traitCollection ?? UITraitCollection.current
        let size = bridge?.viewController?.view.bounds.size ?? .zero
        return implementation.sizeClass(
            horizontal: traits.horizontalSizeClass,
            vertical: traits.verticalSizeClass,
            width: size.width,
            height: size.height
        )
    }

    private func observeChanges() {
        guard !isObserving, let view = bridge?.viewController?.view else { return }
        isObserving = true

        lastFoldState = currentFoldState()
        lastBarPlacement = currentBarPlacement()
        lastLayout = currentLayout()
        implementation.observeChanges(in: view) { [weak self] in
            self?.notifyFoldStateNowAndAfterSettling()
            self?.notifyHingeAngleIfChanged()
            self?.notifyBarPlacementAfterSettling()
            self?.notifyLayoutAfterSettling()
        }

        UIDevice.current.beginGeneratingDeviceOrientationNotifications()
        orientationObserver = NotificationCenter.default.addObserver(
            forName: UIDevice.orientationDidChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.notifyFoldStateNowAndAfterSettling()
            self?.notifySizeClassNowAndAfterSettling()
            self?.notifyBarPlacementAfterSettling()
            self?.notifyLayoutAfterSettling()
        }

        lastSizeClass = currentSizeClass()

        guard #available(iOS 17.0, *) else { return }

        MainActor.assumeIsolated {
            var traits: [UITrait] = [UITraitHorizontalSizeClass.self, UITraitVerticalSizeClass.self]
            #if canImport(UIKit, _underlyingVersion: 9127.0.85) && !targetEnvironment(macCatalyst)
            if #available(iOS 27.1, *) {
                traits += UITraitCollection.systemTraitsAffectingVerticalBarEdge
            }
            #endif
            _ = view.registerForTraitChanges(traits) { [weak self] (_: UIView, _: UITraitCollection) in
                self?.notifySizeClassNowAndAfterSettling()
                self?.notifyFoldStateNowAndAfterSettling()
                self?.notifyBarPlacementAfterSettling()
                self?.notifyLayoutAfterSettling()
            }
        }
    }

    private func notifyHingeAngleIfChanged() {
        guard let angle = implementation.getHingeAngle()["angle"] as? Double, angle != lastHingeAngle else { return }

        lastHingeAngle = angle
        notifyListeners("hingeAngleChange", data: ["angle": angle])
        notifyFolding()
    }

    /// `true` while the hinge keeps moving, `false` once it has been still for a moment.
    private func notifyFolding() {
        if !isFolding {
            isFolding = true
            notifyListeners("foldingChange", data: ["folding": true])
        }

        foldingWorkItem?.cancel()
        let settle = DispatchWorkItem { [weak self] in
            guard let self = self, self.isFolding else { return }
            self.isFolding = false
            self.notifyListeners("foldingChange", data: ["folding": false])
        }
        foldingWorkItem = settle
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5, execute: settle)
    }

    private func notifyBarPlacementIfChanged() {
        let placement = currentBarPlacement()
        if !barPlacementNeedsResend, let last = lastBarPlacement, (last as NSDictionary).isEqual(to: placement) { return }

        barPlacementNeedsResend = false
        lastBarPlacement = placement
        notifyListeners("barPlacementChange", data: placement)
    }

    private func notifyBarPlacementAfterSettling() {
        barPlacementWorkItems.forEach { $0.cancel() }
        barPlacementWorkItems = [0.25, 0.8].map { delay in
            let check = DispatchWorkItem { [weak self] in self?.notifyBarPlacementIfChanged() }
            DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: check)
            return check
        }
    }

    private func notifyLayoutIfChanged() {
        let layout = currentLayout()
        if let last = lastLayout, (last as NSDictionary).isEqual(to: layout) { return }

        lastLayout = layout
        notifyListeners("layoutChange", data: layout)
    }

    private func notifyLayoutAfterSettling() {
        layoutWorkItems.forEach { $0.cancel() }
        layoutWorkItems = [0.3, 0.8].map { delay in
            let check = DispatchWorkItem { [weak self] in self?.notifyLayoutIfChanged() }
            DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: check)
            return check
        }
    }

    private func notifyFoldStateNowAndAfterSettling() {
        notifyFoldStateIfChanged()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
            self?.notifyFoldStateIfChanged()
        }
    }

    private func notifyFoldStateIfChanged() {
        let foldState = currentFoldState()
        if let last = lastFoldState, (last as NSDictionary).isEqual(to: foldState) { return }

        lastFoldState = foldState
        notifyListeners("foldStateChange", data: foldState)
    }

    private func notifySizeClassNowAndAfterSettling() {
        notifySizeClassIfChanged()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
            self?.notifySizeClassIfChanged()
        }
    }

    private func notifySizeClassIfChanged() {
        let sizeClass = currentSizeClass()
        guard sizeClass != lastSizeClass else { return }

        lastSizeClass = sizeClass
        notifyListeners("sizeClassChange", data: sizeClass)
    }
}
