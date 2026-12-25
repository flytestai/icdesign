"""本地检查 3D 课程。运行 uv run --with playwright python tools/check_3d.py（需 Chrome）。"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class LessonHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path.startswith("/api/"):
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"{}")
            return
        super().do_GET()


def check(page, base, key):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(f"{base}/3d/{key}/app.html", wait_until="domcontentloaded")
    page.wait_for_selector("body.lab-ready")
    counts = page.evaluate("""key => {
      const $ = id => document.getElementById(id);
      const scenes = Array.from($('scenePick').children);
      for (const btn of scenes) {
        btn.click();
        if (!btn.classList.contains('on') || $('sceneNotes').disabled) throw Error(btn.dataset.k);
        $('recenter').click();
        $('saveStat').click();
        $('saveStat').click();
      }
      const recall = document.querySelectorAll('.recall').length;
      if (recall !== document.querySelectorAll('section[id^="s-"]').length - 2) throw Error('自测缺失');
      return [scenes.length, recall, document.querySelectorAll('.q').length];
    }""", key)
    for i in range(3):
        page.evaluate("""([key, i]) => {
          const $ = id => document.getElementById(id);
          $('labSteps').children[i].click();
          const task = courseLabs[key].tasks[i];
          const options = Array.from($('answers').children);
          options.find(b => b.textContent === task[6]).click();
          if (!$('feedback').classList.contains('retry')) throw Error('错误预测未提示');
          options.find(b => b.textContent === task[5]).click();
          $('tryPoint').click();
        }""", [key, i])
        page.wait_for_function("""() => document.querySelector('#feedback.pass') &&
            document.getElementById('reading').textContent !== document.getElementById('baseline').textContent""")
        if key == "cts" and i == 1:
            stat = page.locator("#reading").inner_text()
            assert "100 / -20" in stat and "70 / 140" in stat, stat
            page.locator("#ctrls .act").click()
            assert page.locator("#ctrls input").input_value() == "0"
        if key == "signoff" and i == 2:
            assert "过密 12 格" in page.locator("#reading").inner_text()
    assert "3/3" in page.locator("#returnLab").inner_text()
    page.set_viewport_size({"width": 390, "height": 760})
    page.locator("#labSteps button").last.click()
    assert page.locator("#tryPoint").is_hidden()
    assert page.locator("#continueLab").is_hidden()
    page.evaluate("""key => {
        const slider = document.querySelector('#ctrls input');
        slider.value = courseChallenges[key][2];
        slider.dispatchEvent(new Event('input', {bubbles:true}));
    }""", key)
    page.wait_for_selector("#feedback.pass")
    page.locator("#readMore").click()
    page.wait_for_function("""() => Array.from(document.querySelectorAll('section')).some(s =>
        s.dataset.scene === document.querySelector('#scenePick .on').dataset.k &&
        Math.abs(s.getBoundingClientRect().top - document.querySelector('.lab-nav').getBoundingClientRect().bottom) < 22)""")
    assert page.evaluate("document.body.scrollWidth <= innerWidth && document.querySelector('#cv').clientHeight > 90")
    page.locator("#returnLab").click()
    page.locator("#foldStage").click()
    assert not page.locator("#stage").is_visible()
    page.locator("#foldStage").click()
    page.locator("#goQuiz").click()
    assert page.locator("#s-quiz").is_visible()
    assert not errors, errors
    print(key, counts, "OK", flush=True)
    return counts


if __name__ == "__main__":
    web = Path(__file__).resolve().parents[1] / "web"
    handler = partial(LessonHandler, directory=web)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}"
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
        totals = []
        for lesson in sorted((web / "3d").glob("*/app.html")):
            page = browser.new_page(viewport={"width": 1330, "height": 800})
            page.set_default_timeout(45000)
            totals.append(check(page, url, lesson.parent.name))
            page.close()
        print("场景、自测、测验", [sum(column) for column in zip(*totals)])
        page = browser.new_page()
        page.route("**/three.module.min.js", lambda route: route.abort())
        page.goto(url + "/3d/cts/app.html")
        page.wait_for_selector("body.lab-offline")
        page.locator("#answers button").first.click()
        assert page.locator("#feedback").inner_text()
        page.locator("#goQuiz").click()
        assert page.locator("#quiz .q").count() > 0
        print("无 3D 引擎的阅读与测验 OK")
        browser.close()
        server.shutdown()
