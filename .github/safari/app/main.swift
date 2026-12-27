// Imita a un navegador que no es Safari (Chrome en iOS): un WKWebView a pantalla completa con su propia barra encima.
import UIKit
import WebKit

let args = ProcessInfo.processInfo.environment
let base = args["BASE"] ?? "http://localhost:8101/index.html"
let modo = args["MODO"] ?? "marco"

class V: UIViewController, WKNavigationDelegate {
  var w: WKWebView!; let barra = UIView(); let pie = UIView()
  override func viewDidLoad() {
    super.viewDidLoad(); view.backgroundColor = .white
    let c = WKWebViewConfiguration(); w = WKWebView(frame: view.bounds, configuration: c); w.navigationDelegate = self
    view.addSubview(w); barra.backgroundColor = UIColor(white: 0.85, alpha: 0.9); view.addSubview(barra); pie.backgroundColor = barra.backgroundColor; view.addSubview(pie)
  }
  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    let alto = view.safeAreaInsets.top + 90, b = view.bounds
    barra.frame = CGRect(x: 0, y: 0, width: b.width, height: alto)
    let bajo = view.safeAreaInsets.bottom + 48; pie.frame = CGRect(x: 0, y: b.height - bajo, width: b.width, height: bajo)
    // Como los navegadores actuales: la página ocupa toda la pantalla y se le dice cuánto tapan las barras.
    if modo == "tapado" {
      w.frame = b; w.scrollView.contentInsetAdjustmentBehavior = .never
      if #available(iOS 26.0, *) { w.obscuredContentInsets = UIEdgeInsets(top: alto, left: 0, bottom: bajo, right: 0) }
      return
    }
    if modo == "marco" { w.frame = CGRect(x: 0, y: alto, width: b.width, height: b.height - alto) }
    else {
      w.frame = b
      w.scrollView.contentInsetAdjustmentBehavior = .never
      w.scrollView.contentInset = UIEdgeInsets(top: alto, left: 0, bottom: 0, right: 0)
      w.scrollView.scrollIndicatorInsets = w.scrollView.contentInset
      if modo == "hueco-limites" { w.setMinimumViewportInset(UIEdgeInsets(top: view.safeAreaInsets.top, left: 0, bottom: 0, right: 0), maximumViewportInset: w.scrollView.contentInset) }
    }
  }
  override func viewDidAppear(_ a: Bool) { super.viewDidAppear(a); w.load(URLRequest(url: URL(string: base)!)) }
}
@objc(Escena) class Escena: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  func scene(_ s: UIScene, willConnectTo session: UISceneSession, options o: UIScene.ConnectionOptions) {
    guard let ws = s as? UIWindowScene else { return }
    window = UIWindow(windowScene: ws); window!.rootViewController = V(); window!.makeKeyAndVisible()
  }
}
class D: UIResponder, UIApplicationDelegate {}
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(D.self))
