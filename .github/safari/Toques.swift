import XCTest

final class Toques: XCTestCase {
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    func di(_ t: String) { NSLog("TOQUE %@", t) }
    func foto(_ n: String) {
        let fin = expectation(description: n)
        URLSession.shared.dataTask(with: URL(string: "http://127.0.0.1:8101/foto?n=" + n)!) { _, _, e in if let e { NSLog("TOQUE sin foto %@", e.localizedDescription) }; fin.fulfill() }.resume()
        wait(for: [fin], timeout: 25)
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
}
