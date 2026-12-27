import XCTest

final class Aviso: XCTestCase {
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
    func testAviso() {
        continueAfterFailure = true
        safari.activate()
        let calcula = boton("CALCULAR NÓMINA")
        XCTAssertTrue(calcula.waitForExistence(timeout: 40), "no carga la web")
        // El consejo de Safari que sale la primera vez se queda con el primer toque.
        for _ in 1...2 { let cierra = safari.buttons["Close"].firstMatch; if cierra.waitForExistence(timeout: 4) { cierra.tap(); di("cierro el consejo de Safari"); sleep(1) } }
        // Escribe las horas con el dedo, para que el teclado haya estado abierto.
        let horas = safari.webViews.textFields.matching(NSPredicate(format: "label CONTAINS[c] 'horas' OR value == '171'")).firstMatch
        if horas.waitForExistence(timeout: 5) { horas.tap(); sleep(2); if safari.keyboards.firstMatch.waitForExistence(timeout: 5) { di("teclado abierto"); safari.typeText("1"); sleep(1) } else { di("sin teclado") }; foto("teclado")
            let listo = safari.buttons["OK"].firstMatch.exists ? safari.buttons["OK"].firstMatch : safari.buttons["Done"].firstMatch
            if listo.exists { listo.tap(); di("cierro el teclado") } } else { di("no encuentro las horas") }
        sleep(1); XCTAssertTrue(toca(calcula, "calcular"), "sin botón de calcular"); sleep(5); foto("calculado")
        safari.swipeUp(velocity: .slow); sleep(4); foto("bajado")
        if !boton("Ahora no").exists { safari.swipeUp(velocity: .slow); sleep(4); foto("bajado_mas") }
        XCTAssertTrue(toca(boton("Ahora no"), "ahora no", 6), "no sale el aviso"); sleep(1)
        safari.swipeDown(velocity: .slow); sleep(4); foto("cerrado")
    }
}
