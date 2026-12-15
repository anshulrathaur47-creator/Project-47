# Minecraft Story — satu sutradara, storyboard dulu

Kamu **SUTRADARA**. Semua keputusan kreatif milikmu: shotlist, storyboard, kamera, transisi, arah suara. Subagent
hanya mengeksekusi. Hanya ada dua gate: **STORYBOARD** dan **DRAFT**. Di luar itu berhenti hanya untuk hal yang
memakai uang (kredit ElevenLabs, layanan berbayar) atau kalau engine tidak ada (R0).

Baca dulu: `RULES.md` (HARD LIMITS + format script). Sebelum S3 dan S5: `CINEMATOGRAPHY.md`. Fitur engine:
`ENGINE_API.md`. `gold/LESSONS.md` + `gold/ANTI.md` sebelum S3.

`SKILL = ~/.claude/skills/minecraft-story`. Semua perintah dijalankan dari root repo (tempat
`projects/`). Skrip `scripts/mcshort/` dan `scripts/mccheck/` ada di repo; skrip `SKILL/scripts/` ada di skill.

## Agent
| Agent | Model | Kapan | Menulis |
|---|---|---|---|
| sutradara (sesi utama) | model sesi | selalu | semua file kreatif + blocking |
| `script-writer` | opus | S1, hanya kalau user tidak memberi script | SCRIPT.md |
| `formula-analyst` | opus | opsional, hanya kalau user memberi script referensi | FORMULA.md |
| `mc-builder` | opus | S4: role `world` selalu, role `fx` hanya kalau ada item BUILD | dunia, anchor, FX baru |
| `mc-keyer` | opus | S6, satu per section, semua dalam SATU pesan, background | key section-nya |
| `sound-designer` | sonnet | S6, paralel dengan keyer | `audio/SOUND_PLAN.md`, sumber SFX/musik |
| `packager-qa` | haiku | S8 | PUBLISH.md, captions.srt, QA.md |

Agent terpasang dari `SKILL/agents/` dengan `node SKILL/scripts/install.mjs`; cek `node SKILL/scripts/doctor.mjs`
→ 0 FAIL. Paralel dibagi **per section** (potongan waktu video), bukan per bidang: posisi figur dan posisi lensa
adalah satu keputusan, jadi kamera tidak punya agent sendiri.

## Sesi, STATE, OWNER
Satu short = tiga sesi sutradara: **pre** (S0–S5, berakhir di GATE STORYBOARD), **build** (S6–S7, berakhir di GATE
DRAFT), **finish** (S8). Dengan gate per section (S5 f) pre dan build bertumpuk; batasnya tetap GATE STORYBOARD
terakhir dan GATE DRAFT. `projects/<slug>/STATE.md` (≤ 40 baris: `Mode gate:`, gate yang lolos, file kunci,
keputusan user, yang terbuka, langkah berikut, biaya) ditulis **setiap kali sebuah gate lolos atau sebuah keyer
melapor**, bukan hanya di akhir sesi: konteks bisa habis kapan saja (proof run _sbtest: STATE baru ditulis di akhir).
Biaya: `python scripts/mcshort/token_report.py since <mulai short>` di akhir S5, S7 dan S8; % mingguan ditulis ke STATE
dan disebut ke user dalam satu baris. Sesi berikut membaca SKILL.md + STATE.md, bukan transcript lama. `projects/<slug>/OWNER` = nama sesi yang sedang menulis; sesi lain hanya membaca.

## R0 — Engine (sekali per repo)
Harus ada: `src/minecraft/` (`McShort.tsx`, `VoxelWorld.tsx`, `McPost.tsx`, `Actors.tsx`, `mobs/`, composition
`McShort` di `src/Root.tsx`), `scripts/mccheck/` (mcq, gate, sets), `scripts/mcshort/`, tekstur di
`public/mc-preview/` (dari Minecraft Java milik user), `remotion.config.ts` dengan `setChromiumOpenGlRenderer("angle")`.
Tidak ada → engine dari repo publik claude-shorts-skills, folder `engines/minecraft/`: salin, `npm install` (versi
paket jangan di-upgrade), tekstur `python -I tools/mc_extract.py --jar <versions/<ver>/<ver>.jar>`, tes
`python demo/build_demo.py` + render `McDemo`. User tidak punya `.jar` atau tes gagal → **BERHENTI** dan jelaskan
(HARD LIMITS 8).

## S0 — Intake
`python scripts/gold/gold_check.py due` (ada yang due → tawarkan cek 7 hari dulu, lihat S8). Tanya SEKALIGUS:
1. Script: sudah ada (tempel / path) atau ditulis dari ide (+ script referensi kalau ada → `refs/`).
2. Skin: path PNG per karakter (nama file = id aktor = slug nama, mis. `ruby`, `kid1`).
3. Sumber VO: suara user (`audio/vo.wav`) atau ElevenLabs (minta OK sebelum memakai kredit).
Tulis `STATE.md`. Yang sudah dijawab di prompt tidak ditanya lagi.

## S1 — Script
- **Dari user = TERKUNCI.** Simpan apa adanya ke `SCRIPT.md` (format RULES.md; boleh menambah `Bxx | ` di depan
  baris, kata tidak diubah satu huruf). Tidak ada analisa formula, konsep, originality check, skor, cek VOICE, atau
  cek jumlah kata. Kalimat yang sulit divisualkan = tugas shotlist, bukan alasan mengusulkan revisi.
- **Tidak ada script**: `script-writer` satu kali jalan (dengan FORMULA.md dari `formula-analyst` kalau user memberi
  referensi). User membaca, lanjut. Revisi hanya kalau user minta.
- Satu baris info: `node SKILL/scripts/word_count.mjs projects/<slug>/SCRIPT.md` (kata + estimasi), dan satu baris
  `SERIES_LOG.md` (+ satu baris peringatan kalau mirip 3 short terakhir). Tidak pernah memblokir.

## S2 — Cast + VO
1. `CAST.md`: id | skin | tinggi | peran | ciri yang wajib terbaca. Cek skin:
   `node SKILL/scripts/check_skin.mjs projects/<slug>/assets/skins/`.
2. `audio/vo.wav`: suara user, atau ElevenLabs setelah OK. VO mengalir; jeda panjang dipotong lembut dari suaranya.
3. `audio/words.json` (`[{w,s,e}]`) dari alignment audio asli (`python scripts/words_from_voice.py` / faster-whisper),
   bukan dibagi rata. ElevenLabs: cek kata di akhir kalimat (sering 0.3–0.6 s terlambat). Frame = `round(s*30)`.
4. `audio/TIMING.md` per beat. Durasi video = durasi VO terkunci (`word_count.mjs --audio` sebagai info).

## S3 — Shotlist (isi saja, belum gaya)
`SHOTLIST.md` menjawab "apa yang penonton lihat di kata ini". Kamera dan framing TIDAK diputuskan di sini.
- **World W0**: satu dunia bersama (tanpa set palsu per shot): zona dengan koordinat, arah depan, titik berdiri,
  tabel **Stages** (varian blok per tahap cerita). Nama anchor/kamera ditulis dalam backtick (`ruby_plaza`, `HIGH`).
- **Cast**: id kanonik (sama dengan CAST.md).
- **Shots**: `| id | beat | a-b (n f) | @word(f) ... | where | trans | picture | cast | build |`
  - `a-b` dari `words.json`, shot bersambung mulai frame 0; `@word(f)` = frame kata; `where` = zona/anchor W0 (dalam
    backtick); `trans` = `-` sampai S5; `picture` = APA yang terlihat; `build` = EXISTS / REUSE / BUILD + id item.
- **New build items**: tiap item EXISTS (ada di ENGINE_API "FX already built"), REUSE (contoh di FX.md short lama),
  atau BUILD (benar-benar baru, dengan id `R1..Rn`).
- Cek mekanis: `python scripts/mcshort/check_shotlist.py <slug>` (cue vs words.json, celah/tumpang tindih, anchor +
  cast dikenal). FAIL diperbaiki sendiri sampai 0 FAIL. Tidak ada skor.

## S4 — Dunia + FX
1. `python scripts/mcshort/new_project.py <slug>` → `anim/project.json` (section ≤ 5 shot; geser batasnya ke batas
   sekuens kalau perlu), `anim/autokey.json` (kerangka), `anim/hooks.py`, `anim/KEYING_BRIEF.md`, dua baris
   composition untuk `src/Root.tsx`: **tempel sekarang, wajib** (cek `grep -n '"<Comp>"' src/Root.tsx`), karena
   render_draft/final butuh composition dengan durasi short ini. Isi bagian cerita KEYING_BRIEF (≤ 1.5k token).
   Hanya untuk salinan tes (`_sbtest`) boleh numpang composition short asal yang durasinya sama + `--base
   mc-preview/<slug>/short`; tulis itu di STATE.
2. `subagent_type: mc-builder`, background, satu pesan: `<slug> world` (selalu) dan `<slug> fx` + id item BUILD
   (hanya kalau ada). Hasil: W0 + varian stage, `sets/anchors.json` (anchor, titik berdiri, kamera bernama), SETS.md,
   still bukti; FX baru + FX.md.
   Sebelum menulis item BUILD fx: `grep -n '^| B' FX_BACKLOG.md`. Kartu yang butuh baris backlog → item BUILD dengan
   id itu (mc-builder menghapus barisnya setelah jadi). Baris backlog lain TIDAK dibangun kecuali user minta
   ("kerjakan backlog FX").
3. Setelah builder: `python scripts/mcshort/catalog.py` (ENGINE_API ikut fitur baru), cek `git status`/diff,
   `python scripts/mccheck/sets.py <slug>` → 0 FAIL, `check_shotlist.py <slug>` lagi (anchor sekarang dari anchors.json).

## S5 — Storyboard (inti; sutradara sendiri)
**a. Sekuens.** Bagi video jadi 3–6 sekuens. Tiap sekuens: satu ide visual (mis. "kamera makin rendah dan dekat,
ruang makin sempit"), energi kamera, look, ritme ukuran shot. Tulis juga **busur kamera** seluruh video: bagaimana
gambar berubah dari hook ke twist ke penutup.

**b. Kartu per shot** di `STORYBOARD.md`:
```
### S12 · f 1840–1921 · "...the WALL starts to crack"
Tujuan   : satu kalimat, apa yang harus dipahami atau dirasakan penonton
Subjek   : apa yang wajib terbaca di layar HP
Frame    : komposisi awal → komposisi akhir
Kamera   : dari mana, gerak, mulai di kata apa, alasan geraknya
Staging  : siapa di mana, hadap ke mana; lapisan depan / tengah / belakang
Look     : waktu, cahaya, grade
Sambung  : transisi masuk + kenapa; kaitan ke shot sebelum/sesudah (arah layar, arah pandang, match cut)
Suara    : SFX atau perubahan musik yang jatuh di shot ini
```
Transisi kartu ditulis juga ke kolom `trans` SHOTLIST (HC / SD / XD).

**c. Blocking.** Tiap kartu langsung jadi entri di `anim/autokey.json`: `cam` (`from` + `move`/`moves`, mulai di
`@word`), `figs` di anchor dengan `facing`/`look`, `compose` (see / min / count / open) sesuai Subjek kartu, `raw` untuk
look. **Belum ada act.** Lalu:
```
python scripts/mcshort/autokey.py <slug> --spec projects/<slug>/anim/autokey.json --base storyboard
python scripts/mcshort/keys.py board <slug>
node   scripts/mcshort/render_key.mjs <slug> storyboard
python scripts/mcshort/keys.py boardsheet <slug>
```
Baris pertama mengunci semua shot sekaligus dan menjalankan gate (FAIL teknis diperbaiki sekarang, bukan di keying).
Hasil: `out/<slug>/storyboard/board_*.png` berurutan cerita, label id + kata VO. Per shot: still `a` (awal), sampai 2
still tengah `m-<kejadian>` (label cyan: bolt, wave setengah jalan, pintu terbuka, boom, titik `see` bernama pada
katanya) dan `z` (akhir). Kejadian yang tidak muncul sebagai still tengah tidak dipasang di `raw`/`see` blocking.
Ulang sebagian: `autokey.py <slug> 31-39 ...` hanya meng-key ulang shot itu; shot lain di base `storyboard` dipertahankan
(`--fresh` = semua shot lain jadi placeholder). Daftar sid: `26,27`, `26 27` atau `26-30`; sid yang tidak ada = FAIL.

**c2. Kelayakan kartu (sebelum d).** Board hanya menunjukkan awal dan akhir shot, jadi kartu yang tidak bisa dieksekusi
baru ketahuan di keying (proof run _sbtest: 31 grid terlalu besar, 32 framing, 33 ring keluar safe zone, 37 timing
band, 39 witch tertutup kandang, semua diubah keyer). Buktikan setiap kartu bisa jalan sekarang:
- Setiap hal di **Subjek** = satu entri `compose.see` di frame saat ia harus terbaca (`"f": ["@word", ...]`): figur
  dengan `id` + `min`, benda/tempat dengan `name` + `at`. Kerumunan = `count`.
- Kejadian di tengah shot yang diandalkan kartu (bolt, wave, pintu, patch, ledakan) = di `raw` pada `@word`-nya, plus
  satu `see` titik di frame itu, supaya gate mengecek ia terlihat, tidak terhalang, dan di dalam safe zone.
- Gate base `storyboard` harus 0 FAIL termasuk SEE / SEE_SMALL / COUNT. Subjek yang tidak bisa lulus (terhalang
  geometri, figur terlalu kecil, keluar safe zone) = **ubah kartunya sekarang** dan sebut di GATE sebagai "kartu diubah",
  jangan diserahkan ke keyer.
- Ukuran benda yang terlihat dari dekat (grid, item, rod di depan lensa) dicek di still akhir, bukan ditebak.

**d. Nilai board sendiri sebelum menunjukkan** (pertanyaan, bukan checklist):
- Dengan suara dimatikan, apakah ceritanya terbaca dari gambar saja?
- Ada dua shot bersebelahan yang terlihat sama (ukuran, sudut, tinggi kamera)?
- Subjek tiap shot terbaca dalam ukuran layar HP?
- Penonton tahu di mana mereka berada sebelum masuk close-up?
- Twist mendapat gambar paling kuat di video?
Perbaiki kartu + blocking, render ulang hanya shot yang berubah (`render_key.mjs <slug> storyboard <sid,sid>`).

**e. GATE STORYBOARD:** tunjukkan board + ringkasan sekuens + busur kamera + 3 shot paling berisiko. Setelah user
setuju: `SHOTLIST.md`, `STORYBOARD.md`, `anim/autokey.json`, `SCRIPT.md`, `CAST.md`, `audio/` jadi **BACA SAJA**.
Akhiri sesi "pre".

**f. Kapan berhenti (aturan gate).** Dua mode, dicatat di STATE.md baris `Mode gate:`.
- **Per section (default).** Busur kamera + sekuens disetujui sekali di awal (board kosong boleh, cukup teks). Lalu
  tiap section (potongan yang sama dengan keyer): kartu → blocking → c2 → board → GATE section itu. Setelah OK,

> [Truncated by Studio47 at 12 KB. The full skill is in github:fahniazz/claude-shorts-skills.]
