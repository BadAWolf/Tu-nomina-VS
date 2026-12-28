import XCTest

final class Pluses: XCTestCase {
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    func di(_ t: String) { NSLog("TOQUE %@", t) }
    func foto(_ n: String) {
        let grande = XCUIScreen.main.screenshot().image, lado = CGSize(width: grande.size.width * 0.7, height: grande.size.height * 0.7)
        let formato = UIGraphicsImageRendererFormat(); formato.scale = 1
        let datos = UIGraphicsImageRenderer(size: lado, format: formato).jpegData(withCompressionQuality: 0.5) { _ in grande.draw(in: CGRect(origin: .zero, size: lado)) }
        var r = URLRequest(url: URL(string: "http://127.0.0.1:8101/foto?n=" + n)!); r.httpMethod = "POST"; r.httpBody = datos; r.timeoutInterval = 60
        URLSession.shared.dataTask(with: r) { _, _, e in if let e { NSLog("TOQUE sin foto %@", e.localizedDescription) } }.resume()
    }
    func boton(_ t: String) -> XCUIElement { safari.webViews.buttons[t].firstMatch }
    func toca(_ e: XCUIElement, _ n: String, _ s: TimeInterval = 15) -> Bool {
        guard e.waitForExistence(timeout: s) else { di("no está: " + n); return false }
        di("toco " + n + (e.isHittable ? "" : " (fuera de la vista)")); e.tap(); return true
    }
    /// Toca con el dedo el interruptor que está a la derecha de un texto.
    func interruptor(_ t: String) -> Bool {
        let e = safari.webViews.staticTexts[t].firstMatch
        guard e.waitForExistence(timeout: 10) else { di("no está el texto: " + t); return false }
        let alto = safari.frame.height
        for _ in 1...14 { let y = e.frame.midY; if y > 170 && y < alto - 190 { break }; if y >= alto - 190 { safari.swipeUp(velocity: .slow) } else { safari.swipeDown(velocity: .slow) }; usleep(700_000) }
        let c = safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: safari.frame.width - 62, dy: e.frame.midY + (t == "Arma" ? 0 : 10)))
        di("toco el interruptor de " + t + " en " + "\(Int(e.frame.midY))"); c.tap(); sleep(1); return true
    }
    func testPluses() {
        continueAfterFailure = true
        safari.activate()
        XCTAssertTrue(boton("CALCULAR NÓMINA").waitForExistence(timeout: 40), "no carga la web")
        for _ in 1...2 { let cierra = safari.buttons["Close"].firstMatch; if cierra.waitForExistence(timeout: 4) { cierra.tap(); di("cierro el consejo de Safari"); sleep(1) } }
        foto("puestos")
        XCTAssertTrue(interruptor("Tengo un plus de servicio"), "sin plus de servicio"); foto("abierto")
        XCTAssertTrue(interruptor("Arma"), "sin arma"); foto("arma")
        // Un botón que se queda pulsado (aria-pressed) sale en iOS como interruptor, no como botón.
        let sueltas = safari.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == 'Horas sueltas'")).firstMatch
        XCTAssertTrue(toca(sueltas, "horas sueltas"), "sin horas sueltas"); sleep(2)
        if safari.keyboards.firstMatch.waitForExistence(timeout: 5) { di("teclado abierto") } else { di("sin teclado: toco la casilla"); let y = sueltas.frame.maxY + 75; safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 120, dy: y)).tap(); sleep(2) }
        safari.typeText("60"); sleep(1); foto("horas")
        let listo = safari.buttons["OK"].firstMatch.exists ? safari.buttons["OK"].firstMatch : safari.buttons["Done"].firstMatch
        if listo.exists { listo.tap(); di("cierro el teclado"); sleep(1) }
        let calcula = boton("CALCULAR NÓMINA")
        // El botón tiene que quedar por encima de la barra de Safari, que se lleva el toque si coinciden.
        for _ in 1...14 { if calcula.exists && calcula.frame.midY > 170 && calcula.frame.midY < safari.frame.height - 170 { break }; safari.swipeUp(velocity: .slow); usleep(700_000) }
        XCTAssertTrue(toca(calcula, "calcular"), "sin botón de calcular"); sleep(4); foto("resultado")
    }
}
