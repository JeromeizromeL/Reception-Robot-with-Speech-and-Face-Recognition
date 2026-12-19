# Orbit reception kiosk

Orbit gives visitors directions in three steps. Choose a reason for visiting, pick a destination, then follow the on-screen directions.

![The Orbit reception kiosk shows Meeting, Interview and Delivery buttons beside a waving robot. Voice and camera options are in the upper right.](docs/kiosk.png)

For example, select **Meeting → Engineering team** to see the route to the **Lab lobby**. Press **Finish** to clear the visit and return to the welcome screen shown above.

The nine destinations are fictional. This demo doesn't register visitors, contact hosts, unlock doors or drive hardware.

## Try it

From this folder, run the following with Python 3 and open [localhost:3000](http://localhost:3000).

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Use touch, a mouse, or Tab and Enter. **Back** revises a choice. **Finish** and **Start over** clear choices and turn off voice features. The same reset happens when leaving the page or after 60 seconds of inactivity. To change the routes, edit the `visits` array in `app.js`. Each destination lists the option label, room name and directions.

## Optional browser features

Choose **Voice & camera** to try any supported feature. All are off initially. The kiosk has no analytics, persistent visitor storage or backend.

- **Read prompts aloud** uses a local English speech synthesis voice, if installed.
- **Enable voice input** adds a **Speak a choice** button. Press it for one utterance. Say a label, a number from one to three or “back”. Browser speech recognition can send audio to an external provider. Leave it disabled for offline use.
- **Check for a face** asks for camera permission and uses the experimental browser `FaceDetector` API for up to eight seconds. It only checks presence. It cannot identify people, match faces or verify access. The app does not store frames. This feature requires a secure context such as localhost or HTTPS and is unavailable in many browsers.

## Test

Use Python 3.10+ with Playwright 1.45+ and Chromium. In an activated virtual environment, run the following.

```sh
python -m pip install "playwright>=1.45,<2"
python -m playwright install chromium
python test_kiosk.py
```

The test uses the system `chromium` when available, then Playwright's browser. Set `CHROMIUM` to select an executable. Tests serve the local assets through Playwright, exercise the three paths, navigation, reset, narrow-screen layout and idle timeout, then simulate recognition and camera callbacks. Real device support and permission prompts need a manual check on the intended kiosk.
