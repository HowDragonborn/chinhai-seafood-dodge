"""Record a real-gameplay 4:5 (1080x1350) Threads promo MP4 with live Web Audio BGM & SFX.

Sequence (~18-20s):
  1. Show living 3D Chinhai seafood tank title screen -> click Start!
  2. Actively dodge chef nets & scoop waves using WASD + Space dash (while companions get scooped).
  3. Intentionally swim into an active red telegraph ring -> REAL catch & struggle lift!
  4. Steam transition -> 3D cooked Dish 1 (千海麻辣鴛鴦打邊爐) + lose card.
  5. Click "睇其他料理結局" -> reveal Dish 2 (蒜蓉開邊蒸大頭蝦) teaser before ending.
"""
from __future__ import annotations

import base64
import math
import subprocess
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT_MP4 = ROOT / "threads_promo_defeat.mp4"
QA_SHEET = ROOT / "promo_qa_sheet.jpg"
GAME_URL = "http://localhost:5179/?recAudio=1"
W, H = 1080, 1350


def set_move_keys(page, held: set[str], want: set[str]) -> None:
    for k in list(held - want):
        page.keyboard.up(k)
        held.remove(k)
    for k in list(want - held):
        page.keyboard.down(k)
        held.add(k)


def steer_keys(dx: float, dz: float, thresh: float = 0.25) -> set[str]:
    want: set[str] = set()
    if dx > thresh:
        want.add("KeyD")
    elif dx < -thresh:
        want.add("KeyA")
    if dz > thresh:
        want.add("KeyS")
    elif dz < -thresh:
        want.add("KeyW")
    return want


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="chinhai_promo_") as tmp:
        tmp_dir = Path(tmp)
        vid_dir = tmp_dir / "video"
        vid_dir.mkdir(parents=True, exist_ok=True)
        audio_path = tmp_dir / "audio.webm"

        print("[promo] Launching Playwright Chromium (1080x1350, WebGL + Audio)...")
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--autoplay-policy=no-user-gesture-required",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                    "--use-gl=angle",
                    "--use-angle=swiftshader-webgl",
                    "--enable-unsafe-swiftshader",
                    "--disable-dev-shm-usage",
                ],
            )
            context = browser.new_context(
                viewport={"width": W, "height": H},
                record_video_dir=str(vid_dir),
                record_video_size={"width": W, "height": H},
                device_scale_factor=1,
            )
            page = context.new_page()
            console_errors: list[str] = []
            page.on("pageerror", lambda err: console_errors.append(str(err)))
            page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)

            page.goto(GAME_URL, wait_until="networkidle")
            page.wait_for_selector("#btn-start", timeout=15000)
            t_start_wall = time.monotonic()

            # Wait ~1.5s showing living title screen
            time.sleep(1.5)
            print("[promo] Clicking start button...")
            page.click("#btn-start")
            click_offset = time.monotonic() - t_start_wall

            held: set[str] = set()
            play_start = time.monotonic()
            want_lose = False
            lose_started_at: float | None = None
            switched_dish = False
            last_dash = 0.0

            # Active play + intentional defeat choreography (cap 34s wall safety)
            while time.monotonic() - play_start < 34.0:
                snap = page.evaluate("() => window.__promoApi ? window.__promoApi.getSnapshot() : null")
                if not snap:
                    time.sleep(0.08)
                    continue

                now = time.monotonic()
                play_t = now - play_start
                state = snap["gameState"]

                if state == "PLAYING":
                    px, pz = snap["player"]["x"], snap["player"]["z"]
                    warnings = snap["warnings"]

                    # Start seeking defeat after ~7.5s (or earlier once >=1 companion scooped & >=5.5s!)
                    if not want_lose and (play_t >= 7.5 or (play_t >= 5.5 and snap["remaining"] < 19)):
                        want_lose = True
                        page.evaluate("() => window.__promoApi.forceNextLoseDish(1)")
                        print(f"[promo] t={play_t:.1f}s (rem={snap['remaining']}) -> seeking red circle to get cooked into Dish 1!")

                    if not want_lose:
                        # Dodge away from nearest active warning; otherwise swim lively figure-8
                        tx, tz = math.sin(play_t * 1.45) * 3.8, 0.8 + math.cos(play_t * 1.9) * 2.0
                        danger = False
                        for w in warnings:
                            if w["type"] == "sweep":
                                if abs(pz - w["z"]) < w["radius"] + 1.0:
                                    tx, tz = px, -2.5 if pz > 0 else 2.5
                                    danger = True
                            else:
                                dist = math.hypot(px - w["x"], pz - w["z"])
                                if dist < w["radius"] + 1.5:
                                    ang = math.atan2(pz - w["z"], px - w["x"]) if dist > 0.05 else 0.0
                                    tx = px + math.cos(ang) * 4.5
                                    tz = pz + math.sin(ang) * 3.5
                                    danger = True
                                    break
                        # Clamp inside safe arena bounds
                        tx = max(-5.2, min(5.2, tx))
                        tz = max(-3.2, min(3.2, tz))
                        set_move_keys(page, held, steer_keys(tx - px, tz - pz, 0.25))

                        if (danger or (play_t > 2.2 and now - last_dash > 2.8)) and snap["player"]["dashCooldown"] <= 0.02:
                            page.keyboard.press("Space")
                            last_dash = now
                    else:
                        # Intentionally swim RIGHT INTO the active circle telegraph to get scooped!
                        circle_warns = [w for w in warnings if w["type"] != "sweep"]
                        if circle_warns:
                            circle_warns.sort(key=lambda w: math.hypot(px - w["x"], pz - w["z"]))
                            target = circle_warns[0]
                            set_move_keys(page, held, steer_keys(target["x"] - px, target["z"] - pz, 0.12))
                        else:
                            # Wait near center for chef's next drop
                            set_move_keys(page, held, steer_keys(0 - px, 0.8 - pz, 0.3))
                else:
                    set_move_keys(page, held, set())
                    if state == "LOSE_CUTSCENE":
                        if lose_started_at is None:
                            lose_started_at = now
                            print(f"[promo] REAL DEFEAT TRIGGERED at play_t={play_t:.1f}s!")
                        lose_t = now - lose_started_at
                        # After ~4.4s showing Dish 1 (鴛鴦打邊爐) + lose card, click switch button for bonus teaser!
                        if not switched_dish and lose_t >= 4.4:
                            btn = page.query_selector("#btn-switch-dish")
                            if btn:
                                btn.click()
                                switched_dish = True
                                print("[promo] Switched dish preview -> Dish 2 (蒜蓉開邊蒸大頭蝦)!")
                        if lose_t >= 6.8:
                            break
                    elif state == "WIN_CUTSCENE":
                        print("[promo] Unexpected win cutscene, breaking.")
                        break

                time.sleep(0.06)

            set_move_keys(page, held, set())
            print("[promo] Exporting Web Audio stream...")
            audio_b64 = page.evaluate("() => window.__promoApi.stopAudioBase64()")
            video_obj = page.video
            context.close()
            browser.close()

        if audio_b64:
            audio_path.write_bytes(base64.b64decode(audio_b64))
            print(f"[promo] Saved audio.webm ({audio_path.stat().st_size} bytes)")
        else:
            print("[promo] WARN: audio.webm was empty!")

        vfiles = list(vid_dir.glob("*.webm"))
        if not vfiles:
            raise RuntimeError("No Playwright video.webm produced!")
        vid_path = vfiles[0]
        print(f"[promo] Saved video.webm ({vid_path.stat().st_size} bytes), click_offset={click_offset:.2f}s")
        print(f"[promo] Console errors: {console_errors}")

        # Probe recorded durations so audio aligns precisely with video
        v_dur = float(
            subprocess.check_output(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nk=1:nw=1", str(vid_path)],
                text=True,
            ).strip()
        )
        print(f"[promo] Raw video duration: {v_dur:.2f}s")

        # Convert WebM audio -> WAV first (MediaRecorder WebM lacks duration header -> 'N/A' in ffprobe!)
        wav_path = tmp_dir / "audio.wav"
        if audio_path.exists() and audio_path.stat().st_size > 1024:
            conv = subprocess.run(
                ["ffmpeg", "-y", "-i", str(audio_path), "-ac", "2", "-ar", "44100", str(wav_path)],
                capture_output=True, text=True, encoding="utf-8", errors="replace",
            )
            if conv.returncode != 0:
                print("[promo] WARN audio.webm->wav failed:", conv.stderr[-600:])

        # Trim slow initial load while keeping ~1.4s of title screen before Start click
        trim_start = max(0.0, click_offset - 1.4)
        out_dur = max(4.0, v_dur - trim_start)

        if wav_path.exists() and wav_path.stat().st_size > 4096:
            a_dur = float(
                subprocess.check_output(
                    ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nk=1:nw=1", str(wav_path)],
                    text=True,
                ).strip()
            )
            # Align audio end with video end (audio starts on click, ~1.4s into trimmed clip!)
            delay_ms = max(0, int(round((out_dur - a_dur) * 1000)))
            print(f"[promo] WAV audio duration: {a_dur:.2f}s | trimmed video: {trim_start:.2f}s..{v_dur:.2f}s ({out_dur:.2f}s) | adelay={delay_ms}ms")
            cmd = [
                "ffmpeg", "-y",
                "-ss", f"{trim_start:.3f}",
                "-i", str(vid_path),
                "-i", str(wav_path),
                "-filter_complex",
                f"[1:a]adelay={delay_ms}|{delay_ms},volume=1.35,alimiter=limit=0.92:level=disabled,apad[aout]",
                "-map", "0:v:0",
                "-map", "[aout]",
                "-t", f"{out_dur:.3f}",
                "-c:v", "libx264",
                "-preset", "medium",
                "-crf", "19",
                "-pix_fmt", "yuv420p",
                "-r", "30",
                "-c:a", "aac",
                "-b:a", "192k",
                "-ar", "44100",
                "-ac", "2",
                "-movflags", "+faststart",
                str(OUT_MP4),
            ]
        else:
            cmd = [
                "ffmpeg", "-y",
                "-ss", f"{trim_start:.3f}",
                "-i", str(vid_path),
                "-t", f"{out_dur:.3f}",
                "-c:v", "libx264",
                "-preset", "medium",
                "-crf", "19",
                "-pix_fmt", "yuv420p",
                "-r", "30",
                "-movflags", "+faststart",
                str(OUT_MP4),
            ]

        res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if res.returncode != 0:
            print(res.stderr[-2000:])
            raise RuntimeError(f"FFmpeg mux failed rc={res.returncode}")

        mb = OUT_MP4.stat().st_size / (1024 * 1024)
        print(f"[promo] SUCCESS -> {OUT_MP4} ({mb:.2f} MB)")

        # Generate 6-frame QA contact sheet (3x2 grid) from trimmed final MP4
        timestamps = [
            0.6,
            min(out_dur - 1.0, 3.8),
            min(out_dur - 1.0, 7.6),
            max(0.0, out_dur - 6.6),
            max(0.0, out_dur - 3.6),
            max(0.0, out_dur - 0.8),
        ]
        labels = ["1_Title", "2_Dodge", "3_Scooping", "4_CaughtLift", "5_HotpotLose", "6_DishSwitch"]
        frames = []
        for ts, lbl in zip(timestamps, labels):
            fp = tmp_dir / f"{lbl}.png"
            subprocess.run(
                ["ffmpeg", "-y", "-ss", f"{ts:.2f}", "-i", str(OUT_MP4), "-frames:v", "1", str(fp)],
                capture_output=True,
            )
            if fp.exists():
                frames.append((lbl, ts, fp))

        if frames:
            from PIL import Image, ImageDraw
            tw, th = 360, 450
            pad, hh = 12, 28
            sheet = Image.new("RGB", (3 * tw + 4 * pad, 2 * (th + hh) + 3 * pad), (18, 16, 22))
            draw = ImageDraw.Draw(sheet)
            for idx, (lbl, ts, fp) in enumerate(frames[:6]):
                im = Image.open(fp).convert("RGB").resize((tw, th), Image.LANCZOS)
                c, r = idx % 3, idx // 3
                x = pad + c * (tw + pad)
                y = pad + r * (th + hh + pad)
                draw.rectangle([x, y, x + tw, y + hh - 4], fill=(34, 30, 44))
                draw.text((x + 10, y + 6), f"{lbl} (t={ts:.1f}s)", fill=(255, 220, 90))
                sheet.paste(im, (x, y + hh))
            sheet.save(QA_SHEET, "JPEG", quality=92)
            print(f"[promo] Saved QA sheet -> {QA_SHEET}")


if __name__ == "__main__":
    main()
