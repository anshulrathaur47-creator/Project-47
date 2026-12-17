# Rough caption timing: split speech time by syllable count, then snap cuts to nearby dips in loudness.
import json, re, numpy as np, scipy.io.wavfile as w
# (text on screen, spoken form for weighting, highlight words)
C = [
 ("Claude का सबसे बड़ा plan,", "क्लॉड का सबसे बड़ा प्लान", ["Claude"]),
 ("Claude Ultra,", "क्लॉड अल्ट्रा", ["Claude Ultra,"]),
 ("छह महीने बिल्कुल free.", "छह महीने बिल्कुल फ्री", ["free."]),
 ("मतलब Pro से 10 गुना usage", "मतलब प्रो से दस गुना यूसेज", ["10", "गुना"]),
 ("और पाँच घंटे वाली limit भी खत्म।", "और पाँच घंटे वाली लिमिट भी खत्म", ["खत्म।"]),
 ("Official program है", "ऑफिशियल प्रोग्राम है", ["Official"]),
 ("Claude for Open Source.", "क्लॉड फॉर ओपन सोर्स", ["Claude", "for", "Open", "Source."]),
 ("Open Source पे काम करते हो?", "ओपन सोर्स पे काम करते हो", ["Open", "Source"]),
 ("बस एक form भरना है।", "बस एक फॉर्म भरना है", ["form"]),
 ("इस plan की कीमत 200 dollar महीना,", "इस प्लान की कीमत टू हंड्रेड डॉलर महीना", ["200", "dollar"]),
 ("यानी छह महीने के 1,200 dollar.", "यानी छह महीने के ट्वेल्व हंड्रेड डॉलर", ["1,200", "dollar."]),
 ("एक पैसा नहीं देना।", "एक पैसा नहीं देना", ["नहीं"]),
 ("Form कैसे भरना है", "फॉर्म कैसे भरना है", []),
 ("और क्या ध्यान रखना है,", "और क्या ध्यान रखना है", []),
 ("सब मैं step by step बता दूँगा।", "सब मैं स्टेप बाय स्टेप बता दूँगा", ["step", "by", "step"]),
 ("Form का link और पूरी guide चाहिए?", "फॉर्म का लिंक और पूरी गाइड चाहिए", ["link", "guide"]),
 ("Comment में लिखो Claude.", "कमेंट में लिखो क्लॉड", ["Claude."]),
 ("मैं सीधा तुम्हें DM कर दूँगा", "मैं सीधा तुम्हें डीएम कर दूँगा", ["DM"]),
 ("और follow करो ताकि", "और फॉलो करो ताकि", ["follow"]),
 ("ऐसी free AI offers miss ना हो।", "ऐसी फ्री एआई ऑफर्स मिस ना हो", ["free", "AI", "offers"]),
]
def syl(s):  # consonant/vowel letters that start a syllable (skip matras, virama, nukta, anusvara)
    n = 0
    for ch in s:
        o = ord(ch)
        if 0x0905 <= o <= 0x0939 or 0x0958 <= o <= 0x0961: n += 1
    return n
T0, T1 = 0.12, 35.7
wts = []
for txt, sp, _ in C:
    pause = 1.6 if txt.rstrip()[-1] in '.।?' else (0.8 if txt.rstrip()[-1] == ',' else 0.2)
    wts.append(syl(sp) + pause)
cum = np.concatenate([[0], np.cumsum(wts)]) / sum(wts)
cuts = T0 + cum * (T1 - T0)
sr, x = w.read('build/voice16.wav'); x = x.astype(float) / 32768
h = 160; n = len(x) // h; e = 20 * np.log10(np.sqrt((x[:n*h].reshape(n, h) ** 2).mean(1)) + 1e-6)
e = np.convolve(e, np.ones(5) / 5, 'same')
def snap(t, r=0.3):
    a, b = int((t - r) * 100), int((t + r) * 100)
    i = a + int(np.argmin(e[a:b] + np.abs(np.arange(a, b) / 100 - t) * 8))  # prefer close, quiet points
    return i / 100
for i in range(1, len(cuts) - 1): cuts[i] = snap(cuts[i])
out = [{"text": c[0], "hi": c[2], "a": round(float(cuts[i]), 2), "b": round(float(cuts[i + 1]), 2)} for i, c in enumerate(C)]
json.dump(out, open('src/captions.json', 'w'), ensure_ascii=False, indent=1)
for o in out: print(f"{o['a']:6.2f}-{o['b']:6.2f}  {o['text']}")
