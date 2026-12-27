import XCTest

final class Toques: XCTestCase {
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
    func testGoogle() {
        continueAfterFailure = true
        safari.activate()
        XCTAssertTrue(boton("Iniciar sesión").waitForExistence(timeout: 40), "no carga la web")
        for vuelta in 1...2 {
            let google = boton("Continuar con Google")
            for _ in 1...4 {
                if google.exists && google.isHittable { break }
                _ = toca(vuelta == 1 ? boton("Iniciar sesión") : boton("Ya tengo cuenta"), "abrir la ventana")
                if google.waitForExistence(timeout: 4) { break }
            }
            sleep(1); foto("ventana\(vuelta)")
            XCTAssertTrue(toca(google, "Google"), "sin botón de Google")
            let cuenta = safari.webViews.links["prueba@ejemplo.com"].firstMatch
            if !cuenta.waitForExistence(timeout: 15) { di("no sale Google"); foto("sin_google\(vuelta)"); di(safari.debugDescription.replacingOccurrences(of: "\n", with: " ").suffix(1500).description); XCTFail("no sale la página de Google"); return }
            foto("google\(vuelta)"); cuenta.tap()
            let dentro = boton("Mi cuenta").waitForExistence(timeout: 15) || safari.webViews.links["Mi cuenta"].waitForExistence(timeout: 3)
            di(dentro ? "dentro" : "no veo Mi cuenta"); sleep(1); foto("dentro\(vuelta)")
            XCTAssertTrue(toca(boton("Cerrar sesión"), "cerrar sesión"), "sin botón de cerrar sesión"); sleep(2); foto("fuera\(vuelta)")
        }
    }
    func entra(_ n: String) {
        let google = boton("Continuar con Google")
        XCTAssertTrue(toca(google, "Google"), "sin botón de Google")
        let cuenta = safari.webViews.links["prueba@ejemplo.com"].firstMatch
        XCTAssertTrue(cuenta.waitForExistence(timeout: 15), "no sale la página de Google"); cuenta.tap(); sleep(4); foto(n)
    }
    func testPagaYCondiciones() {
        continueAfterFailure = true
        safari.activate()
        XCTAssertTrue(toca(boton("Abrir menú"), "menú", 40), "sin menú"); sleep(1); foto("menu")
        let paga = safari.webViews.links["Paga extra"].firstMatch
        XCTAssertTrue(paga.waitForExistence(timeout: 8), "sin Paga extra en el menú"); paga.tap(); sleep(2); foto("paga")
        let calcula = boton("CALCULAR PAGA EXTRA")
        for _ in 1...6 { if calcula.exists && calcula.isHittable { break }; safari.swipeUp() }
        sleep(1); foto("paga_abajo"); XCTAssertTrue(toca(calcula, "calcular"), "sin botón de calcular"); sleep(2); foto("pide_cuenta")
        entra("paga_dentro")
        var r = URLRequest(url: URL(string: "http://127.0.0.1:8101/cambia")!); r.timeoutInterval = 20
        let hecho = expectation(description: "cambia"); URLSession.shared.dataTask(with: r) { _, _, _ in hecho.fulfill() }.resume(); wait(for: [hecho], timeout: 25)
        XCTAssertTrue(toca(boton("Cerrar sesión"), "cerrar sesión"), "sin cerrar sesión"); sleep(2)
        XCTAssertTrue(toca(boton("Ya tengo cuenta"), "ya tengo cuenta"), "sin Ya tengo cuenta"); sleep(2)
        entra("aviso")
        XCTAssertTrue(toca(boton("Aceptar y seguir"), "aceptar"), "sin aviso de condiciones"); sleep(3); foto("aceptado")
    }
}
