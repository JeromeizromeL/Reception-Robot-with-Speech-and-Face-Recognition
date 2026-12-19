"""Run in a headless Chromium browser. No webcam, microphone or internet needed."""
import os
from pathlib import Path
from shutil import which

from playwright.sync_api import expect, sync_playwright


def open_kiosk(page):
    origin = "http://localhost/"
    assets = ("index.html", "style.css", "app.js", "orbit.svg")
    for asset in assets:
        path = Path(__file__).with_name(asset)
        page.route(origin + asset, lambda route, request, path=path: route.fulfill(path=path))
    page.goto(origin + "index.html")


def test_kiosk():
    with sync_playwright() as engine:
        browser = engine.chromium.launch(executable_path=os.environ.get("CHROMIUM") or which("chromium"))
        page = browser.new_page(viewport={"width": 1280, "height": 840})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        requests = []
        page.on("request", lambda req: requests.append(req.url))
        page.clock.install()
        open_kiosk(page)

        def pick(name):
            page.get_by_role("button", name=name, exact=True).click()

        def title(name):
            expect(page.locator("h1")).to_have_text(name)

        title("Hello there.")
        for kind, option, result in [
            ("Meeting", "Engineering team", "Lab lobby"),
            ("Interview", "Panel interview", "Room 2"),
            ("Delivery", "Letters or parcels", "Mail desk"),
        ]:
            pick(kind)
            pick(option)
            title(result)
            pick("Back")
            pick(option)
            pick("Finish")
            title("Hello there.")
        for width in [320, 375, 850]:
            page.set_viewport_size({"width": width, "height": 780})
            pick("Interview")
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            pick("Start over")
            title("Hello there.")
        pick("Meeting")
        page.clock.fast_forward(61000)
        title("Hello there.")
        assert all(url.startswith("http://localhost/") for url in requests)

        # Simulate browser capabilities, including delayed camera permission.
        page.add_init_script("""
          window.SpeechRecognition = class {
            start(){ setTimeout(() => this.onresult({results:[[{transcript:'two'}]]}), 10); }
            abort(){}
          };
          window.FaceDetector = class {detect(){return [{}]}};
          window.stops = 0;
          Object.defineProperty(navigator, 'mediaDevices', {value: {
            getUserMedia: () => new Promise(resolve => window.allow = () =>
              resolve({getTracks: () => [{stop: () => window.stops++}]}))
          }});
          Object.defineProperty(HTMLVideoElement.prototype, 'srcObject', {writable: true});
          HTMLVideoElement.prototype.play = async () => {};
        """)
        page.reload()
        expect(page.locator("#listen")).to_be_hidden()
        pick("Voice & camera")
        page.get_by_label("Enable voice input").check()
        pick("Check for a face")
        page.evaluate("allow()")
        expect(page.locator("#camera-status")).to_contain_text("Face detected")
        pick("Check for a face")
        pick("Done")
        expect(page.locator("#listen")).to_be_visible()
        page.evaluate("allow()")
        assert page.evaluate("window.stops") == 2
        pick("Speak a choice")
        title("Which interview is scheduled?")
        pick("Start over")
        expect(page.locator("#listen")).to_be_hidden()
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    test_kiosk()
    print("Kiosk checks passed")
