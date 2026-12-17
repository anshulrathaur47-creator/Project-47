# FFmpeg VFX demo reel (9:16, 1080x1920, 30 fps), built only with ffmpeg filters from the three
# FFmpeg skills: ffmpeg-color-grading-chromakey, ffmpeg-glitch-distortion-effects, ffmpeg-transitions-effects.
#
# Footage: clean plates (no text) rendered from the sardi-documentary 3D film:
#   cd ../sardi-documentary && node render.mjs --clean --fps 30 --no-audio --from A --to B --out ../vfx-demo/build/plates/NAME.mp4
#   (times and the exact commands are in plates.sh)
# Run:  python3 make.py            -> build/seg-*.mp4, then exports/<date>_vfx-demo_v1.mp4
#       python3 make.py --stills   -> build/stills/sheet.jpg (one frame from the middle of each segment)
import os, subprocess, sys, datetime, json

ROOT = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(ROOT, 'build'); P = os.path.join(B, 'plates'); TXT = os.path.join(B, 'txt')
os.makedirs(TXT, exist_ok=True)
FONT = {k: os.path.join(ROOT, 'fonts', v) for k, v in
        {'xb': 'Poppins-ExtraBold.ttf', 'b': 'Poppins-Bold.ttf', 'm': 'Poppins-Medium.ttf', 'mono': 'JetBrainsMono-VF.ttf'}.items()}
WS = os.path.expanduser('~/.claude/workspace/assets')  # the user's SFX and music library
W, H, PW, PH, FPS = 1080, 1920, 1080, 608, 30
Y1, Y2 = 380, 1010           # BEFORE and AFTER panels
SEG, EDGE, T = 3.5, 3.0, 0.5  # effect segment, intro/outro length, transition length
HANDLE = '@anshul_rathaur47'


def run(args):
    subprocess.run(['ffmpeg', '-hide_banner', '-v', 'error', '-y'] + args, check=True)


_n = [0]
def tf(text):
    """drawtext reads text from a file, so no escaping of : , = ' in the filter string."""
    _n[0] += 1; p = os.path.join(TXT, f'{_n[0]:03d}.txt')
    open(p, 'w').write(text); return p


def dt(text, font, size, color, x, y, extra=''):
    return (f"drawtext=textfile='{tf(text)}':fontfile='{FONT[font]}':fontsize={size}:fontcolor={color}"
            f":x='{x}':y='{y}'{(':' + extra) if extra else ''}")


fade_in = lambda a, d=0.35: f"alpha='min(1,max(0,(t-{a})/{d}))'"
plate = lambda name, dur, w=PW, h=PH: (f"trim=duration={dur},setpts=PTS-STARTPTS,fps={FPS},"
                                       f"scale={w}:{h}:flags=lanczos,setsar=1")

# ---------------------------------------------------------------- the six effects
EFFECTS = [
    dict(name='teal', plate='fire', accent='0xffa24a', skill='ffmpeg-color-grading-chromakey',
         title='Teal & Orange', cmd='colorbalance=rs=-.18:bs=.2:rh=.18:bh=-.16',
         chain="colorbalance=rs=-0.18:gs=0.02:bs=0.2:rm=-0.04:bm=0.05:rh=0.18:gh=0.05:bh=-0.16,"
               "eq=contrast=1.14:saturation=1.2"),
    dict(name='vintage', plate='lane', accent='0xe8c27a', skill='ffmpeg-color-grading-chromakey',
         title='Vintage Film', cmd='curves=preset=vintage,noise=c0s=8:c0f=t,vignette',
         chain="curves=preset=vintage,eq=saturation=0.85:contrast=1.08,noise=c0s=8:c0f=t,vignette=PI/4"),
    dict(name='chroma', plate='him', accent='0x3ee08f', skill='ffmpeg-color-grading-chromakey',
         title='Green Screen Key', cmd='chromakey=0x00B140:0.13:0.06 + overlay', chain=None),
    dict(name='rgb', plate='dayglobe', accent='0xff4fd8', skill='ffmpeg-glitch-distortion-effects',
         title='RGB Split Glitch', cmd='rgbashift=rh=-9:bh=9,drawgrid=h=3:c=black@.35',
         chain="eq=saturation=1.35:contrast=1.15,rgbashift=rh=-9:bh=9,"
               "rgbashift=rh=-26:bh=26:gv=5:enable='lt(mod(t,0.75),0.09)',"
               "noise=c0s=40:c0f=t+a:enable='lt(mod(t,0.75),0.09)',"
               "drawgrid=w=iw:h=3:t=1:c=black@0.35"),
    dict(name='vhs', plate='fog', accent='0x7fd0ff', skill='ffmpeg-glitch-distortion-effects',
         title='VHS Tape', cmd='noise,chromashift=cbh=4:crh=-4,curves=vintage',
         chain="noise=c0s=14:c0f=t:c1s=10:c1f=t,eq=saturation=1.35:contrast=1.08:brightness=-0.02,"
               "format=yuv444p,chromashift=cbh=4:crh=-4,format=yuv420p,rgbashift=rh=2:bh=-2,unsharp=3:3:-0.5,"
               "drawgrid=w=iw:h=2:t=1:c=black@0.3,curves=preset=vintage,"
               + dt('PLAY', 'b', 34, 'white', 'w-tw-40', 30, 'shadowcolor=black@0.6:shadowx=2:shadowy=2') + ','
               + dt('DEC 04 2006', 'b', 30, 'white', 'w-tw-40', 'h-th-30', 'shadowcolor=black@0.6:shadowx=2:shadowy=2')),
    dict(name='trails', plate='city', accent='0xffd25a', skill='ffmpeg-glitch-distortion-effects',
         title='Light Trails', cmd='lagfun=decay=0.95', chain="lagfun=decay=0.95,eq=saturation=1.2:contrast=1.05"),
]
TRANS = ['pixelize', 'circleopen', 'slideup', 'radial', 'hblur', 'zoomin', 'fadeblack']


def labels(e, i):
    a = e['accent']
    return ','.join([
        dt(HANDLE, 'm', 30, 'white@0.65', '(w-tw)/2', 64),
        dt(f"SKILL  ·  {e['skill']}", 'b', 26, a, 60, 132, fade_in(0.05)),
        dt(f"{i + 1}/6", 'b', 30, 'white@0.5', 'w-tw-60', 130),
        dt(e['title'], 'xb', 76, 'white', 60, "170+24*max(0,1-(t-0.1)/0.35)", fade_in(0.1)),
        dt(e['cmd'], 'mono', 28, '0xa8f0d0', 60, 292, 'box=1:boxcolor=0x0f1822@0.96:boxborderw=14|18:' + fade_in(0.3)),
        f"drawbox=x=0:y={Y1 - 2}:w={W}:h=2:color=white@0.12:t=fill",
        f"drawbox=x=0:y={Y2 - 2}:w={W}:h=2:color={a}@0.8:t=fill",
        dt('BEFORE', 'b', 26, 'white', 28, Y1 + 22, 'box=1:boxcolor=black@0.55:boxborderw=10|16'),
        dt('AFTER', 'b', 26, 'black', 28, Y2 + 22, f'box=1:boxcolor={a}@0.95:boxborderw=10|16'),
    ])


def bg(dur):
    return ['-f', 'lavfi', '-i', f"gradients=s={W}x{H}:c0=0x0d1622:c1=0x050709:x0=540:y0=0:x1=540:y1={H}:d={dur}:r={FPS}"]


def effect_segment(i, e):
    out = os.path.join(B, f'seg-{i + 1}-{e["name"]}.mp4')
    if e['name'] == 'chroma':
        # BEFORE: a planet element on a green screen (the space around the globe keyed out with colorkey,
        # then put on chroma green). AFTER: chromakey removes the green and the planet sits over the Himalaya.
        ins = bg(SEG) + ['-i', f'{P}/intro.mp4', '-i', f'{P}/him.mp4']
        fc = (f"[1:v]tpad=stop_mode=clone:stop_duration=1,trim=duration={SEG},setpts=PTS-STARTPTS,fps={FPS},"
              f"crop=700:700:610:190,colorkey=0x000000:0.06:0.05,scale=330:330[planet];"
              f"color=c=0x00B140:s={PW}x{PH}:d={SEG}:r={FPS}[green];"
              f"[green][planet]overlay=x=690:y='20+14*t':format=auto,format=yuv420p,split[bef][gs];"
              f"[2:v]{plate('him', SEG)}[sky];"
              f"[gs]chromakey=0x00B140:0.13:0.06[key];[sky][key]overlay=format=auto,format=yuv420p[aft];")
    else:
        ins = bg(SEG) + ['-i', f'{P}/{e["plate"]}.mp4']
        fc = f"[1:v]{plate(e['plate'], SEG)},split[bef][a0];[a0]{e['chain']}[aft];"
    fc += f"[0:v][bef]overlay=0:{Y1}[c1];[c1][aft]overlay=0:{Y2},{labels(e, i)},format=yuv420p[v]"
    run(ins + ['-filter_complex', fc, '-map', '[v]', '-t', str(SEG), '-r', str(FPS),
               '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', out])
    return out


def intro():
    out = os.path.join(B, 'seg-0-intro.mp4')
    fc = (f"[0:v]tpad=stop_mode=clone:stop_duration=1,{plate('intro', EDGE, -2, H)},crop={W}:{H},"
          f"eq=saturation=1.2:contrast=1.08,rgbashift=rh=-5:bh=5,"
          f"rgbashift=rh=-40:bh=40:gv=8:enable='lt(t,0.22)+between(t,1.45,1.55)+between(t,2.2,2.26)',"
          f"noise=c0s=50:c0f=t+a:enable='lt(t,0.22)+between(t,1.45,1.55)',"
          f"drawgrid=w=iw:h=3:t=1:c=black@0.25,"
          + dt('FFmpeg', 'xb', 150, 'white', '(w-tw)/2', "190+30*max(0,1-(t-0.15)/0.4)", fade_in(0.15)) + ','
          + dt('VFX DEMO', 'xb', 150, '0x3ee08f', '(w-tw)/2', "350+30*max(0,1-(t-0.3)/0.4)", fade_in(0.3)) + ','
          + dt('Color  ·  Glitch  ·  Transitions', 'b', 44, 'white', '(w-tw)/2', 545, fade_in(0.6)) + ','
          + dt('3 skills  ·  6 effects  ·  1 command each', 'm', 34, 'white@0.75', '(w-tw)/2', 1430, fade_in(0.9)) + ','
          + dt(HANDLE, 'm', 30, 'white@0.65', '(w-tw)/2', 64) + ",format=yuv420p[v]")
    run(['-i', f'{P}/intro.mp4', '-filter_complex', fc, '-map', '[v]', '-t', str(EDGE), '-r', str(FPS),
         '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', out])
    return out


def outro():
    out = os.path.join(B, 'seg-7-outro.mp4')
    fc = (f"[0:v]tpad=stop_mode=clone:stop_duration=1,{plate('outro', EDGE, -2, H)},crop={W}:{H},"
          f"colorbalance=rs=-0.1:bs=0.12:rh=0.12:bh=-0.1,eq=contrast=1.1:saturation=1.1,"
          f"drawbox=x=0:y=0:w={W}:h=640:color=black@0.45:t=fill,"
          + dt('Kaunsa effect', 'xb', 92, 'white', '(w-tw)/2', "200+24*max(0,1-(t-0.4)/0.35)", fade_in(0.4)) + ','
          + dt('best laga?', 'xb', 92, '0xffa24a', '(w-tw)/2', "310+24*max(0,1-(t-0.55)/0.35)", fade_in(0.55)) + ','
          + dt('Comment karo', 'b', 46, 'white', '(w-tw)/2', 455, fade_in(0.9)) + ','
          + dt(f'Follow  {HANDLE}', 'b', 40, 'white', '(w-tw)/2', 1400,
               'box=1:boxcolor=black@0.55:boxborderw=18|28:' + fade_in(1.2)) + ",format=yuv420p[v]")
    run(['-i', f'{P}/outro.mp4', '-filter_complex', fc, '-map', '[v]', '-t', str(EDGE), '-r', str(FPS),
         '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', out])
    return out


def final(segs, out):
    durs = [EDGE] + [SEG] * len(EFFECTS) + [EDGE]
    offs, acc = [], 0
    for i in range(len(segs) - 1):
        acc += durs[i] - T; offs.append(round(acc, 3))
    total = round(sum(durs) - T * (len(segs) - 1), 3)
    ins = []
    for s in segs: ins += ['-i', s]
    v, fc = '[0:v]', ''
    for i, (o, tr) in enumerate(zip(offs, TRANS)):
        fc += f"{v}[{i + 1}:v]xfade=transition={tr}:duration={T}:offset={o}[x{i}];"; v = f'[x{i}]'
    # name each transition while it plays
    chips = ','.join(dt(f'xfade  ·  {tr}', 'mono', 28, 'white', '(w-tw)/2', 974,
                        f"box=1:boxcolor=0x111a24@0.92:boxborderw=12|20:enable='between(t,{o - 0.05},{o + 0.8})'")
                     for o, tr in zip(offs, TRANS))
    fc += f"{v}{chips},format=yuv420p[v];"
    # audio: the user's CC0 upbeat bed (120 bpm, so every cut lands on a beat) + a sound on each transition
    sfx = [('glitch.wav', 0.0, 0.55)]
    snd = ['whoosh-fast', 'whip-pan', 'whoosh-soft', 'swoosh-reverse', 'whoosh-fast', 'whoosh-deep', 'downlifter']
    sfx += [(f'{n}.wav', o - 0.05, 0.45) for n, o in zip(snd, offs)]
    sfx += [('glitch.wav', offs[2] + 0.05, 0.35)]  # the RGB-split segment
    ains = ['-i', f'{WS}/music/generated/masti-upbeat-120bpm.mp3']
    for f, _, _ in sfx: ains += ['-i', f'{WS}/sfx/generated/{f}']
    afc = f"[0:a]atrim=0:{total},afade=t=in:d=0.3,afade=t=out:st={total - 1.6}:d=1.6,volume=0.55[m];"
    for k, (f, at, vol) in enumerate(sfx):
        ms = int(max(0, at) * 1000)
        afc += f"[{1 + k}:a]volume={vol},adelay={ms}|{ms}[s{k}];"
    afc += "[m]" + ''.join(f'[s{k}]' for k in range(len(sfx))) + \
           f"amix=inputs={len(sfx) + 1}:normalize=0,atrim=0:{total},aresample=48000[a]"
    mix = os.path.join(B, 'mix.wav')
    run(ains + ['-filter_complex', afc, '-map', '[a]', '-c:a', 'pcm_s16le', mix])
    # loudness: measure, lift to -14 LUFS (YouTube / Instagram level), and a limiter keeps the SFX hits under -1.5 dBTP
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', mix, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    gain = -14 - float(json.loads(r[r.rindex('{'):r.rindex('}') + 1])['input_i'])
    ln = f"volume={gain:.2f}dB,alimiter=limit=0.72:attack=2:release=80:level=disabled,aresample=48000"
    run(ins + ['-i', mix, '-filter_complex', fc + f"[{len(segs)}:a]{ln}[a]", '-map', '[v]', '-map', '[a]',
               '-t', str(total), '-r', str(FPS),
               '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', '10M', '-bufsize', '20M',
               '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out])
    return total, offs


if __name__ == '__main__':
    segs = [intro()] + [effect_segment(i, e) for i, e in enumerate(EFFECTS)] + [outro()]
    if '--stills' in sys.argv:
        sd = os.path.join(B, 'stills'); os.makedirs(sd, exist_ok=True)
        for k, s in enumerate(segs):
            run(['-ss', '1.6', '-i', s, '-frames:v', '1', '-vf', 'scale=360:-1', os.path.join(sd, f'{k}.png')])
        run(['-i', os.path.join(sd, '%d.png'), '-vf', 'tile=8x1:padding=6', '-frames:v', '1', os.path.join(sd, 'sheet.jpg')])
        print('stills ->', os.path.join(sd, 'sheet.jpg'))
    else:
        os.makedirs(os.path.join(ROOT, 'exports'), exist_ok=True)
        out = os.path.join(ROOT, 'exports', f'{datetime.date.today()}_vfx-demo_v1.mp4')
        total, offs = final(segs, out)
        print('done', out, total, 's; transitions at', offs)
