// Imita a un navegador que no es Safari (Chrome en iOS): un WKWebView a pantalla completa con su propia barra encima.
import UIKit
import WebKit

let args = ProcessInfo.processInfo.environment
let base = args["BASE"] ?? "http://localhost:8101/index.html"
let modo = args["MODO"] ?? "marco"

class V: UIViewController, WKNavigationDelegate {
  var w: WKWebView!; let barra = UIView()
  override func viewDidLoad() {
    super.viewDidLoad(); view.backgroundColor = .white
    let c = WKWebViewConfiguration(); w = WKWebView(frame: view.bounds, configuration: c); w.navigationDelegate = self
    view.addSubview(w); barra.backgroundColor = UIColor(white: 0.85, alpha: 0.9); view.addSubview(barra)
  }
  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    let alto = view.safeAreaInsets.top + 90, b = view.bounds
    barra.frame = CGRect(x: 0, y: 0, width: b.width, height: alto)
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
class D: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    window = UIWindow(frame: UIScreen.main.bounds); window!.rootViewController = V(); window!.makeKeyAndVisible(); return true
  }
}
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(D.self))
