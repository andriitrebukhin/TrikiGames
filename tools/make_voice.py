#!/usr/bin/env python3
"""Makes the game's deep male "arena announcer" voice clips.

macOS has only a female Ukrainian voice (Lesya), so it is turned male with signal processing:
  1. TD-PSOLA lowers the pitch (voice frequency) while keeping the speech sounds intact;
  2. a gentle resample lowers the formants a bit as well (a larger, male vocal tract);
  3. light saturation + a smooth hall reverb give the arena sound.
Writes voice/NN.wav and voice/voice.js (text → file map used by index.html).

Run:  tools/make_voice.command   (creates tools/.venv with numpy on first run)
"""
import json
import os
import subprocess
import tempfile
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "voice")
VOICE = "Lesya"
SR = 44100
PITCH = 0.57     # PSOLA pitch factor, formants kept (Lesya ~245 Hz → ~125 Hz after both steps)
FORMANT = 0.9    # then resample: lowers pitch and formants a little (lower = boxier)
DRIVE = 1.3      # saturation (higher = harsher)
WET = 0.05       # reverb amount (more = more "arena", but also more hollow)
REVERB_SEC = 1.6 # hall size: length of the reverb tail

PHRASES = [
    # moves
    "Стрибни", "Стрибни два рази", "Покрутись", "Потупотій ніжками", "Крок вліво", "Крок вправо",
    "Присядь", "Потанцюй", "Завмри", "Ляж на підлогу", "Натисни на Трікі", "А тепер встань",
    # praise
    "Молодець!", "Клас!", "Ура!", "Супер!", "Так тримати!", "Давай інше!",
    "Бездоганна перемога!", "Супер! Ти справжня жабка!",
    # game start / Triki
    "Повторюй за жабкою!", "Поклади Тріккі в кишеню і повторюй за жабкою!",
    "Тріккі на звʼязку!",
    # ninja
    "Раунд один. Бій!", "Цілься і махай мечем!", "Розрубуй фрукти!",
    "Підніми меч прямо вгору і натисни кнопку", "Готово! Цілься і махай мечем!",
    "Бах!", "Ням!", "Супер ніндзя!", "Фруталіті!",
    # fishing
    "Риболовля!", "Закидай вудочку!", "Клює! Тягни!", "Крути котушку!",
    "Є! Спіймали рибку!", "Вау, великий улов!", "Ха-ха, чобіт!", "Ой, втекла! Закидай ще!", "Зарано! Рибка злякалась!",
]


def key(text: str) -> str:
    """Same normalisation as voiceKey() in index.html."""
    t = "".join(ch for ch in text.lower() if ch.isalnum() or ch == " " or ch == "ʼ")
    return " ".join(t.split())


def tts(text: str) -> np.ndarray:
    with tempfile.TemporaryDirectory() as d:
        path = os.path.join(d, "x.wav")
        subprocess.run(["say", "-v", VOICE, "-r", "170", "-o", path, f"--data-format=LEI16@{SR}", text], check=True)
        with wave.open(path) as w:
            data = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
    return data.astype(np.float64) / 32768


def f0_track(x: np.ndarray, hop: int, win: int) -> np.ndarray:
    """Per-frame F0 (Hz, 0 = unvoiced) by normalised autocorrelation."""
    lo, hi = int(SR / 400), int(SR / 70)
    out = []
    for s in range(0, max(1, len(x) - win), hop):
        fr = x[s:s + win] - x[s:s + win].mean()
        e = float(np.dot(fr, fr))
        if e < 2e-4 * win:
            out.append(0.0)
            continue
        spec = np.fft.rfft(fr, 2 * win)
        ac = np.fft.irfft(spec * np.conj(spec))[:win]
        ac /= ac[0]
        lag = lo + int(np.argmax(ac[lo:hi]))
        out.append(SR / lag if ac[lag] > 0.45 else 0.0)
    f0 = np.array(out)
    # median of 5 removes single-frame octave jumps
    pad = np.pad(f0, 2, mode="edge")
    return np.array([np.median(pad[i:i + 5]) for i in range(len(f0))])


def psola(x: np.ndarray, alpha: float) -> np.ndarray:
    """Time-domain PSOLA: pitch × alpha, same duration, formants preserved."""
    hop, win = int(SR * 0.005), int(SR * 0.04)
    f0 = f0_track(x, hop, win)
    n = len(x)

    def period_at(t: int) -> int:
        k = min(len(f0) - 1, max(0, (t - win // 2) // hop))
        return int(SR / f0[k]) if f0[k] > 0 else 0

    # analysis marks: one per pitch period in voiced parts (snapped to the waveform peak), every hop elsewhere
    marks, periods = [], []
    t = 0
    while t < n:
        T = period_at(t)
        if T:
            a, b = max(0, t - T // 4), min(n, t + T // 4 + 1)
            p = a + int(np.argmax(x[a:b]))
            if marks and p <= marks[-1] + T // 2:
                p = marks[-1] + T
            if p >= n:
                break
            marks.append(p)
            periods.append(T)
            t = p + T
        else:
            marks.append(t)
            periods.append(0)
            t += hop
    marks = np.array(marks)
    periods = np.array(periods)

    y = np.zeros(n + SR)
    t = float(marks[0])
    while t < n:
        i = int(np.argmin(np.abs(marks - t)))
        T = int(periods[i])
        L, step = (T, T / alpha) if T else (hop, hop)
        c = int(marks[i])
        grain = np.zeros(2 * L)
        a, b = c - L, c + L
        sa, sb = max(0, a), min(n, b)
        grain[sa - a:sb - a] = x[sa:sb]
        grain *= np.hanning(2 * L)
        o = int(t) - L
        oa, ob = max(0, o), o + 2 * L
        y[oa:ob] += grain[oa - o:]
        t += step
    return y[:n]


def resample(x: np.ndarray, factor: float) -> np.ndarray:
    """Play `factor` times as fast (factor < 1: lower and slower)."""
    n = int(len(x) / factor)
    return np.interp(np.arange(n) * factor, np.arange(len(x)), x)


def saturate(x: np.ndarray) -> np.ndarray:
    x = x / (np.max(np.abs(x)) + 1e-9)
    return np.tanh(x * DRIVE) / np.tanh(DRIVE)


def reverb(x: np.ndarray) -> np.ndarray:
    """Smooth hall: convolution with a decaying, darkening noise tail (no metallic ringing)."""
    rng = np.random.default_rng(7)  # fixed seed: same sound on every run
    n = int(SR * REVERB_SEC)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    # darken the tail over time: blend raw noise with a smoothed copy
    smooth = np.convolve(noise, np.ones(8) / 8, mode="same")
    dark = np.clip(t / REVERB_SEC * 2, 0, 1)
    ir = (noise * (1 - dark) + smooth * dark) * np.exp(-t / (REVERB_SEC / 6.9))  # ~ -60 dB at the end
    ir[: int(SR * 0.02)] = 0  # 20 ms pre-delay
    ir /= np.sqrt(np.sum(ir ** 2))
    m = len(x) + n
    size = 1 << (m - 1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[:m]
    dry = np.concatenate([x, np.zeros(n)])
    wet *= np.max(np.abs(dry)) / (np.max(np.abs(wet)) + 1e-9)
    return dry * (1 - WET) + wet * WET


def trim_tail(x: np.ndarray, thresh: float = 0.004) -> np.ndarray:
    idx = np.nonzero(np.abs(x) > thresh * np.max(np.abs(x)))[0]
    return x[: (idx[-1] if len(idx) else len(x)) + int(SR * 0.05)]


def write(path: str, x: np.ndarray) -> None:
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.89  # about -1 dB
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".wav"):
            os.remove(os.path.join(OUT, f))
    mapping = {}
    for i, text in enumerate(PHRASES, 1):
        name = f"{i:02d}.wav"
        x = tts(text)
        x = psola(x, PITCH)
        x = resample(x, FORMANT)
        x = saturate(x)
        x = reverb(x)
        x = trim_tail(x)
        write(os.path.join(OUT, name), x)
        mapping[key(text)] = f"voice/{name}"
        print(f"{name}  {text}  ({len(x) / SR:.1f} s)", flush=True)
    with open(os.path.join(OUT, "voice.js"), "w", encoding="utf-8") as f:
        f.write("// Generated by tools/make_voice.py — text → arena-voice clip\n")
        f.write("const VOICE_CLIPS = " + json.dumps(mapping, ensure_ascii=False, indent=1) + ";\n")


if __name__ == "__main__":
    main()
